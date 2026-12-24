import * as Menu from '@radix-ui/react-dropdown-menu';
import { Download, Ellipsis, Plus, Search, Unlink } from 'lucide-react';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { Insights } from '@/components/Insights';
import { Badge, Button, EmptyState, FormError, Input, Loaded, PageHeader, Pager, Panel, Rows, Section, Select, StatStrip, Table, TagInput } from '@/components/ui';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAction, useApi, useDownload } from '@/hooks/useApi';
import { useI18n, type TextKey } from '@/i18n';
import { CodeValue } from '@/pages/account';
import type { Role, SchoolReport } from '@/services/types';

type Status = 'PENDING' | 'ACTIVE' | 'SUSPENDED';
interface Person {
  id: string; fullName: string; email: string; role: Role; status: Status; lastLoginAt: string | null;
  student: { regNo: string; form: number; linkCode: string } | null; teacher: { subjects: string[] } | null; schoolAdmin: { position: string } | null;
}
type Change = { person: Person; kind: 'suspend' | 'role' | 'password' };
const statusTone = { PENDING: 'amber', ACTIVE: 'teal', SUSPENDED: 'brick' } as const;

export function UsersPage() {
  const { t, date } = useI18n();
  const me = useUser();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search);
  const role = params.get('role') ?? '';
  const status = params.get('status') ?? '';
  const filters = new URLSearchParams(Object.entries({ role, status, search: term.trim(), page: String(page) }).filter(([, v]) => v));
  const query = useApi<{ users: Person[]; total: number; page: number; pages: number }>(`/admin/users?${filters}`, { placeholderData: (previous) => previous });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [newCode, setNewCode] = useState<{ name: string; value: string } | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [password, setPassword] = useState<{ name: string; value: string } | null>(null);
  const filter = (key: string, value: string) => { setPage(1); setParams((p) => { if (value) p.set(key, value); else p.delete(key); return p; }, { replace: true }); };

  const setStatus = useAction();
  const code = useAction<{ linkCode: string }>();
  const activate = (p: Person) => setStatus.mutate({ method: 'patch', path: `/admin/users/${p.id}/status`, body: { status: 'ACTIVE' } }, { onSuccess: () => toast.success(t(p.status === 'PENDING' ? 'users.approved' : 'users.reactivated')) });
  const apply = useAction<{ temporaryPassword?: string }>({ onSuccess: () => setChange(null) });
  const confirmChange = ({ person, kind }: Change) => {
    const path = `/admin/users/${person.id}`;
    if (kind === 'suspend') apply.mutate({ method: 'patch', path: `${path}/status`, body: { status: 'SUSPENDED' } }, { onSuccess: () => toast.success(t('users.suspended')) });
    if (kind === 'role') apply.mutate({ method: 'patch', path: `${path}/role`, body: { role: person.role === 'TEACHER' ? 'SCHOOL_ADMIN' : 'TEACHER' } }, { onSuccess: () => toast.success(t('users.roleChanged')) });
    if (kind === 'password') apply.mutate({ path: `${path}/reset-password` }, { onSuccess: (data) => setPassword({ name: person.fullName, value: data.temporaryPassword! }) });
  };
  const titles: Record<Change['kind'], [TextKey, TextKey, TextKey]> = {
    suspend: ['users.suspendTitle', 'users.suspendBody', 'users.suspend'], role: ['users.roleTitle', 'users.roleBody', change?.person.role === 'TEACHER' ? 'users.makeAdmin' : 'users.makeTeacher'], password: ['users.resetTitle', 'users.resetBody', 'users.resetPassword'],
  };

  return (
    <>
      <PageHeader title={t('users.title')} actions={<Button icon={Plus} onClick={() => setAdding(true)}>{t('users.add')}</Button>}>{t('users.intro')}</PageHeader>
      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="relative"><span className="sr-only">{t('users.search')}</span><Search className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" className="field !pl-10" placeholder={t('users.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></label>
        <select className="field" aria-label={t('users.role')} value={role} onChange={(e) => filter('role', e.target.value)}><option value="">{t('users.allRoles')}</option>{(['STUDENT', 'TEACHER', 'PARENT', 'SCHOOL_ADMIN'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select>
        <select className="field" aria-label={t('common.status')} value={status} onChange={(e) => filter('status', e.target.value)}><option value="">{t('users.allStatuses')}</option>{(['PENDING', 'ACTIVE', 'SUSPENDED'] as const).map((s) => <option key={s} value={s}>{t(`users.status.${s}`)}</option>)}</select>
      </div>
      <Loaded query={query}>
        {({ users, pages }) => users.length === 0 ? <EmptyState title={t('users.none')} body={t('users.noneBody')} /> : (
          <>
            <Table caption={t('users.title')} head={[t('common.name'), t('users.role'), t('common.status'), t('users.lastSeen'), t('common.actions')]}>
              {users.map((p) => {
                const mine = p.id === me.id;
                // A parent belongs to no school, so the school helps with the password and nothing else.
                const parent = p.role === 'PARENT';
                return (
                  <tr key={p.id}>
                    <td>{p.student ? <Link to={`/app/students/${p.id}`} className="font-semibold text-navy hover:underline">{p.fullName}</Link> : <span className="font-semibold text-navy">{p.fullName}</span>}<br /><span className="text-sm text-muted">{p.email}</span></td>
                    <td>{t(`role.${p.role}`)}<br /><span className="text-sm text-muted">{p.student ? `${t('common.form', { form: p.student.form })}, ${p.student.regNo}` : (p.teacher?.subjects.join(', ') ?? p.schoolAdmin?.position)}</span></td>
                    <td><Badge tone={statusTone[p.status]}>{t(`users.status.${p.status}`)}</Badge></td>
                    <td className="whitespace-nowrap">{p.lastLoginAt ? date(p.lastLoginAt) : t('users.never')}</td>
                    <td>
                        <div className="flex items-center gap-1">
                          {!mine && !parent && p.status !== 'ACTIVE' && <Button small busy={setStatus.isPending && setStatus.variables?.path.includes(p.id)} onClick={() => activate(p)}>{t(p.status === 'PENDING' ? 'users.approve' : 'users.reactivate')}</Button>}
                          <Menu.Root modal={false}>
                            <Menu.Trigger className="rounded-md p-2 text-muted hover:bg-sand hover:text-navy" aria-label={t('users.more', { name: p.fullName })}><Ellipsis className="size-5" /></Menu.Trigger>
                            <Menu.Portal>
                              <Menu.Content align="end" className="z-40 min-w-52 rounded-lg border border-line bg-white p-1.5 shadow-xl [&>*]:cursor-pointer [&>*]:rounded-md [&>*]:px-3 [&>*]:py-2.5 [&>*]:text-[15px] [&>*]:outline-none [&>*]:data-highlighted:bg-sand">
                                {!parent && <Menu.Item onSelect={() => setEditing(p)}>{t('users.edit')}</Menu.Item>}
                                {!mine && (p.role === 'TEACHER' || p.role === 'SCHOOL_ADMIN') && <Menu.Item onSelect={() => setChange({ person: p, kind: 'role' })}>{t(p.role === 'TEACHER' ? 'users.makeAdmin' : 'users.makeTeacher')}</Menu.Item>}
                                {p.student && <Menu.Item onSelect={() => code.mutate({ path: `/admin/students/${p.id}/link-code` }, { onSuccess: (data) => setNewCode({ name: p.fullName, value: data.linkCode }) })}>{t('users.newCode')}</Menu.Item>}
                                {!mine && <Menu.Item onSelect={() => setChange({ person: p, kind: 'password' })}>{t('users.resetPassword')}</Menu.Item>}
                                {!mine && !parent && p.status !== 'SUSPENDED' && <Menu.Item className="text-brick" onSelect={() => setChange({ person: p, kind: 'suspend' })}>{t('users.suspend')}</Menu.Item>}
                              </Menu.Content>
                            </Menu.Portal>
                          </Menu.Root>
                        </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pager page={page} pages={pages} onPage={setPage} />
          </>
        )}
      </Loaded>
      <ParentLinks />
      <Dialog open={adding} onClose={() => setAdding(false)} title={t('users.add')}><AddPerson onClose={() => setAdding(false)} onCreated={setPassword} /></Dialog>
      <ConfirmDialog open={!!change} onClose={() => setChange(null)} danger={change?.kind === 'suspend'} busy={apply.isPending} onConfirm={() => change && confirmChange(change)}
        title={change ? t(titles[change.kind][0], { name: change.person.fullName }) : ''} body={change ? t(titles[change.kind][1]) : ''} confirm={change ? t(titles[change.kind][2]) : ''} />
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={t('users.edit')}>{editing && <EditPerson person={editing} onClose={() => setEditing(null)} />}</Dialog>
      <TemporaryPassword password={password} onClose={() => setPassword(null)} />
      <TemporaryPassword code password={newCode} onClose={() => setNewCode(null)} />
    </>
  );
}

/** Something the server tells only once: it stays until the administrator closes it. */
function TemporaryPassword({ password, onClose, code }: { password: { name: string; value: string } | null; onClose: () => void; code?: boolean }) {
  const { t } = useI18n();
  return (
    <Dialog open={!!password} onClose={onClose} title={t(code ? 'users.newCode' : 'users.password')} description={password ? t(code ? 'users.newCodeNote' : 'users.passwordNote', { name: password.name }) : undefined}>
      <dl className="mb-6 rounded-md bg-sand p-4"><CodeValue label={t(code ? 'users.newCode' : 'users.password')} value={password?.value ?? ''} /></dl>
      <div className="flex justify-end"><Button onClick={onClose}>{t('common.close')}</Button></div>
    </Dialog>
  );
}

const FormOptions = () => { const { t } = useI18n(); return [1, 2, 3, 4, 5, 6].map((form) => <option key={form} value={form}>{t('common.form', { form })}</option>); };

function EditPerson({ person, onClose }: { person: Person; onClose: () => void }) {
  const { t } = useI18n();
  const { user: me, setUser } = useAuth();
  const save = useAction<{ user: { fullName: string; email: string } }>({ silent: true, done: t('users.saved'), onSuccess: ({ user }) => { if (me?.id === person.id) setUser({ ...me, fullName: user.fullName, email: user.email }); onClose(); } });
  return (
    <form className="space-y-4.5" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate({ method: 'patch', path: `/admin/users/${person.id}`, body: Object.fromEntries(new FormData(e.currentTarget)) }); }}>
      <FormError error={save.error} />
      <Input name="fullName" label={t('field.fullName')} minLength={2} maxLength={120} defaultValue={person.fullName} />
      <Input name="email" type="email" label={t('field.email')} defaultValue={person.email} />
      {person.student && <div className="grid grid-cols-2 gap-4"><Input name="regNo" label={t('field.regNo')} maxLength={40} defaultValue={person.student.regNo} /><Select name="form" label={t('common.formLabel')} defaultValue={person.student.form}><FormOptions /></Select></div>}
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending}>{t('common.save')}</Button></FormButtons>
    </form>
  );
}

function AddPerson({ onClose, onCreated }: { onClose: () => void; onCreated: (password: { name: string; value: string }) => void }) {
  const { t, language } = useI18n();
  const [role, setRole] = useState<Exclude<Role, 'PARENT'>>('STUDENT');
  const [subjects, setSubjects] = useState<string[]>([]);
  const create = useAction<{ user: { fullName: string }; temporaryPassword: string }>({ silent: true, done: t('users.created'), onSuccess: (data) => { onClose(); onCreated({ name: data.user.fullName, value: data.temporaryPassword }); } });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries([...new FormData(event.currentTarget)].filter(([, v]) => v !== ''));
    create.mutate({ path: '/admin/users', body: { ...data, role, ...(role === 'TEACHER' ? { subjects } : {}) } });
  };
  return (
    <form onSubmit={submit} className="space-y-4.5">
      <FormError error={create.error} />
      <Select label={t('users.role')} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>{(['STUDENT', 'TEACHER', 'SCHOOL_ADMIN'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</Select>
      <Input name="fullName" label={t('field.fullName')} minLength={2} /><Input name="email" type="email" label={t('field.email')} />
      {role === 'STUDENT' && <div className="grid grid-cols-2 gap-4"><Input name="regNo" label={t('field.regNo')} /><Select name="form" label={t('common.formLabel')}><FormOptions /></Select></div>}
      {role === 'TEACHER' && <TagInput label={t('auth.subjects')} optional value={subjects} onChange={setSubjects} />}
      {role === 'SCHOOL_ADMIN' && <Input name="position" label={t('auth.position')} />}
      <div className="grid gap-4 sm:grid-cols-2"><Input name="phone" type="tel" label={t('auth.phone')} optional placeholder="0754 123 456" /><Select name="language" label={t('common.language')} defaultValue={language}><option value="EN">{t('language.EN')}</option><option value="SW">{t('language.SW')}</option></Select></div>
      <FormButtons onCancel={onClose}><Button type="submit" busy={create.isPending}>{t('users.add')}</Button></FormButtons>
    </form>
  );
}

interface ParentLink { id: string; relationship: string; parent: { fullName: string; email: string }; student: { id: string; fullName: string; regNo: string } }
function ParentLinks() {
  const { t, has } = useI18n();
  const query = useApi<{ links: ParentLink[] }>('/admin/links');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ParentLink | null>(null);
  const unlink = useAction({ done: t('parent.unlinked'), onSuccess: () => setRemoving(null) });
  return (
    <Section title={t('users.links')} className="mt-10" action={<Button small variant="outline" icon={Plus} onClick={() => setAdding(true)}>{t('users.linkParent')}</Button>}>
      <Loaded query={query}>
        {({ links }) => links.length ? (
          <Rows>
            {links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                <span className="min-w-48 flex-1"><span className="font-semibold text-navy">{l.parent.fullName}</span> <span className="text-muted">({has(`parent.rel.${l.relationship}`) ? t(`parent.rel.${l.relationship}` as TextKey) : l.relationship})</span><span className="block text-sm text-muted">{l.student.fullName}, {l.student.regNo}</span></span>
                <Button small variant="dangerQuiet" icon={Unlink} aria-label={`${t('parent.unlink')}: ${l.parent.fullName}, ${l.student.fullName}`} onClick={() => setRemoving(l)}>{t('parent.unlink')}</Button>
              </li>
            ))}
          </Rows>
        ) : <Panel><p className="text-muted">{t('users.linksNone')}</p></Panel>}
      </Loaded>
      <Dialog open={adding} onClose={() => setAdding(false)} title={t('users.linkParent')}><LinkParent onClose={() => setAdding(false)} /></Dialog>
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} title={t('parent.unlinkTitle', { name: removing?.parent.fullName ?? '' })} body={`${removing?.parent.fullName}, ${removing?.student.fullName}`} confirm={t('parent.unlink')} busy={unlink.isPending} onConfirm={() => unlink.mutate({ method: 'delete', path: `/admin/links/${removing!.id}` })} />
    </Section>
  );
}
function LinkParent({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const students = useApi<{ users: Person[] }>(`/admin/users?${new URLSearchParams({ role: 'STUDENT', ...(search ? { search } : {}) })}`, { placeholderData: (previous) => previous });
  const link = useAction({ silent: true, done: t('parent.linked'), onSuccess: onClose });
  return (
    <form className="space-y-4.5" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); link.mutate({ path: '/admin/links', body: Object.fromEntries(new FormData(e.currentTarget)) }); }}>
      <FormError error={link.error} />
      <Input name="parentEmail" type="email" label={t('users.parentEmail')} />
      <Input label={t('users.search')} optional type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Select name="studentId" label={t('common.student')} size={5}>{students.data?.users.map((s) => <option key={s.id} value={s.id}>{s.fullName}, {s.student?.regNo}</option>)}</Select>
      <Select name="relationship" label={t('users.relationship')}>{(['Mother', 'Father', 'Guardian', 'Aunt', 'Uncle', 'Grandparent'] as const).map((r) => <option key={r} value={r}>{t(`parent.rel.${r}`)}</option>)}</Select>
      <FormButtons onCancel={onClose}><Button type="submit" busy={link.isPending}>{t('users.linkParent')}</Button></FormButtons>
    </form>
  );
}

export function SchoolPage() {
  const { t } = useI18n();
  const query = useApi<{ school: { name: string; region: string; district: string | null; code: string; joinCode: string } }>('/admin/school');
  const [renewing, setRenewing] = useState(false);
  const renew = useAction({ done: t('schoolPage.renewed'), onSuccess: () => setRenewing(false) });
  const save = useAction({ silent: true, done: t('common.saved') });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('schoolPage.title')} />
      <Loaded query={query}>
        {({ school }) => (
          <div className="space-y-9">
            <Section title={t('schoolPage.codes')}>
              <Panel>
                <p className="mb-4">{t('schoolPage.codesBody')}</p>
                <dl className="flex flex-wrap gap-x-12 gap-y-4"><CodeValue label={t('schoolPage.joinCode')} value={school.joinCode} /><CodeValue label={t('profile.schoolCode')} value={school.code} /></dl>
                <Button small variant="outline" className="mt-5" onClick={() => setRenewing(true)}>{t('schoolPage.renew')}</Button>
              </Panel>
            </Section>
            <Section title={t('schoolPage.details')}>
              <form className="panel grid gap-5 p-5 sm:grid-cols-2 sm:p-6" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); save.mutate({ method: 'patch', path: '/admin/school', body: { ...data, district: data.district || null } }); }}>
                <Input name="name" label={t('auth.schoolName')} defaultValue={school.name} minLength={3} wrapper="sm:col-span-2" />
                <Input name="region" label={t('auth.region')} defaultValue={school.region} /><Input name="district" label={t('auth.district')} optional defaultValue={school.district ?? ''} />
                <div className="space-y-4 sm:col-span-2"><FormError error={save.error} /><Button type="submit" busy={save.isPending}>{t('common.save')}</Button></div>
              </form>
            </Section>
          </div>
        )}
      </Loaded>
      <ConfirmDialog open={renewing} onClose={() => setRenewing(false)} danger={false} title={t('schoolPage.renew')} body={t('schoolPage.renewBody')} confirm={t('schoolPage.renew')} busy={renew.isPending} onConfirm={() => renew.mutate({ path: '/admin/school/join-code' })} />
    </div>
  );
}

interface AuditEntry { id: string; action: string; detail: Record<string, unknown> | null; createdAt: string; actor: { fullName: string; role: Role } | null }
export function ActivityPage() {
  const { t, time, has } = useI18n();
  const [page, setPage] = useState(1);
  /** The part of an entry a person can use: a title, a term, or the new state in words. */
  const readable = (detail: AuditEntry['detail']) => {
    const plain = detail?.title ?? detail?.term;
    if (plain) return String(plain);
    const state = detail?.to ?? detail?.role;
    const key = ['role', 'users.status', 'reviews.status', 'sub.status'].map((group) => `${group}.${String(state)}`).find(has);
    return key ? t(key as TextKey) : null;
  };
  const query = useApi<{ entries: AuditEntry[]; pages: number }>(`/admin/audit?page=${page}`, { placeholderData: (previous) => previous });
  return (
    <>
      <PageHeader title={t('activityLog.title')}>{t('activityLog.intro')}</PageHeader>
      <Loaded query={query}>
        {({ entries, pages }) => (
          <>
            <Table caption={t('activityLog.title')} head={[t('common.date'), t('activityLog.who'), t('activityLog.what')]}>
              {entries.map((e) => {
                const key = `audit.${e.action}`;
                const detail = readable(e.detail);
                return <tr key={e.id}><td className="whitespace-nowrap">{time(e.createdAt)}</td><td>{e.actor?.fullName ?? t('activityLog.system')}</td><td>{has(key) ? t(key) : e.action}{detail && <span className="block text-sm text-muted">{detail}</span>}</td></tr>;
              })}
            </Table>
            <Pager page={page} pages={pages} onPage={setPage} />
          </>
        )}
      </Loaded>
    </>
  );
}

export function SchoolReportPage() {
  const { t, language, percent, date } = useI18n();
  const query = useApi<{ report: SchoolReport }>('/reports/school');
  const terms = useApi<{ terms: { term: string; students: number; publishedAt: string }[] }>('/reports/terms');
  const download = useDownload();
  const [term, setTerm] = useState<string | null>(null);
  const publish = useAction({ silent: true, done: t('schoolReport.published') });
  return (
    <>
      <PageHeader title={t('schoolReport.title')} actions={
        <><Button variant="outline" icon={Download} onClick={() => download.mutate('/reports/school.csv')}>{t('schoolReport.csv')}</Button><Button variant="outline" icon={Download} onClick={() => download.mutate(`/reports/school.pdf?lang=${language}`)}>{t('common.downloadPdf')}</Button></>
      } />
      <Loaded query={query}>
        {({ report: { totals, courses } }) => (
          <div className="space-y-9">
            <StatStrip items={[{ label: t('admin.students'), value: totals.students }, { label: t('admin.teachers'), value: totals.teachers }, { label: t('admin.activeCourses'), value: totals.activeCourses }, { label: t('admin.average'), value: totals.average, percent: true }, { label: t('admin.atRisk'), value: totals.atRisk, alert: true }]} />
            <Insights path="/insights/school" />
            <Section title={t('nav.courses')}>
              <Table caption={t('nav.courses')} head={[t('common.course'), t('common.teacher'), t('admin.students'), t('schoolReport.publishedWork'), t('common.average'), t('admin.atRisk')]}>
                {courses.map((c) => <tr key={c.id}><td><Link to={`/app/courses/${c.id}?tab=results`} className="font-semibold text-navy hover:underline">{c.title}</Link><br /><span className="text-sm text-muted">{t('common.form', { form: c.form })}</span></td><td>{c.teacher}</td><td className="tabular-nums">{c.students}</td><td className="tabular-nums">{c.assignments}</td><td className="tabular-nums">{percent(c.average)}</td><td className="tabular-nums">{c.atRisk}</td></tr>)}
              </Table>
            </Section>
            <Section title={t('schoolReport.terms')}>
              <Panel>
                <p className="mb-4 max-w-2xl">{t('schoolReport.termsBody')}</p>
                <form className="flex flex-wrap items-end gap-3" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setTerm(String(new FormData(e.currentTarget).get('term')).trim()); }}>
                  <Input name="term" label={t('schoolReport.term')} minLength={3} maxLength={40} defaultValue={`Term 2, ${new Date().getFullYear()}`} wrapper="w-full sm:w-64" /><Button type="submit" busy={publish.isPending}>{t('schoolReport.publish')}</Button>
                </form>
                <div className="mt-4"><FormError error={publish.error} /></div>
                <ConfirmDialog open={term !== null} onClose={() => setTerm(null)} danger={false} busy={publish.isPending} title={t('schoolReport.confirmTitle', { term: term ?? '' })} body={t('schoolReport.confirmBody')} confirm={t('schoolReport.publish')} onConfirm={() => publish.mutate({ path: '/reports/term', body: { term } }, { onSettled: () => setTerm(null) })} />
                {!!terms.data?.terms.length && <ul className="mt-5 divide-y divide-line border-t border-line">{terms.data.terms.map((x) => <li key={x.term} className="flex justify-between gap-4 py-3"><span className="font-semibold text-navy">{x.term}</span><span className="text-[15px] text-muted">{t('report.published', { date: date(x.publishedAt) })}</span></li>)}</ul>}
              </Panel>
            </Section>
          </div>
        )}
      </Loaded>
    </>
  );
}

interface PlatformSchool { id: string; name: string; region: string; code: string; status: 'ACTIVE' | 'SUSPENDED'; students: number; teachers: number; courses: number; premium: boolean; premiumUntil: string | null }
export function PlatformSchoolsPage() {
  const { t, date } = useI18n();
  const me = useUser();
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search);
  const query = useApi<{ schools: PlatformSchool[] }>(`/platform/schools?${new URLSearchParams({ search: term })}`, { placeholderData: (previous) => previous });
  const [suspending, setSuspending] = useState<PlatformSchool | null>(null);
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState<{ name: string; value: string } | null>(null);
  const reset = useAction<{ temporaryPassword: string }>({ silent: true, onSuccess: ({ temporaryPassword }, { body }) => { setResetting(false); setPassword({ name: (body as { email: string }).email, value: temporaryPassword }); } });
  const change = useAction({ done: t('platform.changed'), onSuccess: () => setSuspending(null) });
  const set = (school: PlatformSchool, status: string) => change.mutate({ method: 'patch', path: `/platform/schools/${school.id}/status`, body: { status } });
  return (
    <>
      <PageHeader title={t('platform.title')} actions={<Button variant="outline" onClick={() => setResetting(true)}>{t('users.resetPassword')}</Button>}>{t('platform.intro')}</PageHeader>
      <label className="relative mb-5 block max-w-md"><span className="sr-only">{t('platform.search')}</span><Search className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" className="field !pl-10" placeholder={t('platform.search')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <Loaded query={query}>
        {({ schools }) => schools.length === 0 ? <EmptyState title={t('users.none')} body={t('users.noneBody')} /> : (
          <Table caption={t('platform.title')} head={[t('common.name'), t('admin.students'), t('admin.teachers'), t('nav.courses'), t('sub.title'), t('common.status'), t('common.actions')]}>
            {schools.map((s) => (
              <tr key={s.id}>
                <td><span className="font-semibold text-navy">{s.name}</span><br /><span className="text-sm text-muted">{s.region}, {s.code}</span></td><td className="tabular-nums">{s.students}</td><td className="tabular-nums">{s.teachers}</td><td className="tabular-nums">{s.courses}</td>
                <td>{s.premium && s.premiumUntil ? <Badge tone="teal">{t('platform.premium', { date: date(s.premiumUntil) })}</Badge> : <Badge>{t('platform.basic')}</Badge>}</td>
                <td><Badge tone={statusTone[s.status]}>{t(`users.status.${s.status}`)}</Badge></td>
                <td>{s.id !== me.school?.id && (s.status === 'ACTIVE' ? <Button small variant="dangerQuiet" onClick={() => setSuspending(s)}>{t('users.suspend')}</Button> : <Button small variant="outline" onClick={() => set(s, 'ACTIVE')}>{t('users.reactivate')}</Button>)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Loaded>
      <ConfirmDialog open={!!suspending} onClose={() => setSuspending(null)} title={t('platform.suspendTitle', { name: suspending?.name ?? '' })} body={t('platform.suspendBody')} confirm={t('users.suspend')} busy={change.isPending} onConfirm={() => suspending && set(suspending, 'SUSPENDED')} />
      <Dialog open={resetting} onClose={() => setResetting(false)} title={t('users.resetPassword')} description={t('platform.resetBody')}>
        <form className="space-y-4.5" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); reset.mutate({ path: '/platform/reset-password', body: { email: String(new FormData(e.currentTarget).get('email')).trim() } }); }}>
          <FormError error={reset.error} />
          <Input name="email" type="email" label={t('field.email')} />
          <FormButtons onCancel={() => setResetting(false)}><Button type="submit" busy={reset.isPending}>{t('users.resetPassword')}</Button></FormButtons>
        </form>
      </Dialog>
      <TemporaryPassword password={password} onClose={() => setPassword(null)} />
    </>
  );
}
