import type { SubStatus } from '../../generated/prisma/client.js';
import type { TransitionTable } from '../../utils/state-machine.js';

export type SubscriptionEvent = 'callbackReceived' | 'verified' | 'verificationFailed' | 'retry' | 'cancel' | 'dateReached' | 'renew' | 'closeAccount';

/** "SM Subscription" in the submitted diagrams, arrow for arrow. */
export const subscriptionTransitions: TransitionTable<SubStatus, SubscriptionEvent> = {
  PENDING_PAYMENT: { callbackReceived: 'VERIFYING' },
  VERIFYING: { verified: 'ACTIVE', verificationFailed: 'PAYMENT_FAILED' },
  ACTIVE: { dateReached: 'EXPIRED' },
  PAYMENT_FAILED: { retry: 'PENDING_PAYMENT', cancel: 'CANCELLED' },
  EXPIRED: { renew: 'PENDING_PAYMENT', closeAccount: 'CANCELLED' },
  CANCELLED: {},
};
