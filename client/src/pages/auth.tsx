import { useMutation } from '@tanstack/react-query';
import { Building2, CircleCheck, GraduationCap, Presentation, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, ButtonLink, FormError, Input, PasswordInput, Select, TagInput } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/i18n';
import { AuthLayout } from '@/layouts/AuthLayout';
import { api, type SessionPayload } from '@/services/api';

const values = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  // Empty optional fields are left out, so the server does not read them as answers.
  return Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value !== '')) as Record<string, string>;
};

export function LoginPage() {
  const { t } = useI18n();
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const left = useLocation().state as { from?: string; by?: string | null } | null;
  // Somebody else's page may not exist for this person, so only its own reader goes back to it.
  const pageOf = (id: string) => (left?.from && (!left.by || left.by === id) ? left.from : '/app');
  const login = useMutation({
    mutationFn: async (body: Record<string, string>) => (await api.post<SessionPayload>('/auth/login', body)).data,
    onSuccess: (session) => { signIn(session); void navigate(pageOf(session.user.id), { replace: true }); },
  });
  if (user) return <Navigate to={pageOf(user.id)} replace />;
  return (
    <AuthLayout title={t('auth.loginTitle')} intro={<>{t('auth.noAccount')} <Link to="/register" className="font-semibold text-brand-dark underline underline-offset-2">{t('auth.register')}</Link></>}>
      <form className="space-y-5" onSubmit={(e) => login.mutate(values(e))}>
        <FormError error={login.error} />
        <Input name="email" type="email" label={t('field.email')} autoComplete="email" autoFocus />
        <PasswordInput name="password" label={t('auth.password')} autoComplete="current-password" />
        <Button type="submit" busy={login.isPending} className="w-full">{t('auth.login')}</Button>
        <p className="text-sm text-muted">{t('auth.forgot')}</p>
      </form>
    </AuthLayout>
  );
}

const kinds = [
  { id: 'student', icon: GraduationCap }, { id: 'teacher', icon: Presentation }, { id: 'parent', icon: Users }, { id: 'school', icon: Building2 },
] as const;
type Kind = (typeof kinds)[number]['id'];

export function RegisterPage() {
  const { t, language } = useI18n();
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const kind = kinds.find((k) => k.id === params.get('as'))?.id ?? 'student';
  const [tags, setTags] = useState<string[]>([]);
  const [noSubject, setNoSubject] = useState(false);
  const register = useMutation({
    mutationFn: async (body: object) => (await api.post<SessionPayload | { status: 'PENDING' }>(`/auth/register/${kind}`, body)).data,
    onSuccess: (result) => {
      if ('accessToken' in result) { signIn(result); void navigate('/app', { replace: true }); }
    },
  });
  if (user) return <Navigate to="/app" replace />;
  if (register.data && 'status' in register.data) {
    return (
      <AuthLayout title={t('auth.pendingTitle')}>
        <CircleCheck className="mb-4 size-10 text-brand" aria-hidden />
        <p className="mb-6 text-lg">{t('auth.pendingBody')}</p>
        <ButtonLink to="/login" variant="outline">{t('auth.toLogin')}</ButtonLink>
      </AuthLayout>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const { kind: _kind, ...body } = values(event);
    if (kind === 'teacher' && !tags.length) { setNoSubject(true); return; }
    register.mutate({ ...body, language, ...(kind === 'student' ? { interests: tags } : kind === 'teacher' ? { subjects: tags } : {}) });
  };
  const choose = (next: Kind) => { register.reset(); setTags([]); setNoSubject(false); setParams({ as: next }, { replace: true }); };

  return (
    <AuthLayout wide title={t('auth.registerTitle')} intro={<>{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-brand-dark underline underline-offset-2">{t('auth.login')}</Link></>}>
      <form onSubmit={submit}>
        <fieldset className="mb-7">
          <legend className="mb-2 text-sm font-semibold">{t('auth.iAm')}</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {kinds.map(({ id, icon: Icon }) => (
              <label key={id} className="flex cursor-pointer flex-col items-start gap-2 rounded-lg border border-edge bg-white p-3.5 text-[15px] font-semibold text-navy transition-colors hover:border-navy has-checked:border-brand has-checked:bg-brand-wash has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                <input type="radio" name="kind" className="sr-only" checked={kind === id} onChange={() => choose(id)} />
                <Icon className="size-5.5 text-brand" aria-hidden />{t(`auth.kind.${id}`)}
              </label>
            ))}
          </div>
          <p className="mt-3 text-[15px] text-muted">{t(`auth.about.${kind}`)}</p>
        </fieldset>
        <div key={kind} className="grid gap-5 sm:grid-cols-2">
          {kind === 'school' && (
            <>
              <Input name="schoolName" label={t('auth.schoolName')} wrapper="sm:col-span-2" minLength={3} />
              <Input name="region" label={t('auth.region')} /><Input name="district" label={t('auth.district')} optional />
            </>
          )}
          {(kind === 'student' || kind === 'teacher') && <Input name="joinCode" label={t('auth.joinCode')} hint={t('auth.joinCodeHint')} wrapper="sm:col-span-2" className="uppercase placeholder:normal-case" autoComplete="off" />}
          <Input name="fullName" label={t('field.fullName')} autoComplete="name" minLength={2} wrapper="sm:col-span-2" />
          {kind === 'student' && (
            <>
              <Input name="regNo" label={t('field.regNo')} autoComplete="off" />
              <Select name="form" label={t('common.formLabel')}>{[1, 2, 3, 4, 5, 6].map((form) => <option key={form} value={form}>{t('common.form', { form })}</option>)}</Select>
            </>
          )}
          {kind === 'school' && <Input name="position" label={t('auth.position')} />}
          <Input name="phone" type="tel" label={t('auth.phone')} optional={kind === 'student' || kind === 'teacher'} autoComplete="tel" placeholder="0754 123 456" />
          <Input name="email" type="email" label={t('field.email')} autoComplete="email" />
          <PasswordInput name="password" label={t('auth.password')} hint={t('auth.passwordHint')} minLength={8} autoComplete="new-password" />
          {kind === 'student' && <TagInput label={t('auth.interests')} hint={t('auth.interestsHint')} optional wrapper="sm:col-span-2" value={tags} onChange={setTags} />}
          {kind === 'teacher' && <TagInput label={t('auth.subjects')} wrapper="sm:col-span-2" value={tags} onChange={(next) => { setTags(next); setNoSubject(false); }} />}
        </div>
        <div className="mt-6 space-y-5">
          <FormError error={register.error} />
          {noSubject && <p role="alert" className="rounded-md bg-brick-wash px-3.5 py-3 text-[15px] text-brick-ink">{t('auth.needSubject')}</p>}
          <Button type="submit" busy={register.isPending} className="w-full sm:w-auto">{t('auth.create')}</Button>
        </div>
      </form>
    </AuthLayout>
  );
}
