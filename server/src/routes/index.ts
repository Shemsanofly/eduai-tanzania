import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import * as auth from '../controllers/auth.controller.js';
import * as course from '../controllers/course.controller.js';
import * as learning from '../controllers/learning.controller.js';
import * as monitoring from '../controllers/monitoring.controller.js';
import * as notification from '../controllers/notification.controller.js';
import * as subscription from '../controllers/subscription.controller.js';
import { requireAuth, requirePlatformOperator, requirePremium, requireRole } from '../middleware/auth.js';
import { failedSignInLimits, linkLimit, signInLimit, tutorLimit } from '../middleware/rate-limit.js';
import { uploadMaterialFile } from '../middleware/upload.js';

/**
 * The whole REST API in one place. Roles are checked here, and the services check the relation
 * (assigned course, linked student, own school), because a role alone never gives access to a record.
 */
export const api = Router();

const student = requireRole('STUDENT');
const teacher = requireRole('TEACHER');
const parent = requireRole('PARENT');
const schoolAdmin = requireRole('SCHOOL_ADMIN');
const staff = requireRole('TEACHER', 'SCHOOL_ADMIN');
const member = requireRole('STUDENT', 'TEACHER', 'SCHOOL_ADMIN');
const conversation = requireRole('PARENT', 'TEACHER');

// ───────────── Public ─────────────
api.get('/health', (_req, res) => void res.json({ ok: true }));
api.get('/public/plans', subscription.plans);
api.post('/payments/callback', subscription.handleCallback);
api.post('/auth/login', signInLimit, failedSignInLimits, auth.login);
api.post('/auth/register/student', signInLimit, auth.registerStudent);
api.post('/auth/register/teacher', signInLimit, auth.registerTeacher);
api.post('/auth/register/parent', signInLimit, auth.registerParent);
api.post('/auth/register/school', signInLimit, auth.registerSchool);
api.post('/auth/refresh', auth.refresh);
api.post('/auth/logout', auth.logout);

api.use(requireAuth);

// ───────────── Everyone signed in ─────────────
api.get('/auth/me', auth.me);
api.patch('/auth/me', auth.updateMe);
api.post('/auth/change-password', signInLimit, auth.changePassword);
api.get('/notifications', notification.list);
api.post('/notifications/read-all', notification.readAll);
api.post('/notifications/:id/read', notification.read);

// ───────────── Process 1: learning and AI recommendations ─────────────
api.get('/learning/dashboard', requireRole('STUDENT', 'TEACHER'), learning.dashboard);
api.get('/learning/performance', student, learning.performance);
api.get('/learning/feedback', student, monitoring.myFeedback);
api.get('/learning/recommendations', student, learning.myRecommendations);
api.post('/learning/recommendations/:id/activities/:activityId/complete', student, learning.completeActivity);
api.get('/learning/practice', student, learning.practice);
api.post('/learning/practice/check', student, learning.checkPractice);
api.post('/assignments/:id/attempts', student, learning.submitAttempt);
api.get('/attempts/:id', member, learning.getAttempt);
api.post('/attempts/:id/mark', teacher, learning.markAttempt);
api.get('/reviews/recommendations', teacher, learning.listReviews);
api.patch('/reviews/recommendations/:id', teacher, learning.editRecommendation);
api.post('/reviews/recommendations/:id', teacher, learning.reviewRecommendation);
api.get('/insights/courses/:id', staff, requirePremium, learning.courseInsights);
api.get('/insights/school', schoolAdmin, requirePremium, learning.schoolInsights);

api.get('/tutor/status', member, learning.tutorStatus);
api.post('/tutor/ask', student, requirePremium, tutorLimit, learning.askTutor);
api.get('/tutor/conversations', student, learning.listConversations);
api.get('/tutor/conversations/:id', student, learning.getConversation);
api.delete('/tutor/conversations/:id', student, learning.deleteConversation);

// ───────────── Process 2: courses, materials, assignments ─────────────
api.get('/courses', member, course.list);
api.post('/courses', staff, course.create);
api.get('/courses/:id', member, course.detail);
api.patch('/courses/:id', staff, course.update);
api.delete('/courses/:id', staff, course.remove);
api.patch('/courses/:id/teacher', schoolAdmin, course.reassign);
api.post('/courses/:id/enroll', student, course.enrol);
api.delete('/courses/:id/enroll', student, course.leave);
api.get('/courses/:id/students', staff, course.students);
api.get('/courses/:id/analytics', staff, course.analytics);
api.post('/courses/:id/materials', teacher, uploadMaterialFile, course.uploadMaterial);
api.post('/courses/:id/assignments', teacher, course.createAssignment);
api.post('/courses/:id/quiz-draft', teacher, requirePremium, course.quizDraft);
api.get('/courses/:id/lesson-plans', teacher, course.listPlans);
api.post('/courses/:id/lesson-plans', teacher, requirePremium, course.createPlan);

api.get('/materials/:id', member, course.openMaterial);
api.get('/materials/:id/file', member, course.downloadMaterial);
api.patch('/materials/:id', teacher, course.updateMaterial);
api.delete('/materials/:id', teacher, course.removeMaterial);
api.post('/materials/:id/progress', student, course.materialProgress);

api.get('/assignments/:id', member, course.getAssignment);
api.patch('/assignments/:id', teacher, course.updateAssignment);
api.delete('/assignments/:id', teacher, course.removeAssignment);
api.post('/assignments/:id/approve', teacher, course.approveAssignment);
api.post('/assignments/:id/publish', teacher, course.publishAssignment);
api.get('/assignments/:id/attempts', teacher, course.submissions);

api.get('/lesson-plans', teacher, course.listPlans);
api.get('/lesson-plans/:id', teacher, course.getPlan);
api.patch('/lesson-plans/:id', teacher, course.updatePlan);
api.delete('/lesson-plans/:id', teacher, course.removePlan);
api.post('/lesson-plans/:id/approve', teacher, course.approvePlan);

// ───────────── Process 3: monitoring and communication ─────────────
api.get('/parent/links', parent, auth.listLinks);
api.post('/parent/links', parent, linkLimit, auth.createLink);
api.delete('/parent/links/:id', parent, auth.removeLink);
api.get('/monitoring/students', parent, monitoring.myStudents);
api.get('/monitoring/students/:id/report', monitoring.studentReport);
api.get('/monitoring/students/:id/report.pdf', monitoring.studentReportFile);
api.get('/monitoring/students/:id/alerts', requireRole('PARENT', 'TEACHER', 'SCHOOL_ADMIN'), monitoring.studentAlerts);
api.get('/monitoring/students/:id/term-reports', monitoring.termReports);
api.get('/monitoring/students/:id/term-reports/:reportId.pdf', monitoring.termReportFile);
api.get('/alerts', teacher, monitoring.listAlerts);
api.post('/alerts/scan', teacher, requirePremium, monitoring.scanAlerts);
api.post('/alerts/:id/review', teacher, monitoring.reviewAlert);
api.get('/messages/contacts', conversation, monitoring.contacts);
api.get('/messages/threads', conversation, monitoring.listThreads);
api.get('/messages/threads/:id', conversation, monitoring.readThread);
api.post('/messages/threads/:id', conversation, monitoring.replyToThread);
api.post('/messages', conversation, monitoring.sendMessage);
api.post('/feedback', teacher, monitoring.createFeedback);
api.get('/reports/terms', schoolAdmin, monitoring.terms);
api.post('/reports/term', schoolAdmin, monitoring.publishTerm);
api.get('/reports/school', schoolAdmin, monitoring.schoolReport);
api.get('/reports/school.csv', schoolAdmin, monitoring.schoolReportCsv);
api.get('/reports/school.pdf', schoolAdmin, monitoring.schoolReportFile);

// ───────────── Process 4: subscription and payment ─────────────
api.get('/subscriptions/current', member, subscription.current);
api.post('/subscriptions', schoolAdmin, subscription.create);
api.post('/subscriptions/:id/retry', schoolAdmin, subscription.retry);
api.post('/subscriptions/:id/renew', schoolAdmin, subscription.renew);
api.post('/subscriptions/:id/cancel', schoolAdmin, subscription.cancel);
api.get('/payments', schoolAdmin, subscription.payments);
api.post('/payments/:id/check', schoolAdmin, subscription.checkPayment);
api.get('/payments/:id/receipt.pdf', schoolAdmin, subscription.receiptFile);
api.post('/sandbox/confirm-pin', schoolAdmin, subscription.sandboxConfirmPin);
api.post('/sandbox/expire', schoolAdmin, subscription.sandboxExpire);

// ───────────── School administration ─────────────
api.get('/admin/overview', schoolAdmin, admin.overview);
api.get('/admin/usage', schoolAdmin, admin.usage);
api.get('/admin/users', schoolAdmin, admin.listUsers);
api.post('/admin/users', schoolAdmin, admin.createUser);
api.patch('/admin/users/:id', schoolAdmin, admin.updateUser);
api.patch('/admin/users/:id/status', schoolAdmin, admin.setStatus);
api.patch('/admin/users/:id/role', schoolAdmin, admin.setRole);
api.post('/admin/users/:id/reset-password', schoolAdmin, admin.resetPassword);
api.get('/admin/links', schoolAdmin, admin.listLinks);
api.post('/admin/links', schoolAdmin, admin.createLink);
api.delete('/admin/links/:id', schoolAdmin, admin.removeLink);
api.post('/admin/students/:id/link-code', schoolAdmin, admin.newLinkCode);
api.get('/admin/school', schoolAdmin, admin.getSchool);
api.patch('/admin/school', schoolAdmin, admin.updateSchool);
api.post('/admin/school/join-code', schoolAdmin, admin.newJoinCode);
api.get('/admin/audit', schoolAdmin, admin.auditTrail);
api.get('/platform/schools', requirePlatformOperator, admin.listSchools);
api.patch('/platform/schools/:id/status', requirePlatformOperator, admin.setSchoolStatus);
api.post('/platform/reset-password', requirePlatformOperator, admin.resetAsOperator);
