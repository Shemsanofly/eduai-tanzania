import { CalendarClock, FlaskConical, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { LeaveGuard } from '@/components/LeaveGuard';
import { useReadableAnswer, Verdict } from '@/components/Questions';
import { Badge, Button, EmptyState, FormError, Input, Loaded, NumberInput, PageHeader, Panel, Rows, Section, Select, TextArea } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { workState } from '@/pages/CoursePage';
import { AttemptResult, TakeAssignment } from '@/pages/student';
import type { Assignment, Attempt, Question, QuestionType, Submission } from '@/services/types';

export function AssignmentPage() {
  const { id } = useParams();
  const { role } = useUser();
  const query = useApi<{ assignment: Assignment }>(`/assignments/${id}`, { refetchOnWindowFocus: false });
  return <Loaded query={query}>{({ assignment }) => role === 'STUDENT' ? <TakeAssignment assignment={assignment} /> : <Editor key={assignment.id} assignment={assignment} />}</Loaded>;
}

type Draft = Pick<Question, 'type' | 'text' | 'options' | 'topic' | 'marks'> & { key: string; answerKey: string; explanation: string };
const toDraft = (q: Question): Draft => ({ key: q.id, type: q.type, text: q.text, options: q.options, topic: q.topic, marks: q.marks, answerKey: q.answerKey ?? '', explanation: q.explanation ?? '' });
let newKey = 0;

function Editor({ assignment }: { assignment: Assignment }) {
  const { t, time } = useI18n();
  const navigate = useNavigate();
  const submissions = useApi<{ attempts: Submission[] }>(`/assignments/${assignment.id}/attempts`);
  const [fields, setFields] = useState({ title: assignment.title, topic: assignment.topic, instructions: assignment.instructions, maxAttempts: String(assignment.maxAttempts) });
  const [questions, setQuestions] = useState(() => assignment.questions.map(toDraft));
  const [dirty, setDirty] = useState(false);
  const [dialog, setDialog] = useState<'publish' | 'delete' | null>(null);
  const locked = !!submissions.data?.attempts.length;
  const state = workState(assignment);
  const needsApproval = assignment.source === 'AI' && !assignment.approvedAt;
  const base = `/assignments/${assignment.id}`;
  // The server keeps the old questions when none are sent, so removing all of them cannot be saved.
  const emptied = !questions.length && assignment.questions.length > 0;

  const save = useAction({ silent: true, done: t(assignment.published ? 'common.saved' : 'workForm.savedDraft'), onSuccess: () => setDirty(false) });
  const approve = useAction({ done: t('workForm.approved') });
  const remove = useAction({ done: t('common.deleted'), onSuccess: () => void navigate(`/app/courses/${assignment.courseId}?tab=work`, { state: { discard: true } }) });
  const set = (key: keyof typeof fields) => (e: { target: { value: string } }) => { setFields((f) => ({ ...f, [key]: e.target.value })); setDirty(true); };
  const change = (key: string, changes: Partial<Draft>) => { setQuestions((all) => all.map((q) => (q.key === key ? { ...q, ...changes } : q))); setDirty(true); };
  const add = () => { setQuestions((all) => [...all, { key: `new-${(newKey += 1)}`, type: 'MULTIPLE_CHOICE', text: '', options: ['', '', ''], topic: fields.topic, marks: 1, answerKey: '0', explanation: '' }]); setDirty(true); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ method: 'patch', path: base, body: { ...fields, ...(locked || !questions.length ? {} : { questions: questions.map(({ key: _key, ...q }) => q) }) } });
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <PageHeader title={assignment.title} actions={
        <>
          {needsApproval && <Button icon={Sparkles} disabled={dirty || !questions.length} busy={approve.isPending} onClick={() => approve.mutate({ path: `${base}/approve` })}>{t('workForm.approve')}</Button>}
          {!assignment.published && !needsApproval && <Button icon={Send} disabled={dirty || !questions.length} onClick={() => setDialog('publish')}>{t('workForm.publish')}</Button>}
          {assignment.published && <Button variant="outline" icon={CalendarClock} onClick={() => setDialog('publish')}>{t('workForm.moveDue')}</Button>}
          {!locked && <Button variant="dangerQuiet" icon={Trash2} onClick={() => setDialog('delete')}>{t('common.delete')}</Button>}
        </>
      }>
        <Link to={`/app/courses/${assignment.courseId}?tab=work`} className="text-brand-dark hover:underline">{assignment.course.title}</Link>
        <span className="ml-3 inline-block"><Badge tone={state.tone}>{t(state.key)}</Badge></span>
        {assignment.dueDate && <span className="ml-3">{t('work.due', { date: time(assignment.dueDate) })}</span>}
      </PageHeader>

      {needsApproval && <p className="mb-6 flex items-start gap-3 rounded-lg bg-marigold-wash px-4 py-3 text-[15px] text-marigold-ink"><FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />{t(assignment.aiProvider === 'DEMO' ? 'workForm.aiNoteDemo' : 'workForm.aiNote')}</p>}
      {locked && (
        <Section title={t('workForm.submissions')} className="mb-8"><SubmissionList items={submissions.data!.attempts} /></Section>
      )}
      {!locked && assignment.published && <Panel className="mb-6"><p className="text-muted">{t('workForm.noSubmissions')}</p></Panel>}

      <Panel className="space-y-4.5">
        <Input label={t('field.title')} value={fields.title} maxLength={160} onChange={set('title')} />
        <div className="grid gap-4.5 sm:grid-cols-2">
          <Input label={t('common.topic')} value={fields.topic} maxLength={80} onChange={set('topic')} />
          <Input label={t('workForm.maxAttempts')} type="number" min={1} max={10} value={fields.maxAttempts} onChange={set('maxAttempts')} />
        </div>
        <TextArea label={t('workForm.instructions')} optional rows={3} value={fields.instructions} onChange={set('instructions')} />
      </Panel>

      <h2 className="mt-8 mb-3 text-xl">{t('workForm.questions')}</h2>
      {locked && <p className="mb-3 text-[15px] text-muted">{t('workForm.locked')}</p>}
      {questions.length === 0 ? <EmptyState title={t('workForm.noQuestions')} body={t('workForm.noQuestionsBody')} action={<Button icon={Plus} onClick={add}>{t('workForm.addQuestion')}</Button>} /> : (
        <fieldset disabled={locked} className="space-y-4">
          {questions.map((q, i) => <QuestionEditor key={q.key} question={q} number={i + 1} onChange={(changes) => change(q.key, changes)} onRemove={() => { setQuestions((all) => all.filter((x) => x.key !== q.key)); setDirty(true); }} />)}
          {!locked && <Button variant="outline" icon={Plus} onClick={add}>{t('workForm.addQuestion')}</Button>}
        </fieldset>
      )}
      <div className="sticky bottom-0 -mx-4 mt-6 space-y-3 border-t border-line bg-paper px-4 py-4 sm:mx-0 sm:px-0">
        <FormError error={save.error} />
        <div className="flex items-center justify-between gap-4"><span className="text-[15px] text-muted" aria-live="polite">{emptied ? t('workForm.needOne') : dirty && t('workForm.unsaved')}</span><Button type="submit" busy={save.isPending} disabled={!dirty || emptied}>{t('common.save')}</Button></div>
      </div>
      <Dialog open={dialog === 'publish'} onClose={() => setDialog(null)} title={assignment.published ? t('workForm.moveDue') : t('workForm.publishTitle', { title: assignment.title })} description={t(assignment.published ? 'workForm.moveDueBody' : 'workForm.publishBody')}><Publish assignment={assignment} onClose={() => setDialog(null)} /></Dialog>
      <ConfirmDialog open={dialog === 'delete'} onClose={() => setDialog(null)} title={t('workForm.deleteTitle', { title: assignment.title })} body={t('workForm.deleteBody')} confirm={t('common.delete')} busy={remove.isPending} onConfirm={() => remove.mutate({ method: 'delete', path: base })} />
      <LeaveGuard when={dirty} />
    </form>
  );
}

export function SubmissionList({ items }: { items: Submission[] }) {
  const { t, time, percent } = useI18n();
  return (
    <Rows>
      {items.map((s) => (
        <li key={s.id}>
          <Link to={`/app/attempts/${s.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-brand-wash/50">
            <span className="flex-1"><span className="block font-medium text-navy">{s.student.fullName}</span><span className="text-sm text-muted">{time(s.submittedAt)}</span></span>
            {s.status === 'SUBMITTED' ? <Badge tone="amber">{t('teacher.toMark')}</Badge> : <span className="numeral text-lg font-semibold text-navy">{percent(s.score)}</span>}
          </Link>
        </li>
      ))}
    </Rows>
  );
}

function Publish({ assignment, onClose }: { assignment: Assignment; onClose: () => void }) {
  const { t } = useI18n();
  // The date it has, or seven days from now, in the local form a datetime-local field expects.
  const [due, setDue] = useState(() => { const d = new Date(assignment.dueDate ?? Date.now() + 7 * 86_400_000); if (!assignment.dueDate) d.setHours(20, 0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); });
  const publish = useAction({ silent: true, done: t(assignment.published ? 'workForm.dueMoved' : 'workForm.published'), onSuccess: onClose });
  return (
    // The dialog sits inside the editor's form in React's tree, so the event must stop here.
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); publish.mutate({ path: `/assignments/${assignment.id}/publish`, body: { dueDate: new Date(due).toISOString() } }); }}>
      <FormError error={publish.error} />
      <Input type="datetime-local" label={t('workForm.due')} value={due} onChange={(e) => setDue(e.target.value)} />
      <FormButtons onCancel={onClose}><Button type="submit" icon={assignment.published ? undefined : Send} busy={publish.isPending}>{t(assignment.published ? 'common.save' : 'workForm.publish')}</Button></FormButtons>
    </form>
  );
}

const types: QuestionType[] = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'NUMERIC', 'SHORT_ANSWER', 'WRITTEN'];
const firstAnswer: Record<QuestionType, string> = { MULTIPLE_CHOICE: '0', TRUE_FALSE: 'true', NUMERIC: '', SHORT_ANSWER: '', WRITTEN: '' };

function QuestionEditor({ question: q, number, onChange, onRemove }: { question: Draft; number: number; onChange: (changes: Partial<Draft>) => void; onRemove: () => void }) {
  const { t } = useI18n();
  const right = Number(q.answerKey);
  const removeOption = (i: number) => onChange({ options: q.options.filter((_, j) => j !== i), answerKey: String(i === right ? 0 : i < right ? right - 1 : right) });
  return (
    <section className="panel space-y-4 p-5" aria-label={t('quiz.questionNumber', { number })}>
      <div className="flex items-center justify-between"><h3 className="text-lg">{t('quiz.questionNumber', { number })}</h3><Button small variant="dangerQuiet" icon={Trash2} aria-label={t('workForm.removeQuestion', { number })} onClick={onRemove}>{t('common.delete')}</Button></div>
      <TextArea label={t('workForm.text')} rows={2} value={q.text} onChange={(e) => onChange({ text: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-[2fr_2fr_1fr]">
        <Select label={t('workForm.questionType')} value={q.type} onChange={(e) => { const type = e.target.value as QuestionType; onChange({ type, answerKey: firstAnswer[type], options: type === 'MULTIPLE_CHOICE' ? ['', '', ''] : [] }); }}>{types.map((type) => <option key={type} value={type}>{t(`workForm.type.${type}`)}</option>)}</Select>
        <Input label={t('common.topic')} value={q.topic} onChange={(e) => onChange({ topic: e.target.value })} />
        <NumberInput label={t('workForm.marks')} min={1} max={100} value={q.marks} onChange={(marks) => onChange({ marks })} />
      </div>
      {q.type === 'MULTIPLE_CHOICE' && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('workForm.options')}</legend>
          <div className="space-y-2">
            {q.options.map((option, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <input type="radio" name={`right-${q.key}`} checked={right === i} onChange={() => onChange({ answerKey: String(i) })} className="size-4.5 accent-brand" aria-label={`${t('workForm.answer')}: ${t('workForm.option', { number: i + 1 })}`} />
                <input className="field" required value={option} aria-label={t('workForm.option', { number: i + 1 })} onChange={(e) => onChange({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })} />
                {q.options.length > 2 && <button type="button" className="rounded p-2 text-muted hover:text-brick" aria-label={t('common.remove', { name: t('workForm.option', { number: i + 1 }) })} onClick={() => removeOption(i)}><Trash2 className="size-4" /></button>}
              </div>
            ))}
          </div>
          {q.options.length < 8 && <Button small variant="quiet" className="mt-2" icon={Plus} onClick={() => onChange({ options: [...q.options, ''] })}>{t('workForm.addOption')}</Button>}
        </fieldset>
      )}
      {q.type === 'TRUE_FALSE' && <Select label={t('workForm.answer')} value={q.answerKey} onChange={(e) => onChange({ answerKey: e.target.value })}><option value="true">{t('quiz.true')}</option><option value="false">{t('quiz.false')}</option></Select>}
      {q.type === 'NUMERIC' && <Input label={t('workForm.answer')} inputMode="decimal" value={q.answerKey} onChange={(e) => onChange({ answerKey: e.target.value })} />}
      {q.type === 'SHORT_ANSWER' && <Input label={t('workForm.accepted')} value={q.answerKey} onChange={(e) => onChange({ answerKey: e.target.value })} />}
      <TextArea label={q.type === 'WRITTEN' ? t('marking.guide') : t('workForm.explanation')} optional rows={2} value={q.explanation} onChange={(e) => onChange({ explanation: e.target.value })} />
    </section>
  );
}

// ───────────── Results and marking ─────────────
export function AttemptPage() {
  const { id } = useParams();
  const { role } = useUser();
  const recommendation = (useLocation().state as { recommendation?: string } | null)?.recommendation;
  const query = useApi<{ attempt: Attempt }>(`/attempts/${id}`);
  return <Loaded query={query}>{({ attempt }) => role === 'STUDENT' ? <AttemptResult attempt={attempt} recommendation={recommendation} /> : <Marking key={attempt.status} attempt={attempt} />}</Loaded>;
}
function Marking({ attempt }: { attempt: Attempt }) {
  const { t, time, percent } = useI18n();
  const readable = useReadableAnswer();
  const [marks, setMarks] = useState<Record<string, string>>(() => Object.fromEntries(attempt.answers.filter((a) => a.question.type === 'WRITTEN').map((a) => [a.id, a.marksAwarded === null ? '' : String(a.marksAwarded)])));
  const [note, setNote] = useState(attempt.teacherNote ?? '');
  const save = useAction({ silent: true, done: t('marking.saved') });
  return (
    <form className="mx-auto max-w-3xl" onSubmit={(e) => { e.preventDefault(); save.mutate({ path: `/attempts/${attempt.id}/mark`, body: { note, marks: Object.entries(marks).map(([answerId, marksAwarded]) => ({ answerId, marksAwarded: Number(marksAwarded) })) } }); }}>
      <PageHeader title={t('marking.title', { title: attempt.assignment.title })} actions={attempt.status === 'GRADED' && <span className="numeral text-4xl font-semibold text-navy">{percent(attempt.score)}</span>}>
        <p>{t('marking.by', { name: attempt.student.user.fullName, date: time(attempt.submittedAt) })}</p>
        <Link to={`/app/assignments/${attempt.assignment.id}`} className="text-brand-dark hover:underline">{t('workForm.submissions')}</Link>
      </PageHeader>
      <ol className="space-y-4">
        {attempt.answers.map((a) => (
          <li key={a.id} className="panel p-5">
            <div className="mb-2 flex justify-between gap-4"><span className="text-sm text-muted">{t('quiz.questionNumber', { number: a.question.position })}</span>{a.question.type !== 'WRITTEN' && <Verdict correct={!!a.correct} />}</div>
            <p className="font-medium whitespace-pre-line text-navy">{a.question.text}</p>
            <p className="mt-3 rounded-md bg-sand/60 px-4 py-3 whitespace-pre-line">{readable(a.question, a.response)}</p>
            {a.question.type === 'WRITTEN' ? (
              <div className="mt-4 flex flex-wrap items-end gap-5">
                <Input wrapper="w-40" type="number" min={0} max={a.question.marks} step="0.5" label={t('marking.marksOf', { total: a.question.marks })} value={marks[a.id] ?? ''} onChange={(e) => setMarks((all) => ({ ...all, [a.id]: e.target.value }))} />
                {a.question.explanation && <p className="flex-1 text-[15px] text-muted"><strong>{t('marking.guide')}:</strong> {a.question.explanation}</p>}
              </div>
            ) : a.correct === false && <p className="mt-2 text-[15px] text-muted">{t('result.rightAnswer')}: {readable(a.question, a.question.answerKey ?? '')}</p>}
          </li>
        ))}
      </ol>
      <Panel className="mt-6 space-y-5">
        <TextArea label={t('marking.note')} optional rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending}>{t('marking.save')}</Button>
      </Panel>
    </form>
  );
}
