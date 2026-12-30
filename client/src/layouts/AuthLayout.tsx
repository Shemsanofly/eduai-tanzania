import { Languages, ShieldCheck, Smartphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Diamonds, Logo } from '@/components/Kanga';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { usePageTitle } from '@/hooks/usePage';
import { useI18n } from '@/i18n';

export function AuthLayout({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  const { t, language } = useI18n();
  usePageTitle(title);
  const facts = [[ShieldCheck, 'auth.fact.approved'], [Languages, 'auth.fact.languages'], [Smartphone, 'auth.fact.phone']] as const;
  return (
    <div className="min-h-dvh bg-linear-to-b from-brand-wash to-paper to-70% px-3 pb-12 sm:px-6">
      <header className="mx-auto flex h-15 max-w-5xl translate-y-3 items-center justify-between rounded-full border border-line bg-white pr-2.5 pl-3 shadow-soft">
        <Link to="/" aria-label={t('nav.home')} className="rounded-full"><Logo /></Link>
        <LanguageSwitch />
      </header>
      <div className={`mx-auto mt-10 grid overflow-hidden rounded-xl bg-white shadow-lift ring-1 ring-line sm:mt-14 ${wide ? 'max-w-5xl lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]' : 'max-w-4xl lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'}`}>
        <aside className="on-navy ocean relative hidden overflow-hidden p-10 text-white lg:block">
          <blockquote>
            <p lang="sw" className="display text-[2.1rem] leading-[1.12]">Elimu ni bahari, haina mwisho.</p>
            {language === 'EN' && <footer className="mt-3 text-white/75">Education is an ocean, it has no end.</footer>}
          </blockquote>
          <Diamonds centre className="mx-auto my-9 w-52" />
          <ul className="space-y-2.5">
            {facts.map(([Icon, key]) => (
              <li key={key} className="flex items-center gap-3 rounded-md border border-white/12 bg-white/6 px-3.5 py-3 text-[15px]"><Icon className="size-5 shrink-0 text-accent" aria-hidden />{t(key)}</li>
            ))}
          </ul>
        </aside>
        <main className="min-w-0 px-5 py-8 sm:p-10">
          <h1 className="text-[1.75rem]">{title}</h1>
          {intro && <div className="mt-2 text-muted">{intro}</div>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
