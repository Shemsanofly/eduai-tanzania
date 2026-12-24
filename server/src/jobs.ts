import { expireRecommendations } from './services/learning/recommendation.service.js';
import { scanPremiumSchools } from './services/aiengine/analysis.service.js';
import { expireSubscriptions, failStalePayments } from './services/subscription/subscription.service.js';
import { removeOldSessions } from './services/usermanagement/session.service.js';

/** The time events in the state machines: after(30 days), dateReached and unanswered PIN prompts. */
const JOBS: Record<string, () => Promise<unknown>> = {
  failStalePayments, expireSubscriptions, expireRecommendations, scanPremiumSchools, removeOldSessions,
};
const EVERY_MS = 10 * 60_000;

async function runAll(): Promise<void> {
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      await job();
    } catch (error) {
      console.error(`[jobs] ${name} failed`, error);
    }
  }
}

export function startJobs(): () => void {
  void runAll();
  const timer = setInterval(() => void runAll(), EVERY_MS);
  return () => clearInterval(timer);
}
