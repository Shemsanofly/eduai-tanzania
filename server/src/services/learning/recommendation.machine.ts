import type { RecStatus } from '../../generated/prisma/client.js';
import type { TransitionTable } from '../../utils/state-machine.js';

export type RecommendationEvent = 'submit' | 'edit' | 'approve' | 'reject' | 'publish' | 'studentFinishes' | 'expire';

/** "SM AI Recommendation" in the submitted diagrams, arrow for arrow. */
export const recommendationTransitions: TransitionTable<RecStatus, RecommendationEvent> = {
  GENERATED: { submit: 'PENDING_REVIEW' },
  PENDING_REVIEW: { edit: 'PENDING_REVIEW', approve: 'APPROVED', reject: 'REJECTED' },
  APPROVED: { publish: 'PUBLISHED' },
  PUBLISHED: { studentFinishes: 'COMPLETED', expire: 'EXPIRED' },
  REJECTED: {},
  COMPLETED: {},
  EXPIRED: {},
};
/** Published --after(30 days)--> Expired */
export const EXPIRES_AFTER_DAYS = 30;
