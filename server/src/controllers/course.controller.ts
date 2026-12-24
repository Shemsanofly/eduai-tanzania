import type { Request, Response } from 'express';
import { currentUser } from '../middleware/auth.js';
import { body, idParam } from '../middleware/validate.js';
import * as assignments from '../services/course/assignment.service.js';
import * as courses from '../services/course/course.service.js';
import * as plans from '../services/course/lesson-plan.service.js';
import * as materials from '../services/course/material.service.js';
import * as schemas from '../validators/course.validators.js';

/** CourseController in the class diagram. */
export async function list(req: Request, res: Response): Promise<void> {
  res.json({ courses: await courses.listCourses(currentUser(req)) });
}
export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json({ course: await courses.createCourse(currentUser(req), body(req, schemas.courseSchema)) });
}
export async function detail(req: Request, res: Response): Promise<void> {
  res.json({ course: await courses.courseDetail(currentUser(req), idParam(req)) });
}
export async function update(req: Request, res: Response): Promise<void> {
  res.json({ course: await courses.updateCourse(currentUser(req), idParam(req), body(req, schemas.courseChangesSchema)) });
}
export async function remove(req: Request, res: Response): Promise<void> {
  await courses.deleteCourse(currentUser(req), idParam(req));
  res.sendStatus(204);
}
export async function reassign(req: Request, res: Response): Promise<void> {
  res.json({ course: await courses.reassignCourse(currentUser(req), idParam(req), body(req, schemas.reassignSchema).teacherId) });
}
export async function enrol(req: Request, res: Response): Promise<void> {
  await courses.enrol(currentUser(req), idParam(req));
  res.status(201).json({ enrolled: true });
}
export async function leave(req: Request, res: Response): Promise<void> {
  await courses.leaveCourse(currentUser(req), idParam(req));
  res.sendStatus(204);
}
export async function students(req: Request, res: Response): Promise<void> {
  res.json({ students: await courses.courseStudents(currentUser(req), idParam(req)) });
}
export async function analytics(req: Request, res: Response): Promise<void> {
  res.json(await courses.courseAnalytics(currentUser(req), idParam(req)));
}

// ───────────── Materials ─────────────
export async function uploadMaterial(req: Request, res: Response): Promise<void> {
  try {
    const material = await materials.uploadMaterial(currentUser(req), idParam(req), body(req, schemas.materialSchema), req.file);
    if (!material.fileName) await materials.discardUpload(req.file);
    res.status(201).json({ material });
  } catch (error) {
    // A refused upload must not stay on the disk.
    await materials.discardUpload(req.file);
    throw error;
  }
}
export async function openMaterial(req: Request, res: Response): Promise<void> {
  res.json({ material: await materials.openMaterial(currentUser(req), idParam(req)) });
}
export async function downloadMaterial(req: Request, res: Response): Promise<void> {
  const file = await materials.downloadMaterial(currentUser(req), idParam(req));
  await new Promise<void>((resolve, reject) => {
    res.sendFile(file.path, {
      headers: { 'Content-Type': file.mimeType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}` },
    }, (error) => (error ? reject(error) : resolve()));
  });
}
export async function updateMaterial(req: Request, res: Response): Promise<void> {
  res.json({ material: await materials.updateMaterial(currentUser(req), idParam(req), body(req, schemas.materialChangesSchema)) });
}
export async function removeMaterial(req: Request, res: Response): Promise<void> {
  await materials.deleteMaterial(currentUser(req), idParam(req));
  res.sendStatus(204);
}
export async function materialProgress(req: Request, res: Response): Promise<void> {
  const { completed } = body(req, schemas.progressSchema);
  await materials.setMaterialProgress(currentUser(req), idParam(req), completed);
  res.json({ completed });
}

// ───────────── Assignments and quizzes ─────────────
export async function createAssignment(req: Request, res: Response): Promise<void> {
  res.status(201).json({ assignment: await assignments.createAssignment(currentUser(req), idParam(req), body(req, schemas.assignmentSchema)) });
}
export async function quizDraft(req: Request, res: Response): Promise<void> {
  res.status(201).json({ assignment: await assignments.requestQuizDraft(currentUser(req), idParam(req), body(req, schemas.quizDraftSchema)) });
}
export async function getAssignment(req: Request, res: Response): Promise<void> {
  res.json({ assignment: await assignments.getAssignment(currentUser(req), idParam(req)) });
}
export async function updateAssignment(req: Request, res: Response): Promise<void> {
  res.json({ assignment: await assignments.updateAssignment(currentUser(req), idParam(req), body(req, schemas.assignmentChangesSchema)) });
}
export async function removeAssignment(req: Request, res: Response): Promise<void> {
  await assignments.deleteAssignment(currentUser(req), idParam(req));
  res.sendStatus(204);
}
export async function approveAssignment(req: Request, res: Response): Promise<void> {
  res.json({ assignment: await assignments.approveAssignment(currentUser(req), idParam(req)) });
}
export async function publishAssignment(req: Request, res: Response): Promise<void> {
  res.json({ assignment: await assignments.publishAssignment(currentUser(req), idParam(req), body(req, schemas.publishSchema).dueDate) });
}
export async function submissions(req: Request, res: Response): Promise<void> {
  res.json({ attempts: await assignments.listSubmissions(currentUser(req), idParam(req)) });
}

// ───────────── Lesson plans ─────────────
export async function listPlans(req: Request, res: Response): Promise<void> {
  res.json({ lessonPlans: await plans.listLessonPlans(currentUser(req), req.params.id ? idParam(req) : undefined) });
}
export async function createPlan(req: Request, res: Response): Promise<void> {
  res.status(201).json({ lessonPlan: await plans.createLessonPlan(currentUser(req), idParam(req), body(req, schemas.lessonPlanRequestSchema)) });
}
export async function getPlan(req: Request, res: Response): Promise<void> {
  res.json({ lessonPlan: await plans.getLessonPlan(currentUser(req), idParam(req)) });
}
export async function updatePlan(req: Request, res: Response): Promise<void> {
  res.json({ lessonPlan: await plans.updateLessonPlan(currentUser(req), idParam(req), body(req, schemas.lessonPlanChangesSchema)) });
}
export async function approvePlan(req: Request, res: Response): Promise<void> {
  res.json({ lessonPlan: await plans.approveLessonPlan(currentUser(req), idParam(req)) });
}
export async function removePlan(req: Request, res: Response): Promise<void> {
  await plans.deleteLessonPlan(currentUser(req), idParam(req));
  res.sendStatus(204);
}
