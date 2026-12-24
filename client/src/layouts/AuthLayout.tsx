import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo, Pindo } from '@/components/Kanga';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { usePageTitle } from '@/hooks/usePage';
import { useI18n } from '@/i18n';

export function AuthLayout({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  const { t, language } = useI18n();
  usePageTitle(title);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="on-navy relative hidden bg-navy lg:block">
        <div className="sticky top-0 flex h-dvh flex-col justify-between p-12 pr-20">
          <Link to="/" aria-label={t('nav.home')}><Logo onNavy /></Link>
          <blockquote>
            <p lang="sw" className="font-display text-[2.75rem] leading-[1.05] font-semibold text-white">Elimu ni bahari, haina mwisho.</p>
            {language === 'EN' && <footer className="mt-4 text-lg text-white/75">Education is an ocean, it has no end.</footer>}
          </blockquote>
          <p className="max-w-xs text-white/75">{t('auth.aside')}</p>
          <Pindo vertical className="absolute inset-y-0 right-0" />
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <Pindo className="lg:hidden" />
        <div className="flex items-center justify-between px-5 py-4 sm:px-10">
          <Link to="/" className="lg:invisible" aria-label={t('nav.home')}><Logo /></Link>
          <LanguageSwitch />
        </div>
        <main className={`mx-auto w-full flex-1 px-5 pt-6 pb-14 sm:px-10 lg:pt-[8vh] ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
          <h1 className="text-3xl">{title}</h1>
          {intro && <div className="mt-2 text-muted">{intro}</div>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
