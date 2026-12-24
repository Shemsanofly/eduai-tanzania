import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentSchoolId, currentUser } from '../middleware/auth.js';
import { body, idParam, query } from '../middleware/validate.js';
import { manageCourse } from '../services/course/course.service.js';
import * as attempts from '../services/learning/attempt.service.js';
import * as progress from '../services/learning/progress.service.js';
import * as recommendations from '../services/learning/recommendation.service.js';
import { chatTutor, generateInsights, teacherDashboard } from '../services/learning/review.service.js';
import { language } from '../validators/common.js';
import * as schemas from '../validators/learning.validators.js';

const languageQuery = z.object({ lang: language.default('EN') });

/** LearningController in the class diagram. */
export async function submitAttempt(req: Request, res: Response): Promise<void> {
  res.status(201).json(await attempts.submitAttempt(currentUser(req), idParam(req), body(req, schemas.attemptSchema).answers));
}
export async function getAttempt(req: Request, res: Response): Promise<void> {
  res.json({ attempt: await attempts.getAttempt(currentUser(req), idParam(req)) });
}
export async function markAttempt(req: Request, res: Response): Promise<void> {
  const { marks, note } = body(req, schemas.markSchema);
  res.json({ attempt: await attempts.markAttempt(currentUser(req), idParam(req), marks, note) });
}

export async function dashboard(req: Request, res: Response): Promise<void> {
  const { id, role } = currentUser(req);
  res.json(role === 'TEACHER' ? await teacherDashboard(id) : await progress.studentDashboard(id));
}
export async function performance(req: Request, res: Response): Promise<void> {
  res.json(await progress.performanceHistory(currentUser(req).id));
}
export async function practice(req: Request, res: Response): Promise<void> {
  const { courseId, topic } = query(req, schemas.practiceSchema);
  res.json({ questions: await progress.practiceQuestions(currentUser(req).id, courseId, topic) });
}
export async function checkPractice(req: Request, res: Response): Promise<void> {
  res.json({ results: await progress.checkPractice(currentUser(req).id, body(req, schemas.practiceCheckSchema).answers) });
}

// ───────────── Recommendations ─────────────
export async function myRecommendations(req: Request, res: Response): Promise<void> {
  res.json({ recommendations: await recommendations.myRecommendations(currentUser(req).id) });
}
export async function completeActivity(req: Request, res: Response): Promise<void> {
  res.json({ recommendation: await recommendations.completeActivity(currentUser(req), idParam(req), idParam(req, 'activityId')) });
}
export async function listReviews(req: Request, res: Response): Promise<void> {
  res.json({ recommendations: await recommendations.listForReview(currentUser(req).id, query(req, schemas.reviewListSchema).status) });
}
export async function editRecommendation(req: Request, res: Response): Promise<void> {
  const { content, seenAt } = body(req, schemas.editRecommendationSchema);
  res.json({ recommendation: await recommendations.editRecommendation(currentUser(req), idParam(req), content, seenAt) });
}
export async function reviewRecommendation(req: Request, res: Response): Promise<void> {
  res.json({ recommendation: await recommendations.reviewRecommendation(currentUser(req), idParam(req), body(req, schemas.reviewSchema)) });
}

// ───────────── AI insights ─────────────
export async function courseInsights(req: Request, res: Response): Promise<void> {
  const course = await manageCourse(currentUser(req), idParam(req));
  res.json(await generateInsights({ courseId: course.id }, query(req, languageQuery).lang));
}
export async function schoolInsights(req: Request, res: Response): Promise<void> {
  res.json(await generateInsights({ schoolId: currentSchoolId(req) }, query(req, languageQuery).lang));
}

// ───────────── AI tutor ─────────────
export function tutorStatus(_req: Request, res: Response): void {
  res.json(chatTutor.tutorStatus());
}
export async function askTutor(req: Request, res: Response): Promise<void> {
  res.status(201).json(await chatTutor.ask(currentUser(req).id, body(req, schemas.askSchema)));
}
export async function listConversations(req: Request, res: Response): Promise<void> {
  res.json({ conversations: await chatTutor.listConversations(currentUser(req).id) });
}
export async function getConversation(req: Request, res: Response): Promise<void> {
  res.json({ conversation: await chatTutor.getConversation(currentUser(req).id, idParam(req)) });
}
export async function deleteConversation(req: Request, res: Response): Promise<void> {
  await chatTutor.deleteConversation(currentUser(req).id, idParam(req));
  res.sendStatus(204);
}
