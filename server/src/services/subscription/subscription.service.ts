import type { Payment, Prisma, Subscription, SubscriptionPlan, SubStatus } from '../../generated/prisma/client.js';
import { isUniqueViolation, prisma } from '../../persistence/prisma.js';
import { audit } from '../../utils/audit.js';
import { randomCode } from '../../utils/codes.js';
import { conflict, notFound } from '../../utils/errors.js';
import { addDays, DAY_MS } from '../../utils/numbers.js';
import { nextState } from '../../utils/state-machine.js';
import type { PaymentRequest } from '../../validators/subscription.validators.js';
import { sendPush, sendSMS } from '../notification/notification.service.js';
import { templates } from '../notification/templates.js';
import type { TransactionResult } from './gateways/gateway.js';
import { mobileMoneyGateway } from './gateways/index.js';
import { SandboxGateway, type PinOutcome } from './gateways/sandbox.gateway.js';
import { subscriptionTransitions, type SubscriptionEvent } from './subscription.machine.js';

const PROMPT_TIMEOUT_MS = 15 * 60_000;
const WARN_DAYS = 7;
interface Admin {
  id: string;
  schoolId: string;
}

export const listPlans = () => prisma.subscriptionPlan.findMany({ where: { active: true }, orderBy: { durationDays: 'asc' } });

/**
 * Moves a subscription along one arrow of the diagram. The update only matches while the state is still `from`,
 * so when two callbacks race, one wins and the other gets false.
 */
async function fire(tx: Prisma.TransactionClient, subscription: Subscription, event: SubscriptionEvent, data: Prisma.SubscriptionUncheckedUpdateManyInput = {}, actorId?: string): Promise<SubStatus | false> {
  const to = nextState('Subscription', subscriptionTransitions, subscription.status, event);
  const { count } = await tx.subscription.updateMany({ where: { id: subscription.id, status: subscription.status }, data: { ...data, status: to } });
  if (!count) return false;
  await audit({ schoolId: subscription.schoolId, actorId, action: 'SUBSCRIPTION_STATE', entityType: 'Subscription', entityId: subscription.id, detail: { from: subscription.status, to, event } }, tx);
  return to;
}
const changedMeanwhile = () => conflict('INVALID_TRANSITION', 'The subscription has just changed. Reload the page.');

async function findPlan(code: string): Promise<SubscriptionPlan> {
  const plan = await prisma.subscriptionPlan.findFirst({ where: { code, active: true } });
  if (!plan) throw notFound('The plan');
  return plan;
}
async function own(admin: Admin, id: string) {
  const subscription = await prisma.subscription.findFirst({ where: { id, schoolId: admin.schoolId }, include: { plan: true } });
  if (!subscription) throw notFound('The subscription');
  return subscription;
}

/** Sequence messages 47 to 49: createSubscription(schoolId, plan), save(PENDING_PAYMENT), requestPayment(amount, phone). */
export async function createSubscription(admin: Admin, planCode: string, request: PaymentRequest) {
  const plan = await findPlan(planCode);
  try {
    return await requestPayment(plan, request, async (tx) => {
      const subscription = await tx.subscription.create({ data: { schoolId: admin.schoolId, planId: plan.id, status: 'PENDING_PAYMENT' } });
      await audit({ schoolId: admin.schoolId, actorId: admin.id, action: 'SUBSCRIPTION_STATE', entityType: 'Subscription', entityId: subscription.id, detail: { from: null, to: 'PENDING_PAYMENT', event: 'create' } }, tx);
      return subscription.id;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('SUBSCRIPTION_EXISTS', 'Your school already has a subscription. Retry, renew or cancel it first.');
    throw error;
  }
}

/** PaymentFailed --retry--> PendingPayment */
export async function retrySubscription(admin: Admin, id: string, request: PaymentRequest) {
  const subscription = await own(admin, id);
  return requestPayment(subscription.plan, request, async (tx) => {
    if (!(await fire(tx, subscription, 'retry', {}, admin.id))) throw changedMeanwhile();
    return id;
  });
}

/** Expired --renew--> PendingPayment. The school may choose another plan. */
export async function renewSubscription(admin: Admin, id: string, planCode: string, request: PaymentRequest) {
  const [subscription, plan] = await Promise.all([own(admin, id), findPlan(planCode)]);
  await expireIfDue(subscription);
  const current = await own(admin, id);
  return requestPayment(plan, request, async (tx) => {
    if (!(await fire(tx, current, 'renew', { planId: plan.id, warnedAt: null }, admin.id))) throw changedMeanwhile();
    return id;
  });
}

/** PaymentFailed --cancel--> Cancelled, Expired --close account--> Cancelled */
export async function cancelSubscription(admin: Admin, id: string) {
  const subscription = await own(admin, id);
  if (!(await prisma.$transaction((tx) => fire(tx, subscription, subscription.status === 'EXPIRED' ? 'closeAccount' : 'cancel', {}, admin.id)))) throw changedMeanwhile();
  return own(admin, id);
}

/** `waiting` moves the subscription to PendingPayment. It shares a transaction with the payment, so neither exists without the other. */
async function requestPayment(plan: SubscriptionPlan, request: PaymentRequest, waiting: (tx: Prisma.TransactionClient) => Promise<string>) {
  const gateway = mobileMoneyGateway();
  const payment = await prisma.$transaction(async (tx) =>
    tx.payment.create({
      data: { subscriptionId: await waiting(tx), reference: `EDUAI-${randomCode(10)}`, ...request, amount: plan.priceTzs, planName: plan.nameEn, simulated: gateway.simulated },
    }));
  try {
    await gateway.requestPayment({ reference: payment.reference, amount: payment.amount, ...request });
  } catch (error) {
    console.error('[payments] the gateway refused the request', error);
    await settle(payment.reference, { status: 'FAILED', amountReceived: null, gatewayRef: null }, 'GATEWAY_UNAVAILABLE');
  }
  return {
    subscription: await prisma.subscription.findUniqueOrThrow({ where: { id: payment.subscriptionId }, include: { plan: true } }),
    payment: await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } }),
  };
}

/**
 * Sequence messages 52 and 53: paymentCallback(reference, status), verifyTransaction(reference).
 * The status in the callback is only a hint that something happened. The gateway is always asked.
 */
export async function handleCallback(reference: string): Promise<void> {
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment) throw notFound('The payment');
  if (payment.status === 'PENDING') await settle(reference, await mobileMoneyGateway().verifyTransaction(reference));
  else if (mayStillArrive(payment)) await settleLate(reference, await mobileMoneyGateway().verifyTransaction(reference));
}

/** We gave up waiting, but the operator may have taken the money all the same. */
const mayStillArrive = (payment: Payment) => payment.status === 'FAILED' && (payment.failureReason === 'TIMED_OUT' || payment.failureReason === 'GATEWAY_UNAVAILABLE');

/**
 * Money that arrived after the payment had failed. If the school still has no subscription, this is the same as a retry
 * that succeeds, along the arrows retry, callbackReceived and verified. Otherwise it is recorded, and the school is told.
 */
async function settleLate(reference: string, result: TransactionResult): Promise<void> {
  if (result.status !== 'PAID') return;
  const late = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE reference = ${reference} FOR UPDATE`;
    const payment = await tx.payment.findUniqueOrThrow({ where: { reference }, include: { subscription: true } });
    if (!mayStillArrive(payment)) return null;
    const usable = result.amountReceived === payment.amount && payment.subscription.status === 'PAYMENT_FAILED' && (await fire(tx, payment.subscription, 'retry'));
    if (usable) {
      await tx.payment.update({ where: { id: payment.id }, data: { status: 'PENDING', failureReason: null } });
      return null;
    }
    await tx.payment.update({ where: { id: payment.id }, data: { failureReason: 'PAID_LATE', amountReceived: result.amountReceived, gatewayRef: result.gatewayRef } });
    return payment;
  });
  if (!late) return settle(reference, result);
  await sendSMS({ userIds: await adminIds(late.subscription.schoolId), type: 'PAYMENT_LATE', link: '/app/subscription', content: templates.paymentLate(result.amountReceived ?? late.amount, reference) });
}

/** Payment.verify() and messages 54 to 60. Idempotent: only the caller that moves PendingPayment to Verifying goes on. */
async function settle(reference: string, result: TransactionResult, failure?: string): Promise<void> {
  if (result.status === 'PENDING') return;
  const outcome = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUniqueOrThrow({ where: { reference }, include: { subscription: { include: { plan: true } } } });
    const { subscription } = payment;
    if (payment.status !== 'PENDING' || subscription.status !== 'PENDING_PAYMENT') return null;
    const verifying = await fire(tx, subscription, 'callbackReceived');
    if (!verifying) return null;
    const current = { ...subscription, status: verifying };

    const amountMatches = result.amountReceived === payment.amount;
    if (result.status === 'PAID' && amountMatches) {
      const now = new Date();
      const expiry = addDays(now, subscription.plan.durationDays);
      const saved = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'VERIFIED', amountReceived: result.amountReceived, gatewayRef: result.gatewayRef, verifiedAt: now, receiptNumber: `EDU-${now.getUTCFullYear()}-${randomCode(8)}` },
      });
      await fire(tx, current, 'verified', { startsAt: now, expiry, warnedAt: null });
      return { ok: true as const, payment: saved, expiry, schoolId: subscription.schoolId };
    }
    const failureReason = failure ?? (result.status === 'PAID' ? 'AMOUNT_MISMATCH' : 'DECLINED');
    const saved = await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', amountReceived: result.amountReceived, gatewayRef: result.gatewayRef, failureReason } });
    await fire(tx, current, 'verificationFailed');
    return { ok: false as const, payment: saved, schoolId: subscription.schoolId };
  });
  if (!outcome) return;
  if (outcome.ok) await sendReceipt(outcome.schoolId, outcome.payment, outcome.expiry);
  else await sendFailureNotice(outcome.schoolId, outcome.payment);
}

const adminIds = async (schoolId: string) =>
  (await prisma.user.findMany({ where: { schoolId, role: 'SCHOOL_ADMIN', status: 'ACTIVE' }, select: { id: true } })).map((u) => u.id);

async function sendReceipt(schoolId: string, payment: Payment, expiry: Date): Promise<void> {
  await sendSMS({ userIds: await adminIds(schoolId), type: 'PAYMENT_RECEIPT', link: '/app/subscription', content: templates.receipt(payment.receiptNumber!, payment.amount, payment.planName, expiry, payment.simulated) });
}
async function sendFailureNotice(schoolId: string, payment: Payment): Promise<void> {
  await sendSMS({ userIds: await adminIds(schoolId), type: 'PAYMENT_FAILED', link: '/app/subscription', content: templates.paymentFailed(payment.amount, payment.planName) });
}

export async function currentSubscription(schoolId: string) {
  const latest = await prisma.subscription.findFirst({ where: { schoolId }, orderBy: { createdAt: 'desc' } });
  if (latest) await expireIfDue(latest);
  const subscription = await prisma.subscription.findFirst({
    where: { schoolId }, orderBy: { createdAt: 'desc' }, include: { plan: true, payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  const premium = subscription?.status === 'ACTIVE' && !!subscription.expiry && subscription.expiry > new Date();
  return { subscription, premium, gateway: { simulated: mobileMoneyGateway().simulated } };
}

export async function paymentHistory(schoolId: string) {
  const [payments, plans] = await Promise.all([
    prisma.payment.findMany({ where: { subscription: { schoolId } }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.subscriptionPlan.findMany({ select: { nameEn: true, nameSw: true } }),
  ]);
  // A payment keeps the name the plan had when it was paid. A plan renamed since then has no translation for it.
  const inKiswahili = new Map(plans.map((plan) => [plan.nameEn, plan.nameSw]));
  return payments.map((payment) => ({ ...payment, planNameSw: inKiswahili.get(payment.planName) ?? payment.planName }));
}

export async function ownPayment(admin: Admin, id: string) {
  const payment = await prisma.payment.findFirst({ where: { id, subscription: { schoolId: admin.schoolId } }, include: { subscription: { include: { school: true, plan: true } } } });
  if (!payment) throw notFound('The payment');
  return payment;
}

/** For when a callback got lost: asks the gateway now. */
export async function checkPayment(admin: Admin, id: string) {
  const payment = await ownPayment(admin, id);
  await handleCallback(payment.reference);
  return prisma.payment.findUniqueOrThrow({ where: { id } });
}

export async function receipt(admin: Admin, id: string) {
  const payment = await ownPayment(admin, id);
  if (payment.status !== 'VERIFIED') throw conflict('NO_RECEIPT', 'Only verified payments have a receipt.');
  return payment;
}

// ───────────── Scheduled events ─────────────

async function expireIfDue(subscription: Subscription): Promise<void> {
  if (subscription.status !== 'ACTIVE' || !subscription.expiry || subscription.expiry > new Date()) return;
  const moved = await prisma.$transaction((tx) => fire(tx, subscription, 'dateReached'));
  if (!moved) return;
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { id: subscription.planId } });
  await sendPush({ userIds: await adminIds(subscription.schoolId), type: 'SUBSCRIPTION_EXPIRED', link: '/app/subscription', content: templates.subscriptionExpired(plan.nameEn) });
}

/** Active --dateReached [today > expiry]--> Expired, and a warning seven days before. */
export async function expireSubscriptions(): Promise<void> {
  for (const subscription of await prisma.subscription.findMany({ where: { status: 'ACTIVE', expiry: { lte: new Date() } } })) await expireIfDue(subscription);
  const ending = await prisma.subscription.findMany({ where: { status: 'ACTIVE', warnedAt: null, expiry: { lte: new Date(Date.now() + WARN_DAYS * DAY_MS) } }, include: { plan: true } });
  for (const { id, schoolId, plan, expiry } of ending) {
    await prisma.subscription.update({ where: { id }, data: { warnedAt: new Date() } });
    await sendPush({ userIds: await adminIds(schoolId), type: 'SUBSCRIPTION_ENDING', link: '/app/subscription', content: templates.subscriptionEnding(plan.nameEn, expiry!) });
  }
}

/** A PIN prompt nobody answered. The gateway is asked one last time before the payment counts as failed. */
export async function failStalePayments(): Promise<void> {
  const gateway = mobileMoneyGateway();
  const stale = await prisma.payment.findMany({ where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - PROMPT_TIMEOUT_MS) } } });
  for (const { reference } of stale) {
    const result = await gateway.verifyTransaction(reference);
    if (result.status === 'PENDING') {
      await gateway.cancelRequest(reference).catch((error: unknown) => console.error('[payments] the prompt could not be withdrawn', error));
      await settle(reference, { ...result, status: 'FAILED' }, 'TIMED_OUT');
    } else await settle(reference, result);
  }
}

// ───────────── Sandbox controls, available only while the sandbox gateway is configured ─────────────

function sandbox(): SandboxGateway {
  const gateway = mobileMoneyGateway();
  if (!(gateway instanceof SandboxGateway)) throw notFound('This address');
  return gateway;
}

export async function sandboxConfirmPin(admin: Admin, reference: string, outcome: PinOutcome): Promise<void> {
  const gateway = sandbox();
  const payment = await prisma.payment.findFirst({ where: { reference, subscription: { schoolId: admin.schoolId } } });
  if (!payment) throw notFound('The payment');
  await gateway.confirmPin(reference, outcome);
}

/** Moves the expiry date to now, so the "Active to Expired" transition can be demonstrated. */
export async function sandboxExpireNow(admin: Admin) {
  sandbox();
  const { count } = await prisma.subscription.updateMany({ where: { schoolId: admin.schoolId, status: 'ACTIVE' }, data: { expiry: new Date() } });
  if (!count) throw conflict('INVALID_TRANSITION', 'There is no active subscription.');
  return currentSubscription(admin.schoolId);
}
