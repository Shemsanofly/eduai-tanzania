import { CheckCheck, Copy, MessageSquareText } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNotifications, useOpenNotice } from '@/components/NotificationBell';
import { Button, EmptyState, FormError, Input, PasswordInput, Loaded, PageHeader, Panel, Rows, Section, Select, TagInput } from '@/components/ui';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAction } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { User } from '@/services/types';

export function CodeValue({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  const toast = useToast();
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-2"><code className="font-sans text-lg font-semibold tracking-wide text-navy">{value}</code>
        <button type="button" className="rounded p-1.5 text-muted hover:bg-sand hover:text-navy" aria-label={`${t('common.copy')}: ${label}`} onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success(t('common.copied')), toast.failure)}><Copy className="size-4" /></button>
      </dd>
    </div>
  );
}

export function ProfilePage() {
  const { t } = useI18n();
  const user = useUser();
  const { setUser } = useAuth();
  const [tags, setTags] = useState(user.student?.interests ?? user.teacher?.subjects ?? []);
  const save = useAction<{ user: User }>({ silent: true, done: t('profile.saved'), onSuccess: (data) => setUser(data.user) });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({ method: 'patch', path: '/auth/me', body: { ...Object.fromEntries(new FormData(event.currentTarget)), ...(user.student ? { interests: tags } : user.teacher ? { subjects: tags } : {}) } });
  };
  return (
    <div className="mx-auto max-w-3xl space-y-9">
      <PageHeader title={t('profile.title')}>{t(`role.${user.role}`)}{user.school && `, ${user.school.name}`}</PageHeader>
      {user.student && user.school && (
        <Section title={t('profile.linkTitle')}>
          <Panel><p className="mb-4">{t('profile.linkBody')}</p><dl className="flex flex-wrap gap-x-10 gap-y-4"><CodeValue label={t('profile.schoolCode')} value={user.school.code} /><CodeValue label={t('field.regNo')} value={user.student.regNo} /><CodeValue label={t('profile.parentCode')} value={user.student.linkCode} /></dl></Panel>
        </Section>
      )}
      <Section title={t('profile.details')}>
        <form onSubmit={submit} className="panel grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <Input name="fullName" label={t('field.fullName')} defaultValue={user.fullName} minLength={2} autoComplete="name" />
          <Input label={t('field.email')} defaultValue={user.email} disabled hint={t(user.school ? 'profile.emailFixed' : 'profile.emailFixedParent')} />
          <Input name="phone" type="tel" label={t('auth.phone')} optional defaultValue={user.phone ?? ''} placeholder="0754 123 456" autoComplete="tel" />
          <Select key={user.language} name="language" label={t('common.language')} defaultValue={user.language}><option value="EN">{t('language.EN')}</option><option value="SW">{t('language.SW')}</option></Select>
          {user.schoolAdmin && <Input name="position" label={t('auth.position')} defaultValue={user.schoolAdmin.position} />}
          {(user.student || user.teacher) && <TagInput wrapper="sm:col-span-2" optional={!!user.student} label={t(user.student ? 'auth.interests' : 'auth.subjects')} hint={user.student ? t('auth.interestsHint') : undefined} value={tags} onChange={setTags} />}
          <div className="space-y-4 sm:col-span-2"><FormError error={save.error} /><Button type="submit" busy={save.isPending}>{t('common.save')}</Button></div>
        </form>
      </Section>
      <Section title={t('profile.passwordTitle')}><PasswordForm /></Section>
    </div>
  );
}
function PasswordForm() {
  const { t } = useI18n();
  const [round, setRound] = useState(0);
  const change = useAction({ silent: true, done: t('profile.passwordChanged'), onSuccess: () => setRound((r) => r + 1) });
  return (
    <form key={round} className="panel grid gap-5 p-5 sm:grid-cols-2 sm:p-6" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); change.mutate({ path: '/auth/change-password', body: Object.fromEntries(new FormData(e.currentTarget)) }); }}>
      <PasswordInput name="currentPassword" label={t('profile.currentPassword')} autoComplete="current-password" />
      <PasswordInput name="newPassword" label={t('profile.newPassword')} hint={t('auth.passwordHint')} minLength={8} autoComplete="new-password" />
      <div className="space-y-4 sm:col-span-2"><FormError error={change.error} /><div className="flex flex-wrap items-center gap-4"><Button type="submit" variant="outline" busy={change.isPending}>{t('profile.changePassword')}</Button><span className="text-sm text-muted">{t('profile.passwordNote')}</span></div></div>
    </form>
  );
}

export function NotificationsPage() {
  const { t, pick, time } = useI18n();
  const query = useNotifications();
  const open = useOpenNotice();
  const readAll = useAction();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('notifications.title')} actions={!!query.data?.unread && <Button variant="outline" icon={CheckCheck} busy={readAll.isPending} onClick={() => readAll.mutate({ path: '/notifications/read-all' })}>{t('notifications.readAll')}</Button>} />
      <Loaded query={query}>
        {({ notifications }) => notifications.length ? (
          <Rows>
            {notifications.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full gap-3.5 px-5 py-4 text-left hover:bg-brand-wash/50 focus-visible:-outline-offset-2">
                  <span className={`mt-2 size-2.5 shrink-0 rounded-full ${n.readAt ? 'bg-line' : 'bg-brand'}`} aria-hidden />
                  <span className="min-w-0"><span className={`block ${n.readAt ? '' : 'font-semibold text-navy'}`}>{pick(n.titleEn, n.titleSw)}</span><span className="block text-[15px] text-muted">{pick(n.bodyEn, n.bodySw)}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-4 text-[13px] text-muted">{time(n.createdAt)}{n.smsStatus !== 'NOT_REQUESTED' && <span className="inline-flex items-center gap-1.5"><MessageSquareText className="size-3.5" aria-hidden />{t(n.smsStatus === 'SIMULATED' ? 'notifications.smsSimulated' : n.smsStatus === 'SENT' ? 'notifications.smsSent' : 'notifications.smsFailed')}</span>}</span>
                  </span>
                </button>
              </li>
            ))}
          </Rows>
        ) : <EmptyState title={t('notifications.empty')} body={t('notifications.emptyBody')} />}
      </Loaded>
    </div>
  );
}
