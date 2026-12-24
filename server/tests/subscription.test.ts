import { describe, expect, it } from 'vitest';
import { signCallback } from '../src/services/subscription/gateways/signature.js';
import { expireSubscriptions, failStalePayments } from '../src/services/subscription/subscription.service.js';
import { addDays } from '../src/utils/numbers.js';
import { anonymous, as, classroom, createPlan, prisma } from './helpers.js';

async function pending() {
  const room = await classroom({ premium: false });
  const plan = await createPlan(150_000, 30);
  const created = await as(room.admin).post('/subscriptions', { planCode: plan.code, provider: 'MPESA', phone: '0754123456' });
  expect(created.status).toBe(201);
  return { ...room, plan, subscription: created.body.subscription, payment: created.body.payment };
}
const pin = (admin: { id: string }, reference: string, outcome: string) => as(admin).post('/sandbox/confirm-pin', { reference, outcome });
const premium = async (student: { id: string }) => (await as(student).post('/tutor/ask', { question: 'What is density?', language: 'EN' })).status === 201;
const state = (id: string) => prisma.subscription.findUniqueOrThrow({ where: { id }, include: { payments: { orderBy: { createdAt: 'asc' } } } });
const callback = (reference: string, status: string, signature?: string) => {
  const payload = { reference, status };
  return anonymous.post('/api/payments/callback').set('X-Callback-Signature', signature ?? signCallback(payload)).send(payload);
};

describe('subscription payment', () => {
  it('does not activate premium while the payment is pending', async () => {
    const { admin, student, subscription, payment } = await pending();
    expect(subscription.status).toBe('PENDING_PAYMENT');
    expect(payment).toMatchObject({ amount: 150_000, status: 'PENDING', simulated: true });
    expect((await as(admin).post(`/payments/${payment.id}/check`)).body.payment.status).toBe('PENDING');
    expect(await premium(student)).toBe(false);
  });

  it('activates premium after verification and issues a receipt', async () => {
    const { admin, student, subscription, payment } = await pending();
    await pin(admin, payment.reference, 'PAY').expect(200);
    const after = await state(subscription.id);
    expect(after).toMatchObject({ status: 'ACTIVE' });
    expect(after.payments[0]).toMatchObject({ status: 'VERIFIED', amountReceived: 150_000 });
    expect(after.payments[0]!.receiptNumber).toMatch(/^EDU-/);
    expect(Math.round((after.expiry!.getTime() - Date.now()) / 86_400_000)).toBe(30);
    expect(await premium(student)).toBe(true);
    expect((await as(admin).get('/notifications')).body.notifications[0].type).toBe('PAYMENT_RECEIPT');
    expect((await as(admin).get(`/payments/${payment.id}/receipt.pdf`)).headers['content-type']).toMatch(/pdf/);
  });

  it('does not activate premium when the payment is declined', async () => {
    const { admin, student, subscription, payment } = await pending();
    await pin(admin, payment.reference, 'DECLINE').expect(200);
    expect((await state(subscription.id)).status).toBe('PAYMENT_FAILED');
    expect(await premium(student)).toBe(false);
    expect((await as(admin).get('/notifications')).body.notifications[0].type).toBe('PAYMENT_FAILED');
    expect((await as(admin).get(`/payments/${payment.id}/receipt.pdf`)).status).toBe(409);
  });

  it('does not activate premium when the amount is wrong', async () => {
    const { admin, student, subscription, payment } = await pending();
    await pin(admin, payment.reference, 'WRONG_AMOUNT').expect(200);
    const after = await state(subscription.id);
    expect(after.status).toBe('PAYMENT_FAILED');
    expect(after.payments[0]).toMatchObject({ status: 'FAILED', failureReason: 'AMOUNT_MISMATCH' });
    expect(after.payments[0]!.amountReceived).not.toBe(150_000);
    expect(await premium(student)).toBe(false);
  });

  it('does not believe a callback: it asks the gateway', async () => {
    const { student, subscription, payment } = await pending();
    expect((await callback(payment.reference, 'SUCCESS', 'forged')).status).toBe(401);
    // Correctly signed, but the gateway never received the money.
    expect((await callback(payment.reference, 'SUCCESS')).status).toBe(200);
    expect((await state(subscription.id)).status).not.toBe('ACTIVE');
    expect(await premium(student)).toBe(false);
  });

  it('handles repeated and simultaneous callbacks once', async () => {
    const { admin, subscription, payment } = await pending();
    await prisma.sandboxTransaction.update({ where: { reference: payment.reference }, data: { state: 'PAID', amountPaid: 150_000 } });
    await Promise.all([callback(payment.reference, 'SUCCESS'), callback(payment.reference, 'SUCCESS'), callback(payment.reference, 'SUCCESS')]);
    const { expiry } = await state(subscription.id);
    await callback(payment.reference, 'SUCCESS');
    expect((await state(subscription.id)).expiry).toEqual(expiry);
    const receipts = (await as(admin).get('/notifications')).body.notifications.filter((n: { type: string }) => n.type === 'PAYMENT_RECEIPT');
    expect(receipts).toHaveLength(1);
  });

  it('can be retried after a failure and then activated', async () => {
    const { admin, subscription, payment } = await pending();
    await pin(admin, payment.reference, 'DECLINE');
    const retry = await as(admin).post(`/subscriptions/${subscription.id}/retry`, { provider: 'AIRTEL_MONEY', phone: '0784123456' });
    expect(retry.body.subscription.status).toBe('PENDING_PAYMENT');
    await pin(admin, retry.body.payment.reference, 'PAY').expect(200);
    expect((await state(subscription.id)).status).toBe('ACTIVE');
    const { payments } = (await as(admin).get('/payments')).body;
    expect(payments).toHaveLength(2);
    expect(payments[0].planNameSw).toBe((await prisma.subscriptionPlan.findFirstOrThrow({ where: { nameEn: payments[0].planName } })).nameSw);
  });

  it('times out when nobody answers the PIN prompt', async () => {
    const { subscription, payment } = await pending();
    await prisma.payment.update({ where: { id: payment.id }, data: { createdAt: new Date(Date.now() - 20 * 60_000) } });
    await failStalePayments();
    const after = await state(subscription.id);
    expect([after.status, after.payments[0]!.failureReason]).toEqual(['PAYMENT_FAILED', 'TIMED_OUT']);
  });
});

describe('subscription life', () => {
  it('switches premium off at expiry even before the scheduled job, then renews', async () => {
    const { admin, student, subscription, payment, plan } = await pending();
    await pin(admin, payment.reference, 'PAY');
    await prisma.subscription.update({ where: { id: subscription.id }, data: { expiry: addDays(new Date(), -1) } });
    expect(await premium(student)).toBe(false);
    await expireSubscriptions();
    expect((await state(subscription.id)).status).toBe('EXPIRED');
    const renewed = await as(admin).post(`/subscriptions/${subscription.id}/renew`, { planCode: plan.code, provider: 'TIGO_PESA', phone: '0714123456' });
    expect(renewed.body.subscription.status).toBe('PENDING_PAYMENT');
    await pin(admin, renewed.body.payment.reference, 'PAY');
    expect(await premium(student)).toBe(true);
  });

  it('refuses transitions that are not in the state machine', async () => {
    const { admin, subscription, payment, plan } = await pending();
    const pay = { provider: 'MPESA', phone: '0754123456' };
    expect((await as(admin).post('/subscriptions', { planCode: plan.code, ...pay })).body.error.code).toBe('SUBSCRIPTION_EXISTS');
    expect((await as(admin).post(`/subscriptions/${subscription.id}/cancel`)).body.error.code).toBe('INVALID_TRANSITION');
    await pin(admin, payment.reference, 'PAY');
    expect((await as(admin).post(`/subscriptions/${subscription.id}/renew`, { planCode: plan.code, ...pay })).body.error.code).toBe('INVALID_TRANSITION');
  });

  it('can be cancelled after a failed payment, and a new one started', async () => {
    const { admin, subscription, payment, plan } = await pending();
    await pin(admin, payment.reference, 'DECLINE');
    expect((await as(admin).post(`/subscriptions/${subscription.id}/cancel`)).body.subscription.status).toBe('CANCELLED');
    expect((await as(admin).post('/subscriptions', { planCode: plan.code, provider: 'MPESA', phone: '0754123456' })).status).toBe(201);
  });

  it('belongs to the administrator\'s own school', async () => {
    const { subscription, payment, teacher } = await pending();
    const { admin: stranger } = await classroom({ premium: false });
    expect((await as(stranger).post(`/subscriptions/${subscription.id}/cancel`)).status).toBe(404);
    expect((await as(stranger).post(`/payments/${payment.id}/check`)).status).toBe(404);
    expect((await pin(stranger, payment.reference, 'PAY')).status).toBe(404);
    expect((await as(teacher).get('/payments')).status).toBe(403);
  });

  it('refuses phone numbers that are not Tanzanian mobile numbers', async () => {
    const { admin } = await classroom({ premium: false });
    const plan = await createPlan();
    expect((await as(admin).post('/subscriptions', { planCode: plan.code, provider: 'MPESA', phone: '12345' })).status).toBe(400);
  });
});

describe('a payment that arrives after the prompt timed out', () => {
  async function timedOut() {
    const room = await pending();
    await prisma.payment.update({ where: { id: room.payment.id }, data: { createdAt: addDays(new Date(), -1) } });
    await failStalePayments();
    expect((await state(room.subscription.id)).status).toBe('PAYMENT_FAILED');
    return room;
  }
  const arrives = (reference: string, amountPaid: number) => prisma.sandboxTransaction.update({ where: { reference }, data: { state: 'PAID', amountPaid } });

  it('withdraws the prompt, so it cannot be answered any more', async () => {
    const { admin, payment } = await timedOut();
    expect((await pin(admin, payment.reference, 'PAY')).body.error.code).toBe('PROMPT_ANSWERED');
  });

  it('still activates the subscription when the operator reports it paid', async () => {
    const { admin, student, subscription, payment } = await timedOut();
    await arrives(payment.reference, 150_000);
    await callback(payment.reference, 'PAID').expect(200);
    const after = await state(subscription.id);
    expect(after.status).toBe('ACTIVE');
    expect(after.payments[0]).toMatchObject({ status: 'VERIFIED', failureReason: null });
    expect(await premium(student)).toBe(true);
    expect((await as(admin).get('/notifications')).body.notifications[0].type).toBe('PAYMENT_RECEIPT');
  });

  it('is recorded and reported when a newer payment has already activated the subscription', async () => {
    const { admin, subscription, payment } = await timedOut();
    const retry = await as(admin).post(`/subscriptions/${subscription.id}/retry`, { provider: 'MPESA', phone: '0754123456' });
    await pin(admin, retry.body.payment.reference, 'PAY').expect(200);
    const expiry = (await state(subscription.id)).expiry;
    await arrives(payment.reference, 150_000);
    await Promise.all([callback(payment.reference, 'PAID'), callback(payment.reference, 'PAID')]);
    const after = await state(subscription.id);
    expect(after.expiry).toEqual(expiry);
    expect(after.payments[0]).toMatchObject({ status: 'FAILED', failureReason: 'PAID_LATE', amountReceived: 150_000 });
    const types = (await as(admin).get('/notifications')).body.notifications.map((n: { type: string }) => n.type);
    expect(types.filter((type: string) => type === 'PAYMENT_LATE')).toHaveLength(1);
  });
});
