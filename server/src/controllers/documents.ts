import type { Response } from 'express';
import type { Language } from '../generated/prisma/client.js';
import type { SchoolReport, StudentReport } from '../services/monitoring/report.service.js';
import type { receipt } from '../services/subscription/subscription.service.js';
import { PdfBuilder } from '../utils/pdf.js';

const day = (date: Date | string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' });
const percent = (value: number | null) => (value === null ? '-' : `${value}%`);
const tzs = (amount: number) => `TZS ${amount.toLocaleString('en-US')}`;

export function sendPdf(res: Response, name: string, file: Buffer): void {
  const safeName = name.replace(/[^\w.-]+/g, '-').toLowerCase();
  res.type('application/pdf').set('Content-Disposition', `attachment; filename="${safeName}.pdf"`).send(file);
}

const words = {
  EN: {
    title: 'Academic report', form: 'Form', average: 'Overall average', progress: 'Course progress', done: 'Work submitted', missed: 'Missed work', courses: 'Courses', course: 'Course', teacher: 'Teacher',
    results: 'Results', work: 'Work', date: 'Date', score: 'Score', feedback: 'Teacher feedback', topics: 'Topics', topic: 'Topic', mastery: 'Marks earned', none: 'Nothing recorded yet.', of: 'of', made: 'Generated on',
    school: 'School performance report', students: 'Students', teachers: 'Teachers', parents: 'Linked parents', active: 'Active courses', risk: 'Students at high risk', enrolled: 'Enrolled',
    receipt: 'Payment receipt', number: 'Receipt number', plan: 'Plan', amount: 'Amount', paid: 'Verified on', from: 'Paid from', reference: 'Reference', until: 'Active until', simulated: 'SIMULATED PAYMENT. No real money was transferred. This receipt comes from the sandbox gateway.',
  },
  SW: {
    title: 'Ripoti ya masomo', form: 'Kidato', average: 'Wastani wa jumla', progress: 'Maendeleo ya kozi', done: 'Kazi zilizowasilishwa', missed: 'Kazi zilizokosekana', courses: 'Kozi', course: 'Kozi', teacher: 'Mwalimu',
    results: 'Matokeo', work: 'Kazi', date: 'Tarehe', score: 'Alama', feedback: 'Maoni ya mwalimu', topics: 'Mada', topic: 'Mada', mastery: 'Alama zilizopatikana', none: 'Hakuna kilichorekodiwa bado.', of: 'kati ya', made: 'Imetolewa',
    school: 'Ripoti ya utendaji wa shule', students: 'Wanafunzi', teachers: 'Walimu', parents: 'Wazazi waliounganishwa', active: 'Kozi zinazoendelea', risk: 'Wanafunzi walio hatarini', enrolled: 'Waliojiunga',
    receipt: 'Risiti ya malipo', number: 'Namba ya risiti', plan: 'Mpango', amount: 'Kiasi', paid: 'Yalithibitishwa', from: 'Yamelipwa kutoka', reference: 'Kumbukumbu', until: 'Hai hadi', simulated: 'MALIPO YA MAJARIBIO. Hakuna pesa halisi iliyohamishwa. Risiti hii inatoka kwenye mfumo wa majaribio.',
  },
};

export function studentReportPdf(report: StudentReport, language: Language, term?: string): Promise<Buffer> {
  const w = words[language];
  const { student, overall, courses, feedback } = report;
  const pdf = new PdfBuilder(`${w.title}: ${student.fullName}`, [term, student.school, `${w.form} ${student.form}`, student.regNo].filter(Boolean).join(', '));
  pdf.facts([
    [w.average, percent(overall.average)], [w.progress, percent(overall.progress)],
    [w.done, `${overall.assignmentsDone} ${w.of} ${overall.assignmentsTotal}`], [w.missed, String(overall.missed)],
  ]);
  pdf.heading(w.courses).table({ headers: [w.course, w.teacher, w.average, w.progress], widths: [4, 3, 1.5, 1.5], rows: courses.map((c) => [c.title, c.teacher.fullName, percent(c.average), percent(c.progress)]) });
  const results = courses.flatMap((c) => c.results.map((r) => ({ ...r, course: c.title }))).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  pdf.heading(w.results);
  if (results.length) pdf.table({ headers: [w.work, w.course, w.date, w.score], widths: [4, 3, 1.8, 1.2], rows: results.map((r) => [r.title, r.course, day(r.at), percent(r.score)]) });
  else pdf.text(w.none);
  const topics = courses.flatMap((c) => c.topics.map((t) => [t.topic, c.title, percent(t.mastery)]));
  if (topics.length) pdf.heading(w.topics).table({ headers: [w.topic, w.course, w.mastery], widths: [4, 4, 2], rows: topics });
  pdf.heading(w.feedback);
  if (feedback.length) feedback.forEach((f) => pdf.text(`${f.teacher}, ${f.course}, ${day(f.createdAt)}: ${f.body}`));
  else pdf.text(w.none);
  return pdf.finish(`${w.made} ${day(report.generatedAt)}`);
}

export function schoolReportPdf(report: SchoolReport, language: Language): Promise<Buffer> {
  const w = words[language];
  const pdf = new PdfBuilder(`${w.school}: ${report.school.name}`, report.school.region);
  const { totals } = report;
  pdf.facts([
    [w.students, String(totals.students)], [w.teachers, String(totals.teachers)], [w.parents, String(totals.parents)], [w.active, String(totals.activeCourses)],
    [w.average, percent(totals.average)], [w.risk, String(totals.atRisk)],
  ]);
  pdf.heading(w.courses).table({
    headers: [w.course, w.form, w.teacher, w.enrolled, w.average, w.risk], widths: [3.4, 1, 2.8, 1.3, 1.3, 1.6],
    rows: report.courses.map((c) => [c.title, c.form, c.teacher, c.students, percent(c.average), c.atRisk]),
  });
  return pdf.finish(`${w.made} ${day(report.generatedAt)}`);
}

export function receiptPdf(payment: Awaited<ReturnType<typeof receipt>>, language: Language): Promise<Buffer> {
  const w = words[language];
  const pdf = new PdfBuilder(w.receipt, payment.subscription.school.name);
  if (payment.simulated) pdf.notice(w.simulated);
  const { plan, startsAt, expiry } = payment.subscription;
  // After a renewal the subscription holds the new period, so the date is printed only on the receipt it belongs to.
  const isCurrent = startsAt && payment.verifiedAt && Math.abs(startsAt.getTime() - payment.verifiedAt.getTime()) < 1000;
  pdf.facts([
    [w.number, payment.receiptNumber!], [w.plan, language === 'SW' && plan.nameEn === payment.planName ? plan.nameSw : payment.planName], [w.amount, tzs(payment.amount)], [w.paid, day(payment.verifiedAt!)],
    [w.from, `${{ MPESA: 'M-Pesa', AIRTEL_MONEY: 'Airtel Money', TIGO_PESA: 'Tigo Pesa' }[payment.provider]} ${payment.phone}`], [w.reference, payment.reference],
    ...(isCurrent && expiry ? [[w.until, day(expiry)] as [string, string]] : []),
  ]);
  return pdf.finish(`${w.made} ${day(new Date())}`);
}
