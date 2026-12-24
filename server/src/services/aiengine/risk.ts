import type { RiskLevel } from '../../generated/prisma/client.js';
import type { CourseHistory } from '../../persistence/performance.repository.js';
import { clamp } from '../../utils/numbers.js';

export const MODEL_VERSION = 'eduai-insight-1.0';

export interface RiskFactor {
  factor: 'average' | 'trend' | 'missedWork' | 'progress';
  /** The measured value a teacher can check. */
  value: number;
  /** Contribution to the score, already weighted. */
  points: number;
}
export interface RiskAssessment {
  level: Exclude<RiskLevel, 'NOT_ASSESSED'>;
  score: number;
  factors: RiskFactor[];
}

/**
 * AIEngine.predictRisk(). A transparent score from 0 (no concern) to 100.
 *
 *   average result   45   0 points at 75% and above, all 45 at 25% and below
 *   recent trend     20   0 points when steady or rising, all 20 after a fall of 25 points
 *   missed work      20   share of work past its due date with nothing handed in
 *   course progress  15   share of materials and work not finished
 *
 * Returns null when there is no evidence yet. A new student is not "low risk", they are unknown.
 */
export function predictRisk(history: CourseHistory): RiskAssessment | null {
  if (history.average === null && history.missed.length === 0) return null;
  const share = (value: number) => clamp(value, 0, 1);
  const factors: RiskFactor[] = [];
  const add = (factor: RiskFactor['factor'], value: number, weight: number, severity: number) =>
    factors.push({ factor, value, points: Math.round(weight * share(severity)) });

  if (history.average !== null) add('average', history.average, 45, (75 - history.average) / 50);
  add('trend', history.trend ?? 0, 20, -(history.trend ?? 0) / 25);
  const missedShare = history.assignmentsTotal ? history.missed.length / history.assignmentsTotal : 0;
  add('missedWork', history.missed.length, 20, missedShare * 2);
  add('progress', history.progress, 15, (100 - history.progress) / 100);

  const score = factors.reduce((sum, f) => sum + f.points, 0);
  return { score, level: score >= 45 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW', factors };
}
