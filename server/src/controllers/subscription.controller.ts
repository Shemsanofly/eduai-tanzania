import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentSchoolId, currentUser } from '../middleware/auth.js';
import { body, idParam, query } from '../middleware/validate.js';
import { isSigned, signCallback } from '../services/subscription/gateways/signature.js';
import * as subscriptions from '../services/subscription/subscription.service.js';
import { unauthorized } from '../utils/errors.js';
import { language } from '../validators/common.js';
import * as schemas from '../validators/subscription.validators.js';
import { receiptPdf, sendPdf } from './documents.js';

const admin = (req: Request) => ({ id: currentUser(req).id, schoolId: currentSchoolId(req) });

/** SubscriptionController in the class diagram. */
export async function plans(_req: Request, res: Response): Promise<void> {
  res.json({ plans: await subscriptions.listPlans() });
}
export async function current(req: Request, res: Response): Promise<void> {
  res.json(await subscriptions.currentSubscription(currentSchoolId(req)));
}
export async function create(req: Request, res: Response): Promise<void> {
  const { planCode, ...request } = body(req, schemas.subscribeSchema);
  res.status(201).json(await subscriptions.createSubscription(admin(req), planCode, request));
}
export async function retry(req: Request, res: Response): Promise<void> {
  res.status(201).json(await subscriptions.retrySubscription(admin(req), idParam(req), body(req, schemas.retrySchema)));
}
export async function renew(req: Request, res: Response): Promise<void> {
  const { planCode, ...request } = body(req, schemas.subscribeSchema);
  res.status(201).json(await subscriptions.renewSubscription(admin(req), idParam(req), planCode, request));
}
export async function cancel(req: Request, res: Response): Promise<void> {
  res.json({ subscription: await subscriptions.cancelSubscription(admin(req), idParam(req)) });
}

export async function payments(req: Request, res: Response): Promise<void> {
  res.json({ payments: await subscriptions.paymentHistory(currentSchoolId(req)) });
}
export async function checkPayment(req: Request, res: Response): Promise<void> {
  res.json({ payment: await subscriptions.checkPayment(admin(req), idParam(req)) });
}
export async function receiptFile(req: Request, res: Response): Promise<void> {
  const payment = await subscriptions.receipt(admin(req), idParam(req));
  const { lang } = query(req, z.object({ lang: language.default('EN') }));
  sendPdf(res, payment.receiptNumber!, await receiptPdf(payment, lang));
}

/** SubscriptionController.handleCallback(). Public, so the signature is checked before anything else. */
export async function handleCallback(req: Request, res: Response): Promise<void> {
  await receive(body(req, schemas.callbackSchema), req.get('X-Callback-Signature'));
  res.json({ received: true });
}
async function receive(callback: { reference: string; status: string }, signature: string | undefined): Promise<void> {
  if (!isSigned(callback, signature)) throw unauthorized('BAD_SIGNATURE', 'The signature is not valid.');
  await subscriptions.handleCallback(callback.reference);
}

/** The simulated phone. It answers the prompt, then sends the signed callback an operator would send, through the same check. */
export async function sandboxConfirmPin(req: Request, res: Response): Promise<void> {
  const { reference, outcome } = body(req, schemas.pinSchema);
  await subscriptions.sandboxConfirmPin(admin(req), reference, outcome);
  const callback = { reference, status: outcome };
  await receive(callback, signCallback(callback));
  res.json(await subscriptions.currentSubscription(currentSchoolId(req)));
}
export async function sandboxExpire(req: Request, res: Response): Promise<void> {
  res.json(await subscriptions.sandboxExpireNow(admin(req)));
}
