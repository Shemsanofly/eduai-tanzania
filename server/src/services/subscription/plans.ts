import type { PlanCode } from '../../generated/prisma/client.js';
import { notFound } from '../../utils/errors.js';

/**
 * SubscriptionPlan of the class diagram. The plans change with the product and not while it runs, so they are code.
 * A payment keeps the price and the name of its own day.
 */
const details = {
  MONTHLY: { nameEn: 'Monthly', nameSw: 'Kila mwezi', priceTzs: 150_000, durationDays: 30, featured: false, descriptionEn: 'Try the AI services for one month.', descriptionSw: 'Jaribu huduma za AI kwa mwezi mmoja.' },
  TERM: { nameEn: 'School term', nameSw: 'Muhula', priceTzs: 450_000, durationDays: 120, featured: true, descriptionEn: 'Covers a full term, including examinations.', descriptionSw: 'Unatosha muhula mzima, pamoja na mitihani.' },
  ANNUAL: { nameEn: 'Full year', nameSw: 'Mwaka mzima', priceTzs: 1_200_000, durationDays: 365, featured: false, descriptionEn: 'Both terms and the holidays between them.', descriptionSw: 'Mihula yote miwili na likizo katikati yake.' },
} satisfies Record<PlanCode, object>;

export const planOf = (code: PlanCode) => ({ id: code, code, ...details[code] });
export type Plan = ReturnType<typeof planOf>;
/** Shortest first. */
export const plans = (Object.keys(details) as PlanCode[]).map(planOf);

export function findPlan(code: string): Plan {
  const plan = plans.find((p) => p.code === code);
  if (!plan) throw notFound('The plan');
  return plan;
}
