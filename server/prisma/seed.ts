import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../src/config/env.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { updatePerformanceRecord } from '../src/persistence/performance.repository.js';
import { prisma } from '../src/persistence/prisma.js';
import type { AuthUser } from '../src/persistence/user.repository.js';
import { analysePerformance, detectRisk } from '../src/services/aiengine/analysis.service.js';
import { knowledge } from '../src/services/aiengine/knowledge/index.js';
import type { BankQuestion } from '../src/services/aiengine/knowledge/types.js';
import { DemoProvider } from '../src/services/aiengine/providers/demo.provider.js';
import * as chatTutor from '../src/services/aiengine/tutor.service.js';
import { completeActivity, reviewRecommendation } from '../src/services/learning/recommendation.service.js';
import { reviewAlert } from '../src/services/monitoring/alert.service.js';
import { sendFeedback } from '../src/services/monitoring/feedback.service.js';
import { reply, startThread } from '../src/services/monitoring/message.service.js';
import { publishTermReports } from '../src/services/monitoring/report.service.js';
import { registerNotificationSubscribers } from '../src/services/notification/subscribers.js';
import { hashPassword } from '../src/services/usermanagement/auth.service.js';
import { randomCode } from '../src/utils/codes.js';
import { addDays } from '../src/utils/numbers.js';
import { PdfBuilder } from '../src/utils/pdf.js';

/**
 * Demonstration data. All people, schools, phone numbers and payments are invented.
 * Running it twice changes nothing: plans are upserted and an existing demonstration school is left alone.
 * Results are stored through the same analysis, review and notification code the application uses.
 */
const PASSWORD = 'Elimu2026!';
const SCHOOL_CODE = 'MLIMANI';
const now = new Date();
const daysAgo = (days: number, hour = 9) => {
  const date = addDays(now, -days);
  date.setUTCHours(hour, 0, 0, 0);
  // "Today at 13:00" may still be ahead.
  return date > now ? new Date(now.getTime() - 60_000) : date;
};

/** Repeatable pseudo-random numbers, so every installation shows the same marks. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}
const random = sequence(2026);

async function plans() {
  const list = [
    { code: 'MONTHLY', nameEn: 'Monthly', nameSw: 'Kila mwezi', priceTzs: 150_000, durationDays: 30, featured: false, descriptionEn: 'Try the AI services for one month.', descriptionSw: 'Jaribu huduma za AI kwa mwezi mmoja.' },
    { code: 'TERM', nameEn: 'School term', nameSw: 'Muhula', priceTzs: 450_000, durationDays: 120, featured: true, descriptionEn: 'Covers a full term, including examinations.', descriptionSw: 'Unatosha muhula mzima, pamoja na mitihani.' },
    { code: 'ANNUAL', nameEn: 'Full year', nameSw: 'Mwaka mzima', priceTzs: 1_200_000, durationDays: 365, featured: false, descriptionEn: 'Both terms and the holidays between them.', descriptionSw: 'Mihula yote miwili na likizo katikati yake.' },
  ];
  for (const { code, ...plan } of list) await prisma.subscriptionPlan.upsert({ where: { code }, create: { code, ...plan }, update: plan });
}

async function main() {
  await plans();
  if (await prisma.school.findUnique({ where: { code: SCHOOL_CODE } })) {
    console.log('The demonstration school already exists, so nothing was changed.');
    return;
  }
  registerNotificationSubscribers();
  const passwordHash = await hashPassword(PASSWORD);
  let phone = 700_000_100;
  const base = (name: string, email: string, schoolId: string | null, language: 'EN' | 'SW' = 'EN') => {
    phone += 1;
    return { fullName: name, email: `${email}@eduai.example`, passwordHash, language, schoolId, phone: `+255${phone}`, createdAt: daysAgo(75) };
  };
  const admin = (name: string, email: string, schoolId: string, position: string, platformOperator = false) =>
    prisma.user.create({ data: { ...base(name, email, schoolId), role: 'SCHOOL_ADMIN', schoolAdmin: { create: { position, platformOperator } } } });
  const teacher = (name: string, email: string, schoolId: string, subjects: string[], status: 'ACTIVE' | 'PENDING' = 'ACTIVE') =>
    prisma.user.create({ data: { ...base(name, email, schoolId), role: 'TEACHER', status, teacher: { create: { subjects } } } });
  const student = (name: string, email: string, schoolId: string, regNo: string, form: number, interests: string[], language: 'EN' | 'SW' = 'EN', linkCode = randomCode(8)) =>
    prisma.user.create({ data: { ...base(name, email, schoolId, language), role: 'STUDENT', student: { create: { schoolId, regNo, form, interests, linkCode } } } });
  const parent = (name: string, email: string, language: 'EN' | 'SW') =>
    prisma.user.create({ data: { ...base(name, email, null, language), role: 'PARENT', parent: { create: {} } } });

  // ───────────── Schools and people ─────────────
  const [office, mlimani, bahari] = await Promise.all([
    prisma.school.create({ data: { name: 'EduAI Tanzania Office', region: 'Dar es Salaam', code: 'EDUAI-HQ', joinCode: randomCode(8) } }),
    prisma.school.create({ data: { name: 'Mlimani Secondary School', region: 'Morogoro', district: 'Morogoro Urban', code: SCHOOL_CODE, joinCode: 'MLIMANI26' } }),
    prisma.school.create({ data: { name: 'Bahari Secondary School', region: 'Tanga', district: 'Tanga City', code: 'BAHARI', joinCode: 'BAHARI26' } }),
  ]);
  await admin('Rehema Lyimo', 'platform', office.id, 'Platform operations', true);

  const head = await admin('Elias Mwakyusa', 'admin', mlimani.id, 'Headteacher');
  const grace = await teacher('Grace Mollel', 'teacher', mlimani.id, ['Mathematics', 'Physics']);
  const joseph = await teacher('Joseph Kileo', 'teacher2', mlimani.id, ['Biology', 'Chemistry']);
  const fatuma = await teacher('Fatuma Said', 'teacher3', mlimani.id, ['Kiswahili', 'History']);
  await teacher('Peter Massawe', 'teacher.pending', mlimani.id, ['Geography'], 'PENDING');

  const asha = await student('Asha Juma', 'student', mlimani.id, 'S1024/0012', 2, ['Physics', 'History'], 'EN', 'ASHA2026');
  const juma = await student('Juma Ally', 'student2', mlimani.id, 'S1024/0027', 2, ['Biology'], 'SW', 'JUMA2026');
  const classmates = await Promise.all(
    ([
      ['Neema Mushi', ['Chemistry']], ['Baraka Mwita', ['Physics']], ['Zawadi Komba', ['Kiswahili']], ['Daudi Nyerere', ['History']], ['Halima Omari', ['Biology']],
      ['Emmanuel Shirima', ['Mathematics']], ['Upendo Mrema', ['Biology', 'Chemistry']], ['Salum Bakari', []], ['Rose Temba', ['Kiswahili']], ['Gift Lema', ['Physics']],
    ] as [string, string[]][]).map(([name, interests], i) => student(name, `student${i + 3}`, mlimani.id, `S1024/${String(31 + i).padStart(4, '0')}`, 2, interests)),
  );
  const mzazi = await parent('Mariam Juma', 'parent', 'SW');
  const baba = await parent('Hassan Ally', 'parent2', 'EN');
  await prisma.parentStudentLink.createMany({
    data: [
      { parentId: mzazi.id, studentId: asha.id, relationship: 'Mother' }, { parentId: mzazi.id, studentId: juma.id, relationship: 'Aunt' },
      { parentId: baba.id, studentId: juma.id, relationship: 'Father' },
    ],
  });

  // The second school has no subscription, so the payment process can be shown from the start.
  await admin('Zuhura Hamisi', 'admin2', bahari.id, 'Headteacher');
  const omari = await teacher('Omari Shekilindi', 'teacher.bahari', bahari.id, ['Mathematics']);
  const lulu = await student('Lulu Kassim', 'student.bahari', bahari.id, 'S2210/0004', 2, ['Mathematics']);

  // ───────────── Subscription of the first school ─────────────
  const term = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'TERM' } });
  const paidAt = daysAgo(35);
  const reference = `EDUAI-${randomCode(10)}`;
  await prisma.subscription.create({
    data: {
      schoolId: mlimani.id, planId: term.id, status: 'ACTIVE', startsAt: paidAt, expiry: addDays(paidAt, term.durationDays), createdAt: paidAt,
      payments: {
        create: [
          { reference: `EDUAI-${randomCode(10)}`, provider: 'AIRTEL_MONEY', phone: '+255700000101', amount: term.priceTzs, planName: term.nameEn, status: 'FAILED', failureReason: 'DECLINED', simulated: true, createdAt: daysAgo(35, 8) },
          { reference, provider: 'MPESA', phone: '+255700000101', amount: term.priceTzs, amountReceived: term.priceTzs, planName: term.nameEn, status: 'VERIFIED', gatewayRef: 'SBXSEED0001', receiptNumber: `EDU-${paidAt.getUTCFullYear()}-${randomCode(8)}`, simulated: true, verifiedAt: paidAt, createdAt: paidAt },
        ],
      },
    },
  });

  // ───────────── Courses, materials and quizzes ─────────────
  const topic = (id: string) => knowledge.find((t) => t.id === id)!;
  const words = (q: BankQuestion, sw: boolean) => (sw ? q.sw : q.en);
  const questions = (id: string, sw = false, extra = 0): Prisma.QuestionCreateWithoutAssignmentInput[] => {
    const t = topic(id);
    const items = [...t.questions, ...Array.from({ length: t.generate ? extra : 0 }, (_, i) => t.generate!(i))];
    return items.map((q, i) => ({ position: i + 1, type: q.type, text: words(q, sw).text, options: words(q, sw).options ?? [], answerKey: q.answerKey, explanation: words(q, sw).explanation, topic: (sw ? t.sw : t.en).name, marks: 1 }));
  };
  const note = (id: string, sw = false) => {
    const lesson = sw ? topic(id).sw : topic(id).en;
    const [steps, example] = sw ? ['Hatua kwa hatua', 'Mfano'] : ['Step by step', 'Example'];
    return `${lesson.summary}\n\n${steps}\n${lesson.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n${example}\n${lesson.example}\n\n${lesson.check}`;
  };
  const course = (schoolId: string, teacherId: string, title: string, ids: string[], description: string, sw = false, form = 2) =>
    prisma.course.create({
      data: {
        schoolId, teacherId, title, subject: title, form, description, topics: ids.map((id) => (sw ? topic(id).sw : topic(id).en).name), createdAt: daysAgo(70),
        materials: { create: ids.map((id, i) => ({ type: 'NOTE' as const, title: (sw ? topic(id).sw : topic(id).en).name, topic: (sw ? topic(id).sw : topic(id).en).name, description: sw ? 'Muhtasari wa mada na mfano' : 'Summary of the topic with an example', body: note(id, sw), createdAt: daysAgo(68 - i * 6) })) },
      },
    });

  const maths = await course(mlimani.id, grace.id, 'Mathematics', ['linear-equations', 'percentages', 'pythagoras', 'quadratic-equations', 'statistics'], 'Algebra, geometry and numbers for Form 2, with examples from the market, the farm and the building site.');
  const physics = await course(mlimani.id, grace.id, 'Physics', ['density', 'forces', 'electricity'], 'How things move, float and light up.');
  const biology = await course(mlimani.id, joseph.id, 'Biology', ['cell-structure', 'photosynthesis', 'malaria'], 'Living things, from one cell to the health of a village.');
  const chemistry = await course(mlimani.id, joseph.id, 'Chemistry', ['atomic-structure', 'acids-bases'], 'Atoms, acids and what happens when they meet.');
  const kiswahili = await course(mlimani.id, fatuma.id, 'Kiswahili', ['methali'], 'Methali, fasihi simulizi na matumizi ya lugha.', true);
  await course(mlimani.id, fatuma.id, 'History', ['maji-maji', 'union-democracy'], 'From Maji Maji to the Union.');
  const bahariMaths = await course(bahari.id, omari.id, 'Mathematics', ['linear-equations', 'percentages'], 'Algebra and numbers for Form 2.');

  const worksheet = await new PdfBuilder('Quadratic equations worksheet', 'Mathematics, Form 2')
    .text('Solve each equation by factorising. Check every answer in the first equation.')
    .table({ headers: ['No.', 'Equation', 'Your answer'], widths: [1, 4, 5], rows: ['x^2 + 5x + 6 = 0', 'x^2 - 7x + 12 = 0', 'x^2 - 2x - 15 = 0', '2x^2 + 7x + 3 = 0', 'x^2 - 49 = 0'].map((e, i) => [i + 1, e, '']) })
    .finish('EduAI Tanzania demonstration material');
  const fileName = `${randomUUID()}.pdf`;
  await mkdir(env.uploadDir, { recursive: true });
  await writeFile(path.join(env.uploadDir, fileName), worksheet);
  await prisma.material.create({
    data: { courseId: maths.id, type: 'DOCUMENT', title: 'Worksheet: factorising', topic: 'Quadratic equations', description: 'Five equations to print or copy', fileUrl: fileName, fileName: 'quadratic-worksheet.pdf', mimeType: 'application/pdf', sizeBytes: worksheet.length, createdAt: daysAgo(12) },
  });
  await prisma.material.create({
    data: { courseId: biology.id, type: 'LINK', title: 'Malaria facts from the World Health Organization', topic: topic('malaria').en.name, description: 'Opens the WHO website', fileUrl: 'https://www.who.int/news-room/fact-sheets/detail/malaria', createdAt: daysAgo(20) },
  });

  const quiz = (courseId: string, id: string, published: number, due: number, sw = false, extra = 0) => {
    const name = (sw ? topic(id).sw : topic(id).en).name;
    return prisma.assignment.create({
      data: {
        courseId, type: 'QUIZ', title: sw ? `Jaribio: ${name}` : `Quiz: ${name}`, topic: name, maxAttempts: 2, approvedAt: daysAgo(published), published: true, publishedAt: daysAgo(published), createdAt: daysAgo(published),
        dueDate: due > 0 ? daysAgo(due, 20) : addDays(now, -due), questions: { create: questions(id, sw, extra) },
      },
      include: { questions: true },
    });
  };
  const everyone = [asha, juma, ...classmates];
  await prisma.enrollment.createMany({
    data: [
      ...[maths, biology, physics].flatMap((c) => everyone.map((s) => ({ studentId: s.id, courseId: c.id, createdAt: daysAgo(65) }))),
      ...everyone.slice(0, 8).map((s) => ({ studentId: s.id, courseId: kiswahili.id, createdAt: daysAgo(65) })),
      ...everyone.slice(4).map((s) => ({ studentId: s.id, courseId: chemistry.id, createdAt: daysAgo(65) })),
      { studentId: lulu.id, courseId: bahariMaths.id, createdAt: daysAgo(40) },
    ],
  });

  // Chance of a right answer. Asha improves and finds quadratics hard, Juma falls behind and skips work.
  const past: { quiz: Awaited<ReturnType<typeof quiz>>; day: number; asha: number; juma: number | null; group: Prisma.UserGetPayload<object>[] }[] = [
    { quiz: await quiz(maths.id, 'linear-equations', 52, 45, false, 4), day: 47, asha: 0.7, juma: 0.75, group: classmates },
    { quiz: await quiz(biology.id, 'cell-structure', 48, 41), day: 43, asha: 0.8, juma: 0.75, group: classmates },
    { quiz: await quiz(maths.id, 'percentages', 38, 31, false, 4), day: 33, asha: 0.8, juma: 0.45, group: classmates },
    { quiz: await quiz(physics.id, 'density', 34, 27, false, 4), day: 29, asha: 0.9, juma: 0.4, group: classmates },
    { quiz: await quiz(biology.id, 'photosynthesis', 28, 21), day: 22, asha: 0.6, juma: 0.4, group: classmates },
    { quiz: await quiz(kiswahili.id, 'methali', 24, 15, true), day: 17, asha: 1, juma: 0.75, group: classmates.slice(0, 6) },
    { quiz: await quiz(chemistry.id, 'atomic-structure', 24, 14), day: 16, asha: 0, juma: null, group: classmates.slice(2) },
    { quiz: await quiz(maths.id, 'pythagoras', 20, 11), day: 12, asha: 0.8, juma: 0.2, group: classmates },
    { quiz: await quiz(physics.id, 'forces', 15, 6), day: 8, asha: 0.75, juma: null, group: classmates },
    { quiz: await quiz(maths.id, 'quadratic-equations', 9, 2), day: 3, asha: 0.4, juma: 0.2, group: classmates },
  ];
  const skill = new Map(classmates.map((s, i) => [s.id, [0.85, 0.42, 0.65, 0.72, 0.9, 0.95, 0.68, 0.5, 0.78, 0.58][i]!]));

  const takeQuiz = async (studentId: string, work: (typeof past)[number]['quiz'], chance: number, at: Date) => {
    // Exactly the intended share is right, but which questions go wrong differs.
    const order = work.questions.map((q) => ({ q, r: random() })).sort((a, b) => a.r - b.r);
    const right = new Set(order.slice(0, Math.round(chance * order.length)).map(({ q }) => q.id));
    const wrongAnswer = (q: (typeof work.questions)[number]) =>
      q.type === 'MULTIPLE_CHOICE' ? String((Number(q.answerKey) + 1) % q.options.length) : q.type === 'TRUE_FALSE' ? String(q.answerKey !== 'true') : String(Number(q.answerKey) + 2);
    await prisma.quizAttempt.create({
      data: {
        studentId, assignmentId: work.id, attemptNumber: 1, status: 'GRADED', marksTotal: work.questions.length, marksAwarded: right.size, score: Math.round((right.size / work.questions.length) * 1000) / 10, submittedAt: at, gradedAt: at,
        answers: { create: work.questions.map((q) => ({ questionId: q.id, correct: right.has(q.id), marksAwarded: right.has(q.id) ? 1 : 0, response: right.has(q.id) ? q.answerKey : wrongAnswer(q) })) },
      },
    });
  };
  for (const { quiz: work, day, asha: a, juma: j, group } of past) {
    if (a) await takeQuiz(asha.id, work, a, daysAgo(day, 15));
    if (j !== null) await takeQuiz(juma.id, work, j, daysAgo(day - 1, 19));
    for (const s of group) if (random() > 0.07) await takeQuiz(s.id, work, Math.min(1, Math.max(0.1, skill.get(s.id)! + (random() - 0.5) * 0.25)), daysAgo(day, 12 + Math.floor(random() * 8)));
  }

  // Work that is still open: the quiz used in the first demonstration, and a written assignment.
  const open = await quiz(maths.id, 'statistics', 1, -6);
  await quiz(physics.id, 'electricity', 1, -4);
  await quiz(bahariMaths.id, 'linear-equations', 2, -9);
  const written = await prisma.assignment.create({
    data: {
      courseId: maths.id, type: 'ASSIGNMENT', title: 'Measure your classroom', topic: topic('pythagoras').en.name, instructions: 'Work alone or in pairs. Use a tape measure or count your steps.', approvedAt: daysAgo(4), published: true, publishedAt: daysAgo(4), dueDate: addDays(now, 8),
      questions: { create: [
        { position: 1, type: 'WRITTEN', text: 'Measure the length and width of your classroom. Use Pythagoras to work out the diagonal and show every step.', topic: topic('pythagoras').en.name, marks: 6, explanation: 'Square both sides, add, then take the square root.' },
        { position: 2, type: 'WRITTEN', text: 'Measure the diagonal too. How far is it from your calculation, and why might they differ?', topic: topic('pythagoras').en.name, marks: 4, explanation: 'Measuring is never exact, and the corners may not be perfect right angles.' },
      ] },
    },
    include: { questions: true },
  });
  for (const [s, texts] of [
    [classmates[0]!, ['The room is 8 m by 6 m. 64 + 36 = 100, so the diagonal is 10 m.', 'I measured 9.9 m. The tape was not completely straight.']],
    [classmates[3]!, ['Length 9 m, width 7 m. 81 + 49 = 130. The square root is about 11.4 m.', 'I measured 11.5 m. One corner has a broken wall.']],
  ] as const) {
    await prisma.quizAttempt.create({
      data: { studentId: s.id, assignmentId: written.id, attemptNumber: 1, status: 'SUBMITTED', marksTotal: 10, submittedAt: daysAgo(1, 16), answers: { create: written.questions.sort((x, y) => x.position - y.position).map((q, i) => ({ questionId: q.id, response: texts[i]! })) } },
    });
  }

  // An AI draft that waits for the teacher's approval, and one approved lesson plan.
  const demo = new DemoProvider();
  await prisma.assignment.create({ data: { courseId: physics.id, type: 'QUIZ', title: 'Forces: revision', topic: topic('forces').en.name, source: 'AI', aiProvider: demo.name, questions: { create: questions('forces') } } });
  const content = await demo.lessonPlan({ topic: 'Statistics', subject: 'Mathematics', form: 2, minutes: 80, language: 'EN' });
  await prisma.lessonPlan.create({ data: { courseId: maths.id, teacherId: grace.id, topic: topic('statistics').en.name, language: 'EN', content: content as unknown as Prisma.InputJsonValue, source: 'AI', aiProvider: demo.name, approved: true, approvedAt: daysAgo(2) } });

  // ───────────── Reading progress and sign-ins, for progress bars and usage figures ─────────────
  const materials = await prisma.material.findMany({ where: { course: { schoolId: mlimani.id } }, include: { course: { include: { enrollments: true } } } });
  for (const m of materials) {
    for (const { studentId } of m.course.enrollments) {
      const chance = studentId === asha.id ? 0.7 : studentId === juma.id ? 0.2 : (skill.get(studentId) ?? 0.5);
      if (random() > chance || m.topic === topic('statistics').en.name || (studentId === asha.id && m.topic === topic('quadratic-equations').en.name)) continue;
      const openedAt = daysAgo(Math.floor(random() * 30), 6 + Math.floor(random() * 12));
      await prisma.materialProgress.create({ data: { studentId, materialId: m.id, openedAt, completedAt: random() > 0.15 ? openedAt : null } });
    }
  }
  const people = [head, grace, joseph, fatuma, ...everyone];
  await prisma.auditLog.createMany({
    data: Array.from({ length: 14 }, (_, day) => people.filter(() => random() < (isWeekend(day) ? 0.2 : 0.6)).map((p) => ({ schoolId: mlimani.id, actorId: p.id, action: 'SIGNED_IN', entityType: 'User', entityId: p.id, createdAt: daysAgo(day, 5 + Math.floor(random() * 12)) }))).flat(),
  });

  // ───────────── AI analysis, reviewed by the teachers through the real services ─────────────
  const enrollments = await prisma.enrollment.findMany({ where: { course: { schoolId: mlimani.id } } });
  for (const { studentId, courseId } of enrollments) await updatePerformanceRecord(studentId, courseId);
  const actor = ({ id, role, fullName, language, schoolId }: Omit<AuthUser, 'platformOperator'>): AuthUser => ({ id, role, fullName, language, schoolId, platformOperator: false });
  const pending = async (studentId: string, courseId: string) => {
    await analysePerformance(studentId, courseId);
    return prisma.recommendation.findFirst({ where: { studentId, courseId, status: 'PENDING_REVIEW' }, include: { activities: true } });
  };

  const biologyPlan = await pending(asha.id, biology.id);
  if (biologyPlan) {
    await reviewRecommendation(actor(joseph), biologyPlan.id, { decision: 'APPROVED' });
    if (biologyPlan.activities.length > 1) await completeActivity(actor(asha), biologyPlan.id, biologyPlan.activities[0]!.id);
  }
  const jumaPlan = await pending(juma.id, maths.id);
  if (jumaPlan) await reviewRecommendation(actor(grace), jumaPlan.id, { decision: 'APPROVED' });
  const rejected = await pending(classmates[7]!.id, maths.id);
  if (rejected) await reviewRecommendation(actor(grace), rejected.id, { decision: 'REJECTED', reason: 'Salum was away for a week. We will repeat the quiz before planning extra work.' });
  for (const s of [classmates[1]!, classmates[9]!]) await pending(s.id, maths.id);
  await pending(juma.id, physics.id);

  for (const s of everyone) await detectRisk(s.id);
  const jumaAlert = await prisma.alert.findFirst({ where: { studentId: juma.id, courseId: maths.id, status: 'PENDING' }, orderBy: { type: 'asc' } });
  if (jumaAlert) await reviewAlert(actor(grace), jumaAlert.id, { decision: 'APPROVED' });

  // ───────────── Communication and reports ─────────────
  const { thread } = await startThread(actor(mzazi), { parentId: mzazi.id, teacherId: grace.id, studentId: asha.id }, 'Habari Mwalimu. Asha anasema milinganyo ya kwadratiki ni migumu. Ninawezaje kumsaidia nyumbani?');
  await reply(actor(grace), thread.id, 'Habari Mama Asha. Muombe akueleze hatua moja kila jioni kwa sauti. Akiweza kuieleza, ameielewa. Nimeweka karatasi ya mazoezi kwenye kozi.');
  await sendFeedback(actor(grace), { studentId: asha.id, courseId: maths.id, body: 'Asha explains her steps clearly. Next she should practise finding the two numbers for factorising before she starts to write.' });
  await sendFeedback(actor(joseph), { studentId: asha.id, courseId: biology.id, body: 'Good drawings of plant cells. Remember to label the stomata.' });
  await sendFeedback(actor(grace), { studentId: juma.id, courseId: maths.id, body: 'Juma started the term well. I would like to see him on Wednesday after class to repeat percentages.' });
  await publishTermReports({ ...actor(head), schoolId: mlimani.id }, `Term 1, ${now.getUTCFullYear()}`);
  await chatTutor.ask(asha.id, { question: 'What is photosynthesis?', language: 'EN' });

  // Everything above was created in one minute. Older notifications count as read.
  await prisma.notification.updateMany({ where: { userId: { in: [asha.id, mzazi.id] }, type: { in: ['REPORT_PUBLISHED', 'TEACHER_FEEDBACK'] } }, data: { readAt: now, createdAt: daysAgo(1) } });
  await prisma.academicReport.updateMany({ where: { student: { schoolId: mlimani.id } }, data: { publishedAt: daysAgo(1) } });

  console.log(`Seeded two schools. Every account uses the password ${PASSWORD}`);
  console.log('  student@eduai.example   teacher@eduai.example   parent@eduai.example   admin@eduai.example');
  console.log('  admin2@eduai.example (school without a subscription)   platform@eduai.example (EduAI staff)');
  console.log(`  Quiz for the first demonstration: "${open.title}"`);
}

const isWeekend = (day: number) => [0, 6].includes(daysAgo(day).getUTCDay());

try {
  await main();
} catch (error) {
  console.error('Seeding stopped half way. Run "npm run db:reset", which empties the database, and seed again.');
  throw error;
} finally {
  await prisma.$disconnect();
}
