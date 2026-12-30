import * as Tabs from '@radix-ui/react-tabs';
import { FlaskConical, Pencil, Printer, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { LeaveGuard } from '@/components/LeaveGuard';
import { Badge, Button, ButtonLink, EmptyState, FormError, Input, Loaded, NumberInput, PageHeader, Panel, PremiumNotice, RiskBadge, Section, Select, TextArea } from '@/components/ui';
import { useToast } from '@/contexts/ToastContext';
import { useAction, useApi, useSubscription } from '@/hooks/useApi';
import { useI18n, type TextKey } from '@/i18n';
import { PlanList, TabBar } from '@/pages/CoursePage';
import { problemOf } from '@/services/api';
import type { AlertItem, Course, Evidence, LessonPlan, LessonPlanContent, ReviewItem } from '@/services/types';

// ───────────── AI planner: quiz and lesson-plan drafts ─────────────
export function StudioPage() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') === 'lesson' ? 'lesson' : 'quiz';
  const premium = useSubscription().data?.premium;
  const courses = useApi<{ courses: Course[] }>('/courses');
  const plans = useApi<{ lessonPlans: LessonPlan[] }>('/lesson-plans');
  const status = useApi<{ live: boolean }>('/tutor/status');
  const [chosen, setCourseId] = useState(params.get('course') ?? '');
  const [topic, setTopic] = useState('');
  const courseId = chosen || courses.data?.courses[0]?.id || '';
  const course = courses.data?.courses.find((c) => c.id === courseId);
  const draft = useAction<{ assignment?: { id: string }; lessonPlan?: { id: string } }>({
    silent: true, onSuccess: ({ assignment, lessonPlan }) => void navigate(assignment ? `/app/assignments/${assignment.id}` : `/app/lesson-plans/${lessonPlan!.id}`),
  });
  const demoTopics = (problemOf(draft.error).details as { topics?: string[] } | undefined)?.topics;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    draft.mutate({ path: `/courses/${courseId}/${kind === 'quiz' ? 'quiz-draft' : 'lesson-plans'}`, body: Object.fromEntries(new FormData(event.currentTarget)) });
  };
  return (
    <>
      <PageHeader title={t('studio.title')}>{t('studio.intro')}</PageHeader>
      {premium === false ? <PremiumNotice /> : courses.data?.courses.length === 0 ? <EmptyState title={t('studio.needCourse')} action={<ButtonLink to="/app/courses">{t('nav.courses')}</ButtonLink>} /> : (
        <>
          {status.data?.live === false && <p className="mb-6 flex items-start gap-3 rounded-lg bg-marigold-wash px-4 py-3 text-[15px] text-marigold-ink"><FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />{t('studio.demo')}</p>}
          <Tabs.Root value={kind} onValueChange={(value) => { draft.reset(); setParams({ kind: value }, { replace: true }); }}>
            <TabBar label={t('studio.title')} tabs={[{ value: 'quiz', label: t('studio.quiz') }, { value: 'lesson', label: t('studio.lesson') }]} />
            <Tabs.Content value={kind} tabIndex={-1}>
              <form onSubmit={submit} className="panel grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
                <Select label={t('common.course')} value={courseId} onChange={(e) => { setCourseId(e.target.value); setTopic(''); }}>{courses.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title}, {t('common.form', { form: c.form })}</option>)}</Select>
                <Select name="language" label={t('common.language')} defaultValue={language}><option value="EN">{t('language.EN')}</option><option value="SW">{t('language.SW')}</option></Select>
                <div>
                  <Input name="topic" label={t('common.topic')} value={topic} minLength={2} maxLength={80} autoComplete="off" onChange={(e) => setTopic(e.target.value)} />
                  {!!course?.topics.length && <div className="mt-2.5 flex flex-wrap gap-1.5">{course.topics.map((name) => <button key={name} type="button" onClick={() => setTopic(name)} className="rounded bg-sand px-2.5 py-1 text-sm hover:bg-brand-wash">{name}</button>)}</div>}
                </div>
                {kind === 'quiz' ? <Input key="count" name="count" type="number" min={1} max={15} defaultValue={5} label={t('studio.count')} />
                  : <Select key="minutes" name="minutes" label={t('studio.length')} defaultValue="40">{[40, 60, 80].map((m) => <option key={m} value={m}>{m} {t('common.minutes').toLowerCase()}</option>)}</Select>}
                <div className="space-y-4 sm:col-span-2">
                  <FormError error={draft.error} />
                  {demoTopics && <div className="flex flex-wrap gap-2">{demoTopics.map((name) => <Button key={name} small variant="outline" onClick={() => { setTopic(name); draft.reset(); }}>{name}</Button>)}</div>}
                  <Button type="submit" icon={Sparkles} busy={draft.isPending} disabled={!courseId}>{t(kind === 'quiz' ? 'studio.makeQuiz' : 'studio.makeLesson')}</Button>
                </div>
              </form>
            </Tabs.Content>
          </Tabs.Root>
        </>
      )}
      {!!plans.data?.lessonPlans.length && <Section title={t('studio.plans')} className="mt-9"><PlanList plans={plans.data.lessonPlans} /></Section>}
    </>
  );
}

export function LessonPlanPage() {
  const { id } = useParams();
  const query = useApi<{ lessonPlan: LessonPlan }>(`/lesson-plans/${id}`);
  return <Loaded query={query}>{({ lessonPlan }) => <PlanView plan={lessonPlan} />}</Loaded>;
}
function PlanView({ plan }: { plan: LessonPlan }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const approve = useAction({ done: t('workForm.approved') });
  const remove = useAction({ done: t('common.deleted'), onSuccess: () => void navigate('/app/studio?kind=lesson') });
  const { objectives, resources, stages, assessment, homework } = plan.content;
  if (editing) return <PlanEditor plan={plan} onClose={() => setEditing(false)} />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={plan.topic} actions={
        <span className="flex flex-wrap gap-2.5 print:hidden">
          {!plan.approved && <Button busy={approve.isPending} onClick={() => approve.mutate({ path: `/lesson-plans/${plan.id}/approve` })}>{t('workForm.approve')}</Button>}
          <Button variant="outline" icon={Pencil} onClick={() => setEditing(true)}>{t('common.edit')}</Button>
          <Button variant="outline" icon={Printer} onClick={() => window.print()}>{t('plan.print')}</Button>
          <Button variant="dangerQuiet" icon={Trash2} onClick={() => setDeleting(true)}>{t('common.delete')}</Button>
        </span>
      }>
        {plan.course.title}, {t('common.form', { form: plan.course.form })}, {t(`language.${plan.language}`)} <span className="ml-2 inline-block"><Badge tone={plan.approved ? 'blue' : 'amber'}>{t(plan.approved ? 'plan.approved' : 'plan.needsApproval')}</Badge></span>
      </PageHeader>
      {!plan.approved && <p className="mb-6 flex items-start gap-3 rounded-lg bg-marigold-wash px-4 py-3 text-[15px] text-marigold-ink"><FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />{t(plan.aiProvider === 'DEMO' ? 'workForm.aiNoteDemo' : 'workForm.aiNote')}</p>}
      <Panel className="space-y-7 sm:!p-8">
        <div className="grid gap-7 sm:grid-cols-2">
          {([['plan.objectives', objectives], ['plan.resources', resources]] as [TextKey, string[]][]).map(([key, items]) => <div key={key}><h2 className="mb-2 text-lg">{t(key)}</h2><ul className="list-disc space-y-1.5 pl-5 marker:text-brand">{items.map((item) => <li key={item}>{item}</li>)}</ul></div>)}
        </div>
        <div>
          <h2 className="mb-3 text-lg">{t('plan.stages')}</h2>
          <ol className="divide-y divide-line border-y border-line">
            {stages.map((s) => (
              <li key={s.name} className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[9rem_1fr_1fr]">
                <div><span className="font-semibold text-navy">{s.name}</span><br /><span className="text-sm text-muted">{s.minutes} {t('common.minutes').toLowerCase()}</span></div>
                <p><span className="block text-sm text-muted">{t('plan.teacherDoes')}</span>{s.teacher}</p><p><span className="block text-sm text-muted">{t('plan.studentsDo')}</span>{s.students}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid gap-7 sm:grid-cols-2"><div><h2 className="mb-1 text-lg">{t('plan.assessment')}</h2><p>{assessment}</p></div><div><h2 className="mb-1 text-lg">{t('plan.homework')}</h2><p>{homework}</p></div></div>
      </Panel>
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} title={t('workForm.deleteTitle', { title: plan.topic })} body={t('workForm.deleteBody')} confirm={t('common.delete')} busy={remove.isPending} onConfirm={() => remove.mutate({ method: 'delete', path: `/lesson-plans/${plan.id}` })} />
    </div>
  );
}
const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);
function PlanEditor({ plan, onClose }: { plan: LessonPlan; onClose: () => void }) {
  const { t } = useI18n();
  const [topic, setTopic] = useState(plan.topic);
  const [content, setContent] = useState<LessonPlanContent>(plan.content);
  const save = useAction({ silent: true, done: t('plan.saved'), onSuccess: onClose });
  const set = (changes: Partial<LessonPlanContent>) => setContent((c) => ({ ...c, ...changes }));
  const stage = (i: number, changes: Partial<LessonPlanContent['stages'][number]>) => set({ stages: content.stages.map((s, j) => (j === i ? { ...s, ...changes } : s)) });
  return (
    <form className="mx-auto max-w-4xl space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate({ method: 'patch', path: `/lesson-plans/${plan.id}`, body: { topic, content: { ...content, objectives: content.objectives.flatMap(lines), resources: content.resources.flatMap(lines) } } }); }}>
      <PageHeader title={`${t('common.edit')}: ${plan.topic}`} />
      <Panel className="space-y-5">
        <Input label={t('common.topic')} value={topic} onChange={(e) => setTopic(e.target.value)} />
        <TextArea label={t('plan.objectives')} hint={t('plan.onePerLine')} value={content.objectives.join('\n')} onChange={(e) => set({ objectives: e.target.value.split('\n') })} />
        <TextArea label={t('plan.resources')} hint={t('plan.onePerLine')} optional value={content.resources.join('\n')} onChange={(e) => set({ resources: e.target.value.split('\n') })} />
      </Panel>
      {content.stages.map((s, i) => (
        <Panel key={i} className="grid gap-4 sm:grid-cols-2">
          <Input label={t('plan.stage')} value={s.name} onChange={(e) => stage(i, { name: e.target.value })} /><NumberInput label={t('common.minutes')} min={1} max={160} value={s.minutes} onChange={(minutes) => stage(i, { minutes })} />
          <TextArea label={t('plan.teacherDoes')} value={s.teacher} onChange={(e) => stage(i, { teacher: e.target.value })} /><TextArea label={t('plan.studentsDo')} value={s.students} onChange={(e) => stage(i, { students: e.target.value })} />
        </Panel>
      ))}
      <p className="text-[15px] text-muted">{t('plan.total', { minutes: content.stages.reduce((sum, s) => sum + s.minutes, 0) })}</p>
      <Panel className="grid gap-5 sm:grid-cols-2"><TextArea label={t('plan.assessment')} optional value={content.assessment} onChange={(e) => set({ assessment: e.target.value })} /><TextArea label={t('plan.homework')} optional value={content.homework} onChange={(e) => set({ homework: e.target.value })} /></Panel>
      <FormError error={save.error} />
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending}>{t('common.save')}</Button></FormButtons>
      <LeaveGuard when={topic !== plan.topic || content !== plan.content} />
    </form>
  );
}

// ───────────── Reviews: the teacher decides on every AI suggestion ─────────────
export function ReviewsPage() {
  const { t } = useI18n();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'alerts' ? 'alerts' : 'plans';
  const [status, setStatus] = useState<'PENDING' | 'DECIDED'>('PENDING');
  const plans = useApi<{ recommendations: ReviewItem[] }>(`/reviews/recommendations?status=${status}`);
  const alerts = useApi<{ alerts: AlertItem[] }>(`/alerts?status=${status}`);
  const premium = useSubscription().data?.premium;
  const scan = useAction<{ checked: number; created: number }>({ onSuccess: (result) => toast.success(t('reviews.scanned', result)) });
  const waiting = status === 'PENDING';
  return (
    <>
      <PageHeader title={t('reviews.title')} actions={tab === 'alerts' && premium && <Button variant="outline" icon={RefreshCw} busy={scan.isPending} onClick={() => scan.mutate({ path: '/alerts/scan' })}>{t('reviews.scan')}</Button>}>{t('reviews.intro')}</PageHeader>
      {premium === false && <div className="mb-6"><PremiumNotice /></div>}
      <Tabs.Root value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}>
        <TabBar label={t('reviews.title')} tabs={[{ value: 'plans', label: t('reviews.plans'), count: waiting ? plans.data?.recommendations.length : undefined }, { value: 'alerts', label: t('reviews.alerts'), count: waiting ? alerts.data?.alerts.length : undefined }]} />
        <div className="mb-5 flex gap-2" role="group" aria-label={t('common.status')}>
          {(['PENDING', 'DECIDED'] as const).map((s) => <Button key={s} small variant={status === s ? 'primary' : 'outline'} aria-pressed={status === s} onClick={() => setStatus(s)}>{t(s === 'PENDING' ? 'reviews.waiting' : 'reviews.decided')}</Button>)}
        </div>
        <Tabs.Content value="plans" tabIndex={-1}><Loaded query={plans}>{({ recommendations }) => recommendations.length ? <div className="space-y-5">{recommendations.map((r) => <PlanReview key={r.id} item={r} />)}</div> : <EmptyState title={t('reviews.none')} body={t(waiting ? 'reviews.nonePlans' : 'reviews.noneDecided')} />}</Loaded></Tabs.Content>
        <Tabs.Content value="alerts" tabIndex={-1}><Loaded query={alerts}>{({ alerts: list }) => list.length ? <div className="space-y-5">{list.map((a) => <AlertReview key={a.id} item={a} />)}</div> : <EmptyState title={t('reviews.none')} body={t(waiting ? 'reviews.noneAlerts' : 'reviews.noneDecided')} />}</Loaded></Tabs.Content>
      </Tabs.Root>
    </>
  );
}

function EvidenceView({ evidence }: { evidence: Evidence }) {
  const { t, percent } = useI18n();
  const facts: [TextKey, string][] = [
    ['reviews.ev.average', percent(evidence.average)],
    ['reviews.ev.trend', evidence.trend == null ? '-' : t('reviews.points', { value: `${evidence.trend > 0 ? '+' : ''}${Math.round(evidence.trend)}` })],
    ['reviews.ev.progress', percent(evidence.progress)],
    ['reviews.ev.missed', evidence.missed?.length ? evidence.missed.join(', ') : t('reviews.ev.none')],
  ];
  return (
    <div className="rounded-md bg-sand/60 p-4">
      <h3 className="mb-2.5 flex flex-wrap items-center gap-3 text-base">{t('reviews.why')}{evidence.risk && <RiskBadge level={evidence.risk.level} />}</h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[15px] sm:grid-cols-4">{facts.map(([key, value]) => <div key={key}><dt className="text-sm text-muted">{t(key)}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
    </div>
  );
}
const Heading = ({ name, detail, badge }: { name: string; detail: string; badge: ReactNode }) => (
  <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-xl">{name}</h2><p className="text-sm text-muted">{detail}</p></div>{badge}</div>
);

function PlanReview({ item }: { item: ReviewItem }) {
  const { t, date } = useI18n();
  // New results can rewrite a waiting plan while the teacher reads it. The version on screen is the one that gets approved.
  const [seen, setSeen] = useState(item);
  const [content, setContent] = useState(item.content);
  const [rejecting, setRejecting] = useState(false);
  const decide = useAction({ done: t('reviews.planPublished') });
  const pending = item.status === 'PENDING_REVIEW';
  const changed = pending && seen.updatedAt !== item.updatedAt;
  return (
    <article className="panel space-y-5 p-5 sm:p-6">
      {changed && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-marigold-wash px-4 py-3 text-marigold-ink">
          <p>{t('reviews.changed')}</p><Button small variant="outline" onClick={() => { setSeen(item); setContent(item.content); }}>{t('reviews.showNew')}</Button>
        </div>
      )}
      <Heading name={item.student.user.fullName} detail={`${item.course.title}, ${date(item.createdAt)}`} badge={pending ? <Badge tone="amber">{t('reviews.onePending')}</Badge> : <Badge tone={item.status === 'REJECTED' ? 'brick' : 'blue'}>{t(`reviews.status.${item.status}` as TextKey)}</Badge>} />
      <EvidenceView evidence={(pending ? seen : item).evidence} />
      {pending ? <TextArea label={t('reviews.planText')} value={content} maxLength={2000} onChange={(e) => setContent(e.target.value)} /> : <p className="whitespace-pre-line">{item.content}</p>}
      <div><h3 className="mb-2 text-base">{t('reviews.steps')}</h3><ol className="list-decimal space-y-1 pl-5 text-[15px] marker:text-brand-dark">{(pending ? seen : item).activities.map((a) => <li key={a.id}>{t(`activity.${a.kind}`, { topic: a.topic })}</li>)}</ol></div>
      {item.reason && <p className="rounded-md bg-brick-wash px-4 py-3 text-[15px]"><strong>{t('reviews.reason')}:</strong> {item.reason}</p>}
      {pending && (
        <div className="flex flex-wrap gap-2.5">
          <Button busy={decide.isPending} disabled={!content.trim() || changed} onClick={() => decide.mutate({ path: `/reviews/recommendations/${item.id}`, body: { decision: 'APPROVED', seenAt: seen.updatedAt, ...(content !== seen.content ? { content } : {}) } })}>{t('reviews.approvePlan')}</Button>
          <Button variant="dangerQuiet" onClick={() => setRejecting(true)}>{t('reviews.reject')}</Button>
        </div>
      )}
      <RejectDialog path={`/reviews/recommendations/${item.id}`} open={rejecting} onClose={() => setRejecting(false)} />
    </article>
  );
}
function AlertReview({ item }: { item: AlertItem }) {
  const { t, date } = useI18n();
  const [message, setMessage] = useState(item.message);
  const [messageSw, setMessageSw] = useState(item.messageSw);
  const [rejecting, setRejecting] = useState(false);
  const decide = useAction({ done: t('reviews.alertSent') });
  const pending = item.status === 'PENDING';
  return (
    <article className="panel space-y-5 p-5 sm:p-6">
      <Heading name={item.student.user.fullName} detail={`${item.course.title}, ${date(item.createdAt)}`} badge={<span className="flex gap-2"><Badge tone={item.type === 'AT_RISK' ? 'brick' : 'amber'}>{t(`reviews.alert.${item.type}`)}</Badge>{!pending && <Badge tone={item.status === 'SENT' ? 'blue' : 'brick'}>{t(item.status === 'REJECTED' ? 'reviews.alertRejected' : (`reviews.status.${item.status}` as TextKey))}</Badge>}</span>} />
      <EvidenceView evidence={item.evidence} />
      {pending ? <div className="grid gap-4 md:grid-cols-2"><TextArea label={t('reviews.alertEn')} lang="en" value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} /><TextArea label={t('reviews.alertSw')} lang="sw" value={messageSw} maxLength={1000} onChange={(e) => setMessageSw(e.target.value)} /></div> : <><p>{item.message}</p><p lang="sw" className="text-muted">{item.messageSw}</p></>}
      {item.reviews[0]?.reason && <p className="rounded-md bg-brick-wash px-4 py-3 text-[15px]"><strong>{t('reviews.reason')}:</strong> {item.reviews[0].reason}</p>}
      {pending && item.student._count.parentLinks === 0 && <p className="text-[15px] text-marigold-ink">{t('reviews.noParents')}</p>}
      {pending && (
        <div className="flex flex-wrap gap-2.5">
          <Button busy={decide.isPending} disabled={!message.trim() || !messageSw.trim()} onClick={() => decide.mutate({ path: `/alerts/${item.id}/review`, body: { decision: 'APPROVED', message, messageSw } })}>{t('reviews.approveAlert')}</Button>
          <Button variant="dangerQuiet" onClick={() => setRejecting(true)}>{t('reviews.reject')}</Button>
        </div>
      )}
      <RejectDialog path={`/alerts/${item.id}/review`} open={rejecting} onClose={() => setRejecting(false)} />
    </article>
  );
}
function RejectDialog({ path, open, onClose }: { path: string; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const reject = useAction({ silent: true, done: t('reviews.rejected'), onSuccess: onClose });
  return (
    <Dialog open={open} onClose={onClose} title={t('reviews.rejectTitle')} description={t('reviews.rejectBody')}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); reject.mutate({ path, body: { decision: 'REJECTED', reason } }); }}>
        <FormError error={reject.error} />
        <TextArea label={t('reviews.reason')} value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
        <FormButtons onCancel={onClose}><Button type="submit" variant="danger" busy={reject.isPending} disabled={!reason.trim()}>{t('reviews.reject')}</Button></FormButtons>
      </form>
    </Dialog>
  );
}
