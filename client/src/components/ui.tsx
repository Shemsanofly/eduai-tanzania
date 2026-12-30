import { motion } from 'framer-motion';
import { Eye, EyeOff, LoaderCircle, Lock, RotateCw, TrendingDown, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useId, useState, type ButtonHTMLAttributes, type ComponentProps, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { Diamonds, KangaMotif } from '@/components/Kanga';
import { useUser } from '@/contexts/AuthContext';
import { useHeadingFocus, usePageTitle } from '@/hooks/usePage';
import { useI18n } from '@/i18n';
import { errorText } from '@/services/error-text';
import type { Risk } from '@/services/types';

// ───────────── Buttons ─────────────
const variants = {
  primary: 'bg-navy-soft text-white hover:bg-navy',
  accent: 'bg-accent text-navy hover:bg-accent-soft',
  outline: 'border border-edge bg-white text-navy hover:border-navy-soft hover:bg-brand-wash/60',
  quiet: 'text-brand-dark hover:bg-brand-wash',
  danger: 'bg-brick text-white hover:bg-brick-ink',
  dangerQuiet: 'text-brick hover:bg-brick-wash',
};
type Variant = keyof typeof variants;
const shape = (variant: Variant, small?: boolean) =>
  `inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-55 disabled:active:scale-100 ${small ? 'min-h-9 px-3 py-1.5 text-sm' : 'min-h-11 px-4.5 py-2.5 text-[15px]'} ${variants[variant]}`;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  small?: boolean;
  busy?: boolean;
  icon?: LucideIcon;
}
export function Button({ variant = 'primary', small, busy, icon: Icon, children, className = '', disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={`${shape(variant, small)} ${className}`} {...rest}>
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  );
}
export function ButtonLink({ variant = 'primary', small, icon: Icon, children, className = '', ...rest }: ComponentProps<typeof Link> & { variant?: Variant; small?: boolean; icon?: LucideIcon }) {
  return (
    <Link className={`${shape(variant, small)} ${className}`} {...rest}>
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </Link>
  );
}

// ───────────── Forms ─────────────
interface Labelled {
  label: string;
  hint?: string;
  optional?: boolean;
  wrapper?: string;
}
function Field({ id, label, hint, optional, wrapper = '', children }: Labelled & { id: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={wrapper}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
        {label} {optional && <span className="font-normal text-muted">({t('common.optional')})</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
export function Input({ label, hint, optional, wrapper, className = '', ...rest }: Labelled & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, optional, wrapper }}>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} required={!optional} className={`field ${className}`} {...rest} />
    </Field>
  );
}
/** Hidden at first, because others may be looking. The eye shows it, so a long password can be checked on a small keyboard. */
export function PasswordInput({ label, hint, wrapper, ...rest }: Omit<Labelled, 'optional'> & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const id = useId();
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field {...{ id, label, hint, wrapper }}>
      <div className="relative">
        <input id={id} type={shown ? 'text' : 'password'} aria-describedby={hint ? `${id}-hint` : undefined} required autoCapitalize="none" autoCorrect="off" spellCheck={false} className="field pr-12" {...rest} />
        <button type="button" aria-controls={id} aria-label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')} title={t(shown ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-muted transition-colors hover:text-brand-dark">
          <Icon className="size-5" aria-hidden />
        </button>
      </div>
    </Field>
  );
}
export function TextArea({ label, hint, optional, wrapper, className = '', ...rest }: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, optional, wrapper }}>
      <textarea id={id} rows={4} aria-describedby={hint ? `${id}-hint` : undefined} required={!optional} className={`field leading-relaxed ${className}`} {...rest} />
    </Field>
  );
}
export function Select({ label, hint, optional, wrapper, children, className = '', ...rest }: Labelled & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, optional, wrapper }}>
      <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} required={!optional} className={`field ${className}`} {...rest}>{children}</select>
    </Field>
  );
}
/** A list of short texts such as subjects or topics. Enter or comma adds one. */
export function TagInput({ label, hint, optional, wrapper, value, onChange }: Labelled & { value: string[]; onChange: (value: string[]) => void }) {
  const id = useId();
  const { t } = useI18n();
  const [draft, setDraft] = useState('');
  const add = () => {
    const tag = draft.trim();
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft('');
  };
  return (
    <Field {...{ id, label, hint, optional, wrapper }}>
      <div className="field flex flex-wrap gap-1.5 !py-1.5 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded bg-brand-wash py-1 pr-1 pl-2.5 text-sm text-brand-dark">
            {tag}
            <button type="button" className="rounded px-1 hover:bg-brand/15" aria-label={t('common.remove', { name: tag })} onClick={() => onChange(value.filter((v) => v !== tag))}>×</button>
          </span>
        ))}
        <input id={id} value={draft} placeholder={value.length ? '' : t('common.addTag')} className="min-w-28 flex-1 bg-transparent py-1 outline-none placeholder:text-[#5f6b82]"
          onChange={(e) => setDraft(e.target.value)} onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
            if (e.key === 'Backspace' && !draft) onChange(value.slice(0, -1));
          }} />
      </div>
    </Field>
  );
}
/** Keeps what is typed, so the field can be empty for a moment without turning into "0". */
export function NumberInput({ value, onChange, ...rest }: Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> & { value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(String(value));
  return <Input type="number" {...rest} value={text} onChange={(e) => { setText(e.target.value); onChange(Number(e.target.value)); }} />;
}
export function FormError({ error }: { error: unknown }) {
  const i18n = useI18n();
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md bg-brick-wash px-3.5 py-3 text-[15px] text-brick-ink">
      <TriangleAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden /> <span>{errorText(error, i18n)}</span>
    </p>
  );
}

// ───────────── Structure ─────────────
/** `hero` is for the first page after sign-in, where the greeting says what to do next. */
export function PageHeader({ title, children, actions, hero }: { title: string; children?: ReactNode; actions?: ReactNode; hero?: boolean }) {
  usePageTitle(title);
  useHeadingFocus();
  if (hero) {
    return (
      <header className="on-navy ocean relative mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 overflow-hidden rounded-xl px-6 py-8 shadow-lift sm:px-9 sm:py-10">
        <Diamonds className="absolute -top-24 -right-36 w-72 sm:-top-16 sm:-right-14" />
        <div className="relative min-w-0">
          <h1 tabIndex={-1} className="display text-4xl text-white outline-none sm:text-[2.75rem]">{title}</h1>
          {children && <div className="mt-2.5 max-w-xl text-white/80">{children}</div>}
        </div>
        {actions && <div className="relative flex flex-wrap gap-2.5">{actions}</div>}
      </header>
    );
  }
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 tabIndex={-1} className="display text-[1.9rem] outline-none sm:text-[2.35rem]">{title}</h1>
        {children && <div className="mt-1.5 max-w-2xl text-[15px] text-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  );
}
export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Panel({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`panel p-5 ${className}`}>{children}</div>;
}
/** Rows divided by hairlines inside one panel. */
export function Rows({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`panel divide-y divide-line overflow-hidden ${className}`}>{children}</ul>;
}
export function Table({ head, children, caption }: { head: string[]; children: ReactNode; caption: string }) {
  return (
    <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[36rem] border-collapse text-left text-[15px]">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className="border-b border-line bg-sand/50">{head.map((h) => <th key={h} scope="col" className="px-4 py-3 text-sm font-semibold text-muted">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">{children}</tbody>
      </table>
    </div>
  );
}
/** Key figures as one strip, so they read as a sentence about the day instead of a wall of cards. */
export function StatStrip({ items }: { items: { label: string; value: number | null; percent?: boolean; to?: string; alert?: boolean }[] }) {
  return (
    <dl className={`panel grid grid-cols-2 overflow-hidden lg:flex ${items.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
      {items.map(({ label, value, percent, to, alert }) => {
        const body = (
          <>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`numeral mt-1 text-[1.9rem] leading-none font-bold ${alert && value ? 'text-brick' : 'text-navy'}`}><AnimatedNumber value={value} />{percent && value !== null && '%'}</dd>
          </>
        );
        const box = '-mt-px -ml-px flex flex-1 flex-col justify-between border-t border-l border-line px-5 py-4.5';
        return to ? <Link key={label} to={to} className={`${box} transition-colors hover:bg-brand-wash/60 focus-visible:-outline-offset-2`}>{body}</Link> : <div key={label} className={box}>{body}</div>;
      })}
    </dl>
  );
}
function AnimatedNumber({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">-</span>;
  const shown = Math.round(value).toLocaleString('en-US');
  return <motion.span key={shown} className="inline-block" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}>{shown}</motion.span>;
}

// ───────────── Small signals ─────────────
const tones = { blue: 'bg-brand-wash text-brand-dark', amber: 'bg-marigold-wash text-marigold-ink', brick: 'bg-brick-wash text-brick-ink', plain: 'bg-sand text-ink' };
export type Tone = keyof typeof tones;
export function Badge({ tone = 'plain', icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ${tones[tone]}`}>{Icon && <Icon className="size-3.5" aria-hidden />}{children}</span>;
}
export function RiskBadge({ level }: { level: Risk }) {
  const { t } = useI18n();
  return <Badge tone={level === 'HIGH' ? 'brick' : level === 'MEDIUM' ? 'amber' : level === 'LOW' ? 'blue' : 'plain'} icon={level === 'HIGH' ? TriangleAlert : undefined}>{t(`risk.${level}`)}</Badge>;
}
export function Trend({ value }: { value: number | null }) {
  const { t } = useI18n();
  if (value === null) return null;
  const points = Math.abs(Math.round(value));
  if (points < 3) return <span className="text-sm text-muted">{t('trend.flat')}</span>;
  const Icon = value > 0 ? TrendingUp : TrendingDown;
  return <span className={`inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap ${value > 0 ? 'text-brand-dark' : 'text-brick'}`}><Icon className="size-4" aria-hidden />{t(value > 0 ? 'trend.up' : 'trend.down', { points })}</span>;
}
export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 overflow-hidden rounded-full bg-sand">
      <motion.div className="h-full origin-left rounded-full bg-chart" style={{ width: `${value}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, ease: 'easeOut' }} />
    </div>
  );
}

// ───────────── States ─────────────
export function EmptyState({ title, body, action, saying }: { title: string; body?: string; action?: ReactNode; saying?: string }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-10 text-center">
      <KangaMotif className="mb-4 w-24" />
      {saying && <p className="display mb-3 text-lg text-brand-dark italic" lang="sw">{saying}</p>}
      <h3 className="text-lg">{title}</h3>
      {body && <p className="mt-1.5 max-w-md text-[15px] text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-sand ${className}`} />;
}
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const i18n = useI18n();
  return (
    <div role="alert" className="panel flex flex-col items-center px-6 py-10 text-center">
      <TriangleAlert className="mb-3 size-8 text-brick" aria-hidden />
      <h3 className="text-lg">{i18n.t('common.loadFailed')}</h3>
      <p className="mt-1.5 mb-5 max-w-md text-[15px] text-muted">{errorText(error, i18n)}</p>
      <Button variant="outline" icon={RotateCw} onClick={retry}>{i18n.t('common.tryAgain')}</Button>
    </div>
  );
}
/** Shows a loading, error or ready state for one request. */
export function Loaded<T>({ query, children, skeleton }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; skeleton?: ReactNode }) {
  const { t } = useI18n();
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return <div role="status" aria-label={t('common.loading')}>{skeleton ?? <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>}</div>;
}
export function PremiumNotice() {
  const { t } = useI18n();
  const { role } = useUser();
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-accent/60 bg-marigold-wash p-5 sm:flex-row sm:items-center">
      <Lock className="size-6 shrink-0 text-marigold-ink" aria-hidden />
      <div className="flex-1">
        <h3 className="text-lg">{t('premium.title')}</h3>
        <p className="mt-1 max-w-2xl text-[15px] text-marigold-ink">{t(role === 'SCHOOL_ADMIN' ? 'premium.admin' : role === 'TEACHER' ? 'premium.teacher' : 'premium.student')}</p>
      </div>
      {role === 'SCHOOL_ADMIN' && <ButtonLink to="/app/subscription" variant="accent">{t('premium.choosePlan')}</ButtonLink>}
    </div>
  );
}
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const { t } = useI18n();
  if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between gap-3">
      <Button small variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('common.previous')}</Button>
      <span className="text-sm text-muted">{t('common.pageOf', { page, pages })}</span>
      <Button small variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('common.next')}</Button>
    </nav>
  );
}
