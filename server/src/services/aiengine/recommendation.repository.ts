import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../persistence/prisma.js';
import { audit } from '../../utils/audit.js';
import type { Pathway } from './pathway.js';
import { MODEL_VERSION } from './risk.js';

interface Draft extends Pathway {
  studentId: string;
  courseId: string;
  schoolId: string;
  language: 'EN' | 'SW';
  evidence: Prisma.InputJsonValue;
}

/**
 * Sequence message 11: saveRecommendation(PENDING).
 * State machine: created as Generated, then "submit" moves it to PendingReview. Both steps are recorded.
 * While a draft is still waiting, newer results refresh it, unless the teacher has already edited it.
 */
export async function saveRecommendation(draft: Draft): Promise<{ id: string; isNew: boolean }> {
  const values = {
    content: draft.content, language: draft.language, weakTopics: draft.weakTopics, evidence: draft.evidence, modelVersion: MODEL_VERSION,
  };
  const activities = { create: draft.activities.map((activity, index) => ({ ...activity, position: index + 1 })) };

  return prisma.$transaction(async (tx) => {
    // Serialises two results graded at the same moment for one student and course.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${draft.studentId}:${draft.courseId}`}))`;
    const waiting = await tx.recommendation.findFirst({ where: { studentId: draft.studentId, courseId: draft.courseId, status: 'PENDING_REVIEW' } });
    if (waiting) {
      // The conditions are checked again by the update itself: the teacher may be editing or approving at this moment.
      const { count } = await tx.recommendation.updateMany({ where: { id: waiting.id, status: 'PENDING_REVIEW', editedAt: null }, data: values });
      if (count) {
        await tx.recommendationActivity.deleteMany({ where: { recommendationId: waiting.id } });
        await tx.recommendation.update({ where: { id: waiting.id }, data: { activities } });
      }
      return { id: waiting.id, isNew: false };
    }
    const created = await tx.recommendation.create({ data: { studentId: draft.studentId, courseId: draft.courseId, status: 'GENERATED', ...values, activities } });
    const log = (from: string | null, to: string, event: string) =>
      audit({ schoolId: draft.schoolId, action: 'RECOMMENDATION_STATE', entityType: 'Recommendation', entityId: created.id, detail: { from, to, event } }, tx);
    await log(null, 'GENERATED', 'quizGraded');
    await tx.recommendation.update({ where: { id: created.id }, data: { status: 'PENDING_REVIEW' } });
    await log('GENERATED', 'PENDING_REVIEW', 'submit');
    return { id: created.id, isNew: true };
  });
}
