import { Check, Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ScoreLine } from '@/components/charts';
import { ConfirmDialog } from '@/components/Dialog';
import { QuestionInput, useReadableAnswer, Verdict } from '@/components/Questions';
import { TermReports } from '@/components/ReportView';
import { Badge, Button, ButtonLink, EmptyState, Loaded, PageHeader, Panel, PremiumNotice, Rows, Section, Trend } from '@/components/ui';
import { useToast } from '@/contexts/ToastContext';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi, useDownload, useSubscription } from '@/hooks/useApi';
import { drafts } from '@/services/drafts';
import { inline, useI18n, type TextKey } from '@/i18n';
import type { Activity, Assignment, Attempt, CourseHistory, Question, Recommendation } from '@/services/types';

// ───────────── Taking a quiz or assignment ─────────────
export function TakeAssignment({ assignment }: { assignment: Assignment }) {
  const { t, time, n } = useI18n();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const submit = useAction<{ attempt: { id: string }; recommendation: { status: string } }>({
    onSuccess: ({ attempt, recommendation }) => { drafts.remove(draft); void navigate(`/app/attempts/${attempt.id}`, { replace: true, state: { recommendation: recommendation.status } }); },
  });
  const attempts = assignment.attempts ?? [];
  const left = assignment.maxAttempts - attempts.length;
  const draft = `${useUser().id}.${assignment.id}.${attempts.length}`;
  const [answers, setAnswers] = useState(() => drafts.read(draft));
  const answer = (id: string, value: string) => setAnswers((all) => { const next = { ...all, [id]: value }; drafts.write(draft, next); return next; });
  const closed = !!assignment.dueDate && new Date(assignment.dueDate) < new Date();
  const answered = assignment.questions.filter((q) => answers[q.id]?.trim()).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={assignment.title}>
        <Link to={`/app/courses/${assignment.courseId}`} className="text-brand-dark hover:underline">{assignment.course.title}</Link>
        {assignment.dueDate && <span>, {inline(t(closed ? 'work.wasDue' : 'work.due', { date: time(assignment.dueDate) }))}</span>}
        {!closed && left > 0 && <span>, {n('count.attemptsLeft', left).toLowerCase()}</span>}
      </PageHeader>
      {assignment.instructions && <p className="mb-6 whitespace-pre-line">{assignment.instructions}</p>}
      {attempts.length > 0 && (
        <Section title={t('quiz.previous')} className="mb-8">
          <Rows>{attempts.map((a) => <li key={a.id}><AttemptRow id={a.id} title={t('quiz.attempt', { number: a.attemptNumber })} at={a.submittedAt} status={a.status} score={a.score} /></li>)}</Rows>
        </Section>
      )}
      {closed || left <= 0 ? <Panel><p className="text-muted">{t(closed ? 'quiz.closed' : 'quiz.noAttempts')}</p></Panel> : (
        <form onSubmit={(e) => { e.preventDefault(); setConfirming(true); }}>
          <ol className="space-y-5">
            {assignment.questions.map((q, i) => <li key={q.id} className="panel p-5 sm:p-6"><QuestionInput question={q} number={i + 1} value={answers[q.id] ?? ''} onChange={(v) => answer(q.id, v)} /></li>)}
          </ol>
          <div className="sticky bottom-0 -mx-4 mt-6 flex items-center justify-between gap-4 border-t border-line bg-paper px-4 py-4 sm:mx-0 sm:px-0">
            <span className="text-[15px] text-muted" aria-live="polite">{t('quiz.answered', { done: answered, total: assignment.questions.length })}</span>
            <Button type="submit">{t('quiz.submit')}</Button>
          </div>
          <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} danger={false} busy={submit.isPending} title={t('quiz.submitTitle')} confirm={t('quiz.submit')}
            body={t(answered === assignment.questions.length ? 'quiz.submitAll' : 'quiz.submitMissing')}
            onConfirm={() => submit.mutate({ path: `/assignments/${assignment.id}/attempts`, body: { answers: Object.entries(answers).map(([questionId, response]) => ({ questionId, response })) } }, { onError: () => setConfirming(false) })} />
        </form>
      )}
    </div>
  );
}

function AttemptRow({ id, title, at, status, score }: { id: string; title: string; at: string; status: 'SUBMITTED' | 'GRADED'; score: number | null }) {
  const { t, time, percent } = useI18n();
  return (
    <Link to={`/app/attempts/${id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-brand-wash/50">
      <span className="min-w-0"><span className="block truncate font-medium text-navy">{title}</span><span className="text-sm text-muted">{time(at)}</span></span>
      {status === 'SUBMITTED' ? <Badge tone="amber">{t('work.marking')}</Badge> : <span className="numeral text-lg font-semibold text-navy">{percent(score)}</span>}
    </Link>
  );
}

export function AttemptResult({ attempt, recommendation }: { attempt: Attempt; recommendation?: string }) {
  const { t, has } = useI18n();
  const readable = useReadableAnswer();
  const graded = attempt.status === 'GRADED';
  const score = attempt.score ?? 0;
  const recKey = `result.rec.${recommendation}`;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={attempt.assignment.title}><Link to={`/app/courses/${attempt.assignment.courseId}`} className="text-brand-dark hover:underline">{attempt.assignment.course.title}</Link></PageHeader>
      <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl ocean px-7 py-7 text-white shadow-lift">
        {graded && <span className="numeral text-6xl leading-none font-extrabold text-accent-soft">{Math.round(score)}%</span>}
        <div className="min-w-0 flex-1">
          <h2 className="display text-3xl text-white">{t(!graded ? 'result.waiting' : score >= 85 ? 'result.great' : score >= 60 ? 'result.good' : 'result.keepGoing')}</h2>
          <p className="mt-1 text-white/80">{graded ? t('result.score', { awarded: attempt.marksAwarded, total: attempt.marksTotal }) : t('result.waitingBody')}</p>
        </div>
      </div>
      {has(recKey) && <p className="mb-6 rounded-lg bg-brand-wash px-5 py-4 text-brand-dark">{t(recKey)}</p>}
      {attempt.teacherNote && <Panel className="mb-6"><h2 className="mb-1 text-lg">{t('result.teacherNote')}</h2><p className="whitespace-pre-line">{attempt.teacherNote}</p></Panel>}
      {attempt.answersHidden && (
        <Panel className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-60 flex-1">{t('result.hidden')}</p>
          <ButtonLink to={`/app/assignments/${attempt.assignment.id}`} variant="outline">{t('work.again')}</ButtonLink>
        </Panel>
      )}
      <ol className="space-y-4">
        {attempt.answers.map(({ id, response, correct, marksAwarded, question }) => (
          <li key={id} className="panel p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted">{t('quiz.questionNumber', { number: question.position })}</span>
              {marksAwarded === null ? <Badge tone="amber">{t('work.marking')}</Badge>
                : question.type === 'WRITTEN' ? <span className="font-semibold">{t('result.partly', { marks: marksAwarded, total: question.marks })}</span> : <Verdict correct={!!correct} />}
            </div>
            <p className="font-medium whitespace-pre-line text-navy">{question.text}</p>
            <dl className="mt-3 space-y-1.5 text-[15px]">
              <div><dt className="inline text-muted">{t('quiz.yourAnswer')}: </dt><dd className="inline whitespace-pre-line">{readable(question, response)}</dd></div>
              {correct === false && question.answerKey && <div><dt className="inline text-muted">{t('result.rightAnswer')}: </dt><dd className="inline font-semibold">{readable(question, question.answerKey)}</dd></div>}
            </dl>
            {graded && question.explanation && <p className="mt-3 border-l-3 border-accent pl-3 text-[15px]">{question.explanation}</p>}
          </li>
        ))}
      </ol>
      <ButtonLink to={`/app/courses/${attempt.assignment.courseId}`} variant="outline" className="mt-6">{t('result.backToCourse')}</ButtonLink>
    </div>
  );
}

// ───────────── Progress and practice ─────────────
export function ProgressPage() {
  const { t, percent } = useI18n();
  const [courseId, setCourseId] = useState('');
  const query = useApi<{ average: number | null; courses: CourseHistory[]; attempts: { id: string; attemptNumber: number; status: 'SUBMITTED' | 'GRADED'; score: number | null; submittedAt: string; assignment: { title: string } }[] }>('/learning/performance');
  return (
    <>
      <PageHeader title={t('progress.title')}>{t('progress.intro')}</PageHeader>
      <Loaded query={query}>
        {({ courses, attempts }) => {
          const shown = courses.filter((c) => !courseId || c.courseId === courseId);
          const points = shown.flatMap((c) => c.results.map((r) => ({ ...r, course: c.title }))).sort((a, b) => a.at.localeCompare(b.at));
          if (!attempts.length) return <EmptyState title={t('student.noResults')} body={t('student.noResultsBody')} saying="Haba na haba hujaza kibaba" action={<ButtonLink to="/app/courses">{t('nav.courses')}</ButtonLink>} />;
          return (
            <div className="space-y-9">
              <Section title={t('report.results')} action={
                <select aria-label={t('common.course')} className="field !w-auto !py-1.5" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">{t('progress.allCourses')}</option>{courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.title}</option>)}
                </select>}>
                <Panel>{points.length ? <ScoreLine points={points} label={t('report.results')} /> : <p className="text-muted">{t('report.noResults')}</p>}</Panel>
              </Section>
              {shown.map((c) => (
                <Section key={c.courseId} title={c.title} action={<span className="flex items-center gap-4"><Trend value={c.trend} /><span className="numeral text-xl font-semibold text-navy">{percent(c.average)}</span></span>}>
                  {c.topics.some((topic) => topic.mastery !== null) ? <PractiseTopics courseId={c.courseId} topics={c.topics} /> : <Panel><p className="text-muted">{t('progress.noTopics')}</p></Panel>}
                </Section>
              ))}
              <Section title={t('progress.history')}>
                <Rows>{attempts.map((a) => <li key={a.id}><AttemptRow id={a.id} title={a.assignment.title} at={a.submittedAt} status={a.status} score={a.score} /></li>)}</Rows>
              </Section>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

const practicePath = (courseId: string, topic: string) => `/app/practice?${new URLSearchParams({ courseId, topic })}`;

export function PractiseTopics({ courseId, topics }: { courseId: string; topics: { topic: string; mastery: number | null }[] }) {
  const { t, percent } = useI18n();
  return (
    <Rows>
      {topics.map(({ topic, mastery }) => (
        <li key={topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_10rem_9rem]">
          <span className="font-medium text-navy">{topic}</span>
          <span className="flex items-center gap-3 max-sm:col-start-1">
            {mastery !== null && <span className="h-2 flex-1 rounded-full bg-sand max-sm:min-w-24"><span className={`block h-full rounded-full ${mastery < 50 ? 'bg-brick' : 'bg-chart'}`} style={{ width: `${Math.max(mastery, 2)}%` }} /></span>}
            <span className={`text-sm tabular-nums ${mastery === null ? 'text-muted' : 'font-semibold'}`}>{percent(mastery)}</span>
          </span>
          <span className="text-right max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
            {mastery !== null && <ButtonLink small variant={mastery < 60 ? 'outline' : 'quiet'} to={practicePath(courseId, topic)} aria-label={t('progress.practise', { topic })}>{t('progress.practiseShort')}</ButtonLink>}
          </span>
        </li>
      ))}
    </Rows>
  );
}

export function PracticePage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const topic = params.get('topic') ?? '';
  const [round, setRound] = useState(0);
  const query = useApi<{ questions: Question[] }>(`/learning/practice?${params}`, { staleTime: Infinity, refetchOnWindowFocus: false });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('practice.title', { topic })}>{t('practice.intro')}</PageHeader>
      <Loaded query={query}>
        {({ questions }) => questions.length
          ? <PracticeRound key={round} questions={questions} again={() => { setRound((r) => r + 1); window.scrollTo(0, 0); }} />
          : <EmptyState title={t('practice.none')} body={t('practice.noneBody')} action={<ButtonLink to={`/app/courses/${params.get('courseId')}`}>{t('result.backToCourse')}</ButtonLink>} />}
      </Loaded>
    </div>
  );
}
function PracticeRound({ questions, again }: { questions: Question[]; again: () => void }) {
  const { t } = useI18n();
  const readable = useReadableAnswer();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const check = useAction<{ results: { questionId: string; correct: boolean; answerKey: string; explanation: string }[] }>();
  const results = check.data?.results;
  return (
    <form onSubmit={(e) => { e.preventDefault(); check.mutate({ path: '/learning/practice/check', body: { answers: questions.map((q) => ({ questionId: q.id, response: answers[q.id] ?? '' })) } }); }}>
      <ol className="space-y-5">
        {questions.map((q, i) => {
          const result = results?.find((r) => r.questionId === q.id);
          return (
            <li key={q.id} className="panel p-5">
              <QuestionInput question={q} number={i + 1} value={answers[q.id] ?? ''} disabled={!!results} onChange={(v) => setAnswers((all) => ({ ...all, [q.id]: v }))} />
              {result && (
                <div className="mt-4 border-t border-line pt-3">
                  <Verdict correct={result.correct} />
                  {!result.correct && <p className="mt-1">{t('result.rightAnswer')}: <strong>{readable(q, result.answerKey)}</strong></p>}
                  {result.explanation && <p className="mt-1 text-[15px] text-muted">{result.explanation}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-6 flex items-center justify-between gap-4">
        <span aria-live="polite" className="text-lg font-semibold text-navy">{results && t('practice.result', { right: results.filter((r) => r.correct).length, total: results.length })}</span>
        {results ? <Button onClick={again}>{t('practice.again')}</Button> : <Button type="submit" busy={check.isPending}>{t('practice.check')}</Button>}
      </div>
    </form>
  );
}

// ───────────── AI study plans ─────────────
const linkFor = (plan: Recommendation, a: Activity) =>
  a.material ? `/app/materials/${a.material.id}` : a.assignment ? `/app/assignments/${a.assignment.id}` : a.kind === 'PRACTICE_QUESTIONS' ? practicePath(plan.courseId, a.topic) : a.kind === 'EXPLORE_INTEREST' ? `/app/courses?search=${encodeURIComponent(a.topic)}` : `/app/courses/${plan.courseId}`;

export function RecommendationsPage() {
  const { t, date } = useI18n();
  const toast = useToast();
  const query = useApi<{ recommendations: Recommendation[] }>('/learning/recommendations');
  const subscription = useSubscription();
  const complete = useAction<{ recommendation: Recommendation }>({ onSuccess: ({ recommendation }) => toast.success(t(recommendation.status === 'COMPLETED' ? 'plans.finished' : 'plans.stepDone')) });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('plans.title')}>{t('plans.intro')}</PageHeader>
      {subscription.data?.premium === false && <div className="mb-6"><PremiumNotice /></div>}
      <Loaded query={query}>
        {({ recommendations }) => recommendations.length === 0
          ? <EmptyState title={t('plans.none')} body={t('plans.noneBody')} saying="Haba na haba hujaza kibaba" action={<ButtonLink to="/app/courses">{t('nav.courses')}</ButtonLink>} />
          : (
            <div className="space-y-6">
              {recommendations.map((plan) => {
                const open = plan.status === 'PUBLISHED';
                return (
                  <article key={plan.id} className="panel overflow-hidden">
                    <div className="p-5 sm:p-6">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl">{plan.course.title}</h2>
                        <Badge tone={open ? 'blue' : 'plain'}>{t(`plans.status.${plan.status}` as TextKey)}</Badge>
                      </div>
                      <p className="whitespace-pre-line">{plan.content}</p>
                      <p className="mt-3 text-sm text-muted">{plan.approvedBy && `${t('plans.approvedBy', { name: plan.approvedBy })}. `}{open && plan.expiresAt && `${t('plans.until', { date: date(plan.expiresAt) })}.`}</p>
                    </div>
                    <ol className="divide-y divide-line border-t border-line">
                      {plan.activities.map((a) => (
                        <li key={a.id} className="flex items-center gap-3.5 px-5 py-3 sm:px-6">
                          <button type="button" disabled={!open || !!a.completedAt || complete.isPending} aria-label={`${t(a.completedAt ? 'plans.stepDone' : 'plans.done')}: ${t(`activity.${a.kind}`, { topic: a.topic })}`}
                            onClick={() => complete.mutate({ path: `/learning/recommendations/${plan.id}/activities/${a.id}/complete` })}
                            className={`grid size-7 shrink-0 place-items-center rounded-md border-2 transition-colors ${a.completedAt ? 'border-brand bg-brand text-white' : 'border-[#7d8ca8] text-transparent enabled:hover:border-brand enabled:hover:text-brand'}`}>
                            <Check className="size-4.5" strokeWidth={3} aria-hidden />
                          </button>
                          <Link to={linkFor(plan, a)} className={`flex-1 py-1 hover:underline ${a.completedAt ? 'text-muted' : 'font-medium text-navy'}`}>
                            {t(`activity.${a.kind}`, { topic: a.topic })}
                            {a.material && a.material.title !== a.topic && <span className="block text-sm font-normal text-muted">{a.material.title}</span>}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </article>
                );
              })}
            </div>
          )}
      </Loaded>
    </div>
  );
}

export function StudentReportsPage() {
  const { t, language } = useI18n();
  const user = useUser();
  const download = useDownload();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('myReports.title')}>{t('myReports.intro')}</PageHeader>
      <div className="panel mb-9 flex flex-wrap items-center gap-4 p-5">
        <FileText className="size-8 text-brand" aria-hidden />
        <div className="flex-1"><h2 className="text-lg">{t('myReports.current')}</h2><p className="text-[15px] text-muted">{t('myReports.currentBody')}</p></div>
        <Button icon={Download} busy={download.isPending} onClick={() => download.mutate(`/monitoring/students/${user.id}/report.pdf?lang=${language}`)}>{t('common.downloadPdf')}</Button>
      </div>
      <TermReports studentId={user.id} />
      <StudentFeedback />
    </div>
  );
}
function StudentFeedback() {
  const { t, date } = useI18n();
  const query = useApi<{ feedback: { id: string; body: string; createdAt: string; course: { title: string }; teacher: { user: { fullName: string } } }[] }>('/learning/feedback');
  return (
    <Section title={t('report.feedback')} className="mt-9">
      <Loaded query={query}>
        {({ feedback }) => feedback.length
          ? <Rows>{feedback.map((f) => <li key={f.id} className="px-5 py-4"><p className="whitespace-pre-line">{f.body}</p><p className="mt-1.5 text-sm text-muted">{f.teacher.user.fullName}, {f.course.title}, {date(f.createdAt)}</p></li>)}</Rows>
          : <Panel><p className="text-muted">{t('report.noFeedback')}</p></Panel>}
      </Loaded>
    </Section>
  );
}

