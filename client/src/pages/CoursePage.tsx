import * as Tabs from '@radix-ui/react-tabs';
import { CircleCheck, FileText, Link2, NotebookText, Pencil, Plus, Sparkles, Trash2, Video, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Columns, TopicBars } from '@/components/charts';
import { CourseForm, useTeachers } from '@/components/CourseForm';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { Insights } from '@/components/Insights';
import { MaterialForm } from '@/components/MaterialForm';
import { Badge, Button, ButtonLink, EmptyState, FormError, Input, Loaded, PageHeader, Panel, RiskBadge, Rows, Section, Select, Table, TextArea, Trend, type Tone } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi } from '@/hooks/useApi';
import { inline, useI18n, type TextKey } from '@/i18n';
import { PractiseTopics } from '@/pages/student';
import type { AssignmentSummary, CourseDetail, LessonPlan, MaterialType, Risk } from '@/services/types';

export const materialIcons: Record<MaterialType, LucideIcon> = { NOTE: NotebookText, DOCUMENT: FileText, VIDEO: Video, LINK: Link2 };

export function TabBar({ tabs, label }: { tabs: { value: string; label: string; count?: number }[]; label: string }) {
  return (
    <Tabs.List aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Tabs.Trigger key={tab.value} value={tab.value} className="-mb-px border-b-3 border-transparent px-3.5 py-2.5 font-semibold whitespace-nowrap text-muted transition-colors hover:text-navy focus-visible:-outline-offset-2 data-[state=active]:border-teal data-[state=active]:text-navy">
          {tab.label}{!!tab.count && <span className="ml-1.5 rounded bg-sand px-1.5 py-0.5 text-[13px] tabular-nums">{tab.count}</span>}
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  );
}

export function CoursePage() {
  const { id } = useParams();
  const { t, n } = useI18n();
  const { role } = useUser();
  const [params, setParams] = useSearchParams();
  const query = useApi<{ course: CourseDetail }>(`/courses/${id}`);
  const teaches = role === 'TEACHER';
  return (
    <Loaded query={query}>
      {({ course }) => {
        const inside = role !== 'STUDENT' || course.enrolled;
        const tabs = [
          { value: 'materials', label: t('course.materials'), count: course.materials.length },
          { value: 'work', label: t('course.work'), count: course.assignments.length },
          ...(role === 'STUDENT' ? (course.topicMastery?.length ? [{ value: 'topics', label: t('course.myTopics') }] : []) : [{ value: 'students', label: t('course.students'), count: course.students }, { value: 'results', label: t('course.analytics') }]),
          ...(teaches ? [{ value: 'plans', label: t('course.plans') }] : []),
        ];
        const tab = tabs.find((x) => x.value === params.get('tab'))?.value ?? 'materials';
        return (
          <>
            <PageHeader title={course.title} actions={<CourseActions course={course} />}>
              <p>{course.subject}, {t('common.form', { form: course.form })}. {t('report.teacher', { name: course.teacher.fullName })}. {role !== 'STUDENT' && `${n('count.students', course.students)}.`} {!course.active && <Badge tone="amber">{t('courses.closed')}</Badge>}</p>
              {course.description && <p className="mt-2 text-ink">{course.description}</p>}
            </PageHeader>
            {!inside ? <JoinPanel course={course} /> : (
              <Tabs.Root value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}>
                <TabBar tabs={tabs} label={course.title} />
                <Tabs.Content value="materials" tabIndex={-1}><Materials course={course} teaches={teaches} /></Tabs.Content>
                <Tabs.Content value="work" tabIndex={-1}><Work course={course} teaches={teaches} /></Tabs.Content>
                <Tabs.Content value="topics" tabIndex={-1}><PractiseTopics courseId={course.id} topics={course.topicMastery ?? []} /></Tabs.Content>
                <Tabs.Content value="students" tabIndex={-1}><Students course={course} teaches={teaches} /></Tabs.Content>
                <Tabs.Content value="results" tabIndex={-1}><Analytics courseId={course.id} teaches={teaches} /></Tabs.Content>
                <Tabs.Content value="plans" tabIndex={-1}><Plans courseId={course.id} /></Tabs.Content>
              </Tabs.Root>
            )}
          </>
        );
      }}
    </Loaded>
  );
}

function JoinPanel({ course }: { course: CourseDetail }) {
  const { t } = useI18n();
  const join = useAction({ done: t('courses.joined') });
  return (
    <Panel>
      {course.topics.length > 0 && <><h2 className="mb-2 text-lg">{t('courseForm.topics')}</h2><ul className="mb-5 list-disc pl-5">{course.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul></>}
      <Button busy={join.isPending} onClick={() => join.mutate({ path: `/courses/${course.id}/enroll` })}>{t('courses.join')}</Button>
    </Panel>
  );
}

function CourseActions({ course }: { course: CourseDetail }) {
  const { t } = useI18n();
  const { role } = useUser();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'leave' | 'teacher' | null>(null);
  const close = () => setDialog(null);
  const toList = { onSuccess: () => void navigate('/app/courses') };
  const leave = useAction({ done: t('courses.left'), ...toList });
  const remove = useAction({ done: t('common.deleted'), ...toList });
  const toggle = useAction({ done: t('common.saved') });
  if (role === 'STUDENT') {
    return course.enrolled ? (
      <>
        <Button variant="quiet" onClick={() => setDialog('leave')}>{t('courses.leave')}</Button>
        <ConfirmDialog open={dialog === 'leave'} onClose={close} title={t('courses.leaveTitle', { title: course.title })} body={t('courses.leaveBody')} confirm={t('courses.leave')} busy={leave.isPending} onConfirm={() => leave.mutate({ method: 'delete', path: `/courses/${course.id}/enroll` }, { onError: close })} />
      </>
    ) : null;
  }
  return (
    <>
      {role === 'SCHOOL_ADMIN' && <Button variant="outline" onClick={() => setDialog('teacher')}>{t('courseForm.reassign')}</Button>}
      <Button variant="outline" icon={Pencil} onClick={() => setDialog('edit')}>{t('courseForm.edit')}</Button>
      <Button variant="quiet" busy={toggle.isPending} title={t('courseForm.closedNote')} onClick={() => toggle.mutate({ method: 'patch', path: `/courses/${course.id}`, body: { active: !course.active } })}>{t(course.active ? 'courseForm.close' : 'courseForm.reopen')}</Button>
      <Button variant="dangerQuiet" icon={Trash2} onClick={() => setDialog('delete')}>{t('courseForm.delete')}</Button>
      <CourseForm course={course} open={dialog === 'edit'} onClose={close} />
      <ConfirmDialog open={dialog === 'delete'} onClose={close} title={t('courseForm.deleteTitle', { title: course.title })} body={t('courseForm.deleteBody')} confirm={t('courseForm.delete')} busy={remove.isPending} onConfirm={() => remove.mutate({ method: 'delete', path: `/courses/${course.id}` }, { onError: close })} />
      <Dialog open={dialog === 'teacher'} onClose={close} title={t('courseForm.reassign')}><Reassign course={course} onClose={close} /></Dialog>
    </>
  );
}
function Reassign({ course, onClose }: { course: CourseDetail; onClose: () => void }) {
  const { t } = useI18n();
  const teachers = useTeachers(true);
  const [teacherId, setTeacherId] = useState(course.teacher.id);
  const save = useAction({ silent: true, done: t('courseForm.reassigned'), onSuccess: onClose });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate({ method: 'patch', path: `/courses/${course.id}/teacher`, body: { teacherId } }); }}>
      <FormError error={save.error} />
      <Select label={t('courseForm.teacher')} value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>{teachers.data?.users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending} disabled={teacherId === course.teacher.id}>{t('courseForm.reassign')}</Button></FormButtons>
    </form>
  );
}

function Materials({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const add = teaches && <Button icon={Plus} onClick={() => setAdding(true)}>{t('materialForm.add')}</Button>;
  const groups = [...new Set(course.materials.map((m) => m.topic))].map((topic) => ({ topic, materials: course.materials.filter((m) => m.topic === topic) }));
  return (
    <>
      {groups.length === 0 ? <EmptyState title={t('course.noMaterials')} body={teaches ? undefined : t('course.noMaterialsStudent')} action={add} /> : (
        <>
          {add && <div className="mb-5">{add}</div>}
          <div className="space-y-7">
            {groups.map(({ topic, materials }) => (
              <Section key={topic} title={topic}>
                <Rows>
                  {materials.map((m) => {
                    const Icon = materialIcons[m.type];
                    return (
                      <li key={m.id}>
                        <Link to={`/app/materials/${m.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-teal-wash/50">
                          <Icon className="size-5 shrink-0 text-teal" aria-hidden />
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-navy">{m.title}</span><span className="text-sm text-muted">{m.description || t(`course.type.${m.type}`)}</span></span>
                          {m.completed && <Badge tone="teal" icon={CircleCheck}>{t('course.read')}</Badge>}
                        </Link>
                      </li>
                    );
                  })}
                </Rows>
              </Section>
            ))}
          </div>
        </>
      )}
      {teaches && <MaterialForm courseId={course.id} topics={course.topics} open={adding} onClose={() => setAdding(false)} />}
    </>
  );
}

export function workState(a: Pick<AssignmentSummary, 'published' | 'approvedAt' | 'source'>): { key: TextKey; tone: Tone } {
  if (a.published) return { key: 'workForm.state.published', tone: 'teal' };
  if (a.source === 'AI' && !a.approvedAt) return { key: 'workForm.state.review', tone: 'amber' };
  return a.approvedAt ? { key: 'workForm.state.ready', tone: 'plain' } : { key: 'workForm.state.draft', tone: 'plain' };
}

function Work({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  const { t, n, date, percent } = useI18n();
  const { role } = useUser();
  const [adding, setAdding] = useState<'QUIZ' | 'ASSIGNMENT' | null>(null);
  const actions = teaches && (
    <div className="flex flex-wrap gap-2.5">
      <Button icon={Plus} onClick={() => setAdding('QUIZ')}>{t('workForm.newQuiz')}</Button>
      <Button icon={Plus} variant="outline" onClick={() => setAdding('ASSIGNMENT')}>{t('workForm.newAssignment')}</Button>
      <ButtonLink icon={Sparkles} variant="outline" to={`/app/studio?course=${course.id}`}>{t('workForm.aiQuiz')}</ButtonLink>
    </div>
  );
  return (
    <>
      {course.assignments.length === 0 ? <EmptyState title={t('course.noWork')} body={teaches ? t('workForm.noQuestionsBody') : role === 'STUDENT' ? t('course.noWorkStudent') : undefined} action={actions} /> : (
        <>
          {actions && <div className="mb-5">{actions}</div>}
          <Rows>
            {course.assignments.map((a) => {
              const overdue = !!a.dueDate && new Date(a.dueDate) < new Date();
              const canTry = !overdue && (a.attemptsUsed ?? 0) < a.maxAttempts;
              const state = workState(a);
              const text = (
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-navy">{a.title}</span>
                  <span className="text-sm text-muted">{t(`work.${a.type}`)}, {n('count.questions', a.questionCount).toLowerCase()}{a.dueDate && `, ${inline(t(overdue ? 'work.wasDue' : 'work.due', { date: date(a.dueDate, false) }))}`}{role !== 'STUDENT' && a.published && `, ${n('count.submissions', a.submissions ?? 0).toLowerCase()}`}</span>
                </span>
              );
              if (role === 'SCHOOL_ADMIN') return <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">{text}<Badge tone={state.tone}>{t(state.key)}</Badge></li>;
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-3.5">
                  {text}
                  {role === 'TEACHER' ? (
                    <>
                      {!!a.toMark && <Badge tone="amber">{t('teacher.toMark')}: {a.toMark}</Badge>}
                      <Badge tone={state.tone}>{t(state.key)}</Badge>
                      <ButtonLink small variant="outline" to={`/app/assignments/${a.id}`} aria-label={`${t('common.open')}: ${a.title}`}>{t('common.open')}</ButtonLink>
                    </>
                  ) : (
                    <>
                      {a.awaitingMarking ? <Badge tone="amber">{t('work.marking')}</Badge> : a.best != null ? <Badge tone="teal">{t('work.best', { score: percent(a.best) })}</Badge> : overdue && <Badge tone="brick">{t('work.missed')}</Badge>}
                      {a.lastAttemptId && <ButtonLink small variant="quiet" to={`/app/attempts/${a.lastAttemptId}`}>{t('work.viewResult')}</ButtonLink>}
                      {canTry && <ButtonLink small variant={a.attemptsUsed ? 'outline' : 'primary'} to={`/app/assignments/${a.id}`} aria-label={`${t(a.attemptsUsed ? 'work.again' : 'work.start')}: ${a.title}`}>{t(a.attemptsUsed ? 'work.again' : 'work.start')}</ButtonLink>}
                    </>
                  )}
                </li>
              );
            })}
          </Rows>
        </>
      )}
      {teaches && <Dialog open={!!adding} onClose={() => setAdding(null)} title={t(adding === 'ASSIGNMENT' ? 'workForm.newAssignment' : 'workForm.newQuiz')}><NewWork type={adding ?? 'QUIZ'} course={course} onClose={() => setAdding(null)} /></Dialog>}
    </>
  );
}
function NewWork({ type, course, onClose }: { type: 'QUIZ' | 'ASSIGNMENT'; course: CourseDetail; onClose: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const save = useAction<{ assignment: { id: string } }>({ silent: true, done: t('workForm.created'), onSuccess: ({ assignment }) => void navigate(`/app/assignments/${assignment.id}`) });
  return (
    <form className="space-y-4.5" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate({ path: `/courses/${course.id}/assignments`, body: { type, ...Object.fromEntries(new FormData(e.currentTarget)) } }); }}>
      <FormError error={save.error} />
      <Input name="title" label={t('field.title')} maxLength={160} />
      <TopicField topics={course.topics} />
      <TextArea name="instructions" label={t('workForm.instructions')} optional rows={3} />
      <Input name="maxAttempts" type="number" min={1} max={10} defaultValue={type === 'QUIZ' ? 2 : 1} label={t('workForm.maxAttempts')} />
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending}>{t('workForm.create')}</Button></FormButtons>
    </form>
  );
}
/** Free text with the topics of the course as suggestions. */
export function TopicField({ topics, defaultValue }: { topics: string[]; defaultValue?: string }) {
  const { t } = useI18n();
  return <><Input name="topic" label={t('common.topic')} list="course-topics" defaultValue={defaultValue ?? topics[0]} maxLength={80} autoComplete="off" /><datalist id="course-topics">{topics.map((topic) => <option key={topic} value={topic} />)}</datalist></>;
}

interface StudentRow { id: string; fullName: string; regNo: string; average: number | null; trend: number | null; progress: number; missed: number; riskLevel: Risk }
function Students({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  const { t, percent } = useI18n();
  const query = useApi<{ students: StudentRow[] }>(`/courses/${course.id}/students`);
  const [writing, setWriting] = useState<StudentRow | null>(null);
  return (
    <Loaded query={query}>
      {({ students }) => students.length === 0 ? <EmptyState title={t('students.none')} body={t('students.noneBody')} /> : (
        <>
          <Table caption={t('course.students')} head={[t('common.name'), t('common.average'), t('students.trend'), t('common.progress'), t('students.missed'), t('students.risk'), t('common.actions')]}>
            {students.map((s) => (
              <tr key={s.id}>
                <td><Link to={`/app/students/${s.id}`} className="font-semibold text-navy hover:underline">{s.fullName}</Link><br /><span className="text-sm text-muted">{s.regNo}</span></td>
                <td className="tabular-nums">{percent(s.average)}</td><td><Trend value={s.trend} /></td><td className="tabular-nums">{Math.round(s.progress)}%</td><td className="tabular-nums">{s.missed}</td><td><RiskBadge level={s.riskLevel} /></td>
                <td><div className="flex gap-1">{teaches && <Button small variant="quiet" onClick={() => setWriting(s)}>{t('students.feedback')}</Button>}<ButtonLink small variant="quiet" to={`/app/students/${s.id}`}>{t('students.report')}</ButtonLink></div></td>
              </tr>
            ))}
          </Table>
          <Dialog open={!!writing} onClose={() => setWriting(null)} title={t('students.feedbackTo', { name: writing?.fullName ?? '' })} description={t('students.feedbackBody')}>{writing && <FeedbackForm studentId={writing.id} courseId={course.id} onClose={() => setWriting(null)} />}</Dialog>
        </>
      )}
    </Loaded>
  );
}
function FeedbackForm({ studentId, courseId, onClose }: { studentId: string; courseId: string; onClose: () => void }) {
  const { t } = useI18n();
  const [body, setBody] = useState('');
  const send = useAction({ silent: true, done: t('students.feedbackSent'), onSuccess: onClose });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); send.mutate({ path: '/feedback', body: { studentId, courseId, body } }); }}>
      <FormError error={send.error} />
      <TextArea label={t('students.feedbackText')} value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} rows={5} />
      <FormButtons onCancel={onClose}><Button type="submit" busy={send.isPending}>{t('common.send')}</Button></FormButtons>
    </form>
  );
}

interface AnalyticsData { students: number; average: number | null; atRisk: number; distribution: { band: string; students: number }[]; assignments: { title: string; average: number | null; submitted: number }[]; topics: { topic: string; mastery: number | null; answers: number }[] }
function Analytics({ courseId, teaches }: { courseId: string; teaches: boolean }) {
  const { t, percent } = useI18n();
  const query = useApi<AnalyticsData>(`/courses/${courseId}/analytics`);
  return (
    <Loaded query={query}>
      {(data) => (
        <div className="space-y-9">
          {teaches && <Insights path={`/insights/courses/${courseId}`} />}
          <div className="grid gap-x-8 gap-y-9 lg:grid-cols-2">
            <Section title={t('analytics.distribution')}><Panel><Columns data={data.distribution.map((d) => ({ name: d.band, value: d.students }))} label={t('analytics.distribution')} unit={t('course.students')} /></Panel></Section>
            <Section title={t('analytics.topics')}><Panel>{data.topics.length ? <TopicBars topics={data.topics} /> : <p className="text-muted">{t('analytics.noTopics')}</p>}</Panel></Section>
          </div>
          {data.assignments.length > 0 && <Section title={t('analytics.work')}><Table caption={t('analytics.work')} head={[t('common.name'), t('common.average'), t('analytics.submitted')]}>{data.assignments.map((a) => <tr key={a.title}><td>{a.title}</td><td className="tabular-nums">{percent(a.average)}</td><td className="tabular-nums">{t('parent.ofTotal', { done: a.submitted, total: data.students })}</td></tr>)}</Table></Section>}
        </div>
      )}
    </Loaded>
  );
}

function Plans({ courseId }: { courseId: string }) {
  const { t } = useI18n();
  const query = useApi<{ lessonPlans: LessonPlan[] }>(`/courses/${courseId}/lesson-plans`);
  const draft = <ButtonLink icon={Sparkles} to={`/app/studio?kind=lesson&course=${courseId}`}>{t('studio.makeLesson')}</ButtonLink>;
  return <Loaded query={query}>{({ lessonPlans }) => lessonPlans.length ? <><div className="mb-5">{draft}</div><PlanList plans={lessonPlans} /></> : <EmptyState title={t('course.plans')} body={t('studio.noPlans')} action={draft} />}</Loaded>;
}
export function PlanList({ plans }: { plans: LessonPlan[] }): ReactNode {
  const { t, date } = useI18n();
  return (
    <Rows>
      {plans.map((plan) => (
        <li key={plan.id}>
          <Link to={`/app/lesson-plans/${plan.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-teal-wash/50">
            <span className="flex-1"><span className="block font-semibold text-navy">{plan.topic}</span><span className="text-sm text-muted">{plan.course.title}, {t(`language.${plan.language}`)}, {date(plan.createdAt)}</span></span>
            <Badge tone={plan.approved ? 'teal' : 'amber'}>{t(plan.approved ? 'workForm.approved' : 'plan.needsApproval')}</Badge>
          </Link>
        </li>
      ))}
    </Rows>
  );
}
