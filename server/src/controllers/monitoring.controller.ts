import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentSchoolId, currentUser } from '../middleware/auth.js';
import { body, idParam, query } from '../middleware/validate.js';
import { scanMyCourses } from '../services/learning/review.service.js';
import * as alerts from '../services/monitoring/alert.service.js';
import { feedbackFor, sendFeedback } from '../services/monitoring/feedback.service.js';
import * as messages from '../services/monitoring/message.service.js';
import * as reports from '../services/monitoring/report.service.js';
import { toCsv } from '../utils/csv.js';
import { language } from '../validators/common.js';
import { reviewListSchema } from '../validators/learning.validators.js';
import * as schemas from '../validators/monitoring.validators.js';
import { schoolReportPdf, sendPdf, studentReportPdf } from './documents.js';

const lang = (req: Request) => query(req, z.object({ lang: language.default('EN') })).lang;

/** MonitoringController in the class diagram. */
export async function myStudents(req: Request, res: Response): Promise<void> {
  res.json({ students: await reports.parentOverview(currentUser(req).id) });
}
export async function studentReport(req: Request, res: Response): Promise<void> {
  res.json({ report: await reports.viewReport(currentUser(req), idParam(req)) });
}
export async function studentReportFile(req: Request, res: Response): Promise<void> {
  const report = await reports.viewReport(currentUser(req), idParam(req));
  sendPdf(res, `eduai-report-${report.student.regNo}`, await studentReportPdf(report, lang(req)));
}
export async function termReports(req: Request, res: Response): Promise<void> {
  res.json({ reports: await reports.termReports(currentUser(req), idParam(req)) });
}
export async function termReportFile(req: Request, res: Response): Promise<void> {
  const { term, data } = await reports.termReport(currentUser(req), idParam(req), idParam(req, 'reportId'));
  sendPdf(res, `eduai-${data.student.regNo}-${term}`, await studentReportPdf(data, lang(req), term));
}
export async function publishTerm(req: Request, res: Response): Promise<void> {
  const { id, schoolId } = { ...currentUser(req), schoolId: currentSchoolId(req) };
  res.status(201).json({ published: await reports.publishTermReports({ ...currentUser(req), id, schoolId }, body(req, schemas.termSchema).term) });
}
export async function terms(req: Request, res: Response): Promise<void> {
  res.json({ terms: await reports.publishedTerms(currentSchoolId(req)) });
}

export async function schoolReport(req: Request, res: Response): Promise<void> {
  res.json({ report: await reports.schoolReport(currentSchoolId(req)) });
}
export async function schoolReportCsv(req: Request, res: Response): Promise<void> {
  const { courses } = await reports.schoolReport(currentSchoolId(req));
  const rows = courses.map((c) => [c.title, c.subject, c.form, c.teacher, c.students, c.assignments, c.average, c.atRisk]);
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="eduai-school-report.csv"')
    .send(toCsv([['Course', 'Subject', 'Form', 'Teacher', 'Students', 'Published work', 'Average %', 'High risk'], ...rows]));
}
export async function schoolReportFile(req: Request, res: Response): Promise<void> {
  sendPdf(res, 'eduai-school-report', await schoolReportPdf(await reports.schoolReport(currentSchoolId(req)), lang(req)));
}

// ───────────── Alerts ─────────────
export async function listAlerts(req: Request, res: Response): Promise<void> {
  res.json({ alerts: await alerts.listAlerts(currentUser(req).id, query(req, reviewListSchema).status) });
}
export async function scanAlerts(req: Request, res: Response): Promise<void> {
  res.json(await scanMyCourses(currentUser(req).id));
}
export async function reviewAlert(req: Request, res: Response): Promise<void> {
  res.json({ alert: await alerts.reviewAlert(currentUser(req), idParam(req), body(req, schemas.alertReviewSchema)) });
}
export async function studentAlerts(req: Request, res: Response): Promise<void> {
  res.json({ alerts: await alerts.sentAlerts(currentUser(req), idParam(req)) });
}

// ───────────── Messages and feedback ─────────────
export async function contacts(req: Request, res: Response): Promise<void> {
  res.json({ contacts: await messages.contacts(currentUser(req)) });
}
export async function sendMessage(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  if (user.role === 'PARENT') {
    const { studentId, teacherId, body: text } = body(req, schemas.newMessageSchema);
    res.status(201).json(await messages.startThread(user, { parentId: user.id, teacherId, studentId }, text));
  } else {
    const { studentId, parentId, body: text } = body(req, schemas.parentMessageSchema);
    res.status(201).json(await messages.startThread(user, { parentId, teacherId: user.id, studentId }, text));
  }
}
export async function listThreads(req: Request, res: Response): Promise<void> {
  res.json({ threads: await messages.listThreads(currentUser(req)) });
}
export async function readThread(req: Request, res: Response): Promise<void> {
  res.json({ thread: await messages.readThread(currentUser(req), idParam(req)) });
}
export async function replyToThread(req: Request, res: Response): Promise<void> {
  res.status(201).json({ message: await messages.reply(currentUser(req), idParam(req), body(req, schemas.replySchema).body) });
}
export async function createFeedback(req: Request, res: Response): Promise<void> {
  res.status(201).json({ feedback: await sendFeedback(currentUser(req), body(req, schemas.feedbackSchema)) });
}
export async function myFeedback(req: Request, res: Response): Promise<void> {
  res.json({ feedback: await feedbackFor(currentUser(req).id) });
}
