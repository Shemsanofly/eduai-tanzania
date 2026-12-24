import * as Radix from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Menu as MenuIcon, UserRound, X } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { Logo, Pindo } from '@/components/Kanga';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { NotificationBell } from '@/components/NotificationBell';
import { Skeleton } from '@/components/ui';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useReturnFocus } from '@/hooks/usePage';
import { useI18n } from '@/i18n';
import { navigationFor } from '@/routes/navigation';

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const user = useUser();
  return (
    <div className="on-navy flex h-full bg-navy">
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to="/app" onClick={onNavigate} className="px-5 pt-6 pb-7" aria-label={t('nav.home')}><Logo onNavy /></Link>
        <nav aria-label={t('nav.menu')} className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {navigationFor(user).map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/app'} onClick={onNavigate} className="relative flex min-h-11 items-center gap-3 rounded-md px-3 text-[15px] font-medium text-white/80 transition-colors hover:bg-white/8 hover:text-white aria-[current=page]:text-white">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId={onNavigate ? 'nav-mobile' : 'nav'} className="absolute inset-0 rounded-md bg-teal" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
                  <Icon className="relative size-5 shrink-0" aria-hidden /><span className="relative">{t(label)}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        {user.school && <p className="px-6 py-5 text-sm text-white/70">{user.school.name}<br />{user.school.region}</p>}
      </div>
      <Pindo vertical className="shrink-0" />
    </div>
  );
}

export function AppLayout() {
  const { t } = useI18n();
  const user = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const [menuOpen, setMenuOpen] = useState(false);
  const returnFocus = useReturnFocus(menuOpen);
  // Moving between two conversations is not a new page.
  const page = pathname.split('/').slice(0, 3).join('/') + (pathname.includes('/messages') ? '' : pathname);
  // The braces matter: newer browsers return a promise from scrollTo, and React would call it as a clean-up.
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  const initials = user.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('');

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-[80] rounded-md bg-navy px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t('common.skip')}</a>
      <aside className="sticky top-0 hidden h-dvh lg:block"><SideNav /></aside>
      <Radix.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <AnimatePresence>
          {menuOpen && (
            <Radix.Portal forceMount>
              <Radix.Overlay asChild forceMount><motion.div className="fixed inset-0 z-50 bg-navy/55 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} /></Radix.Overlay>
              <Radix.Content asChild forceMount onCloseAutoFocus={returnFocus} aria-describedby={undefined}>
                <motion.div className="fixed inset-y-0 left-0 z-50 w-[min(19rem,86vw)] lg:hidden" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.24, ease: 'easeOut' }}>
                  <Radix.Title className="sr-only">{t('nav.menu')}</Radix.Title>
                  <SideNav onNavigate={() => setMenuOpen(false)} />
                  <Radix.Close className="on-navy absolute top-5 right-8 rounded-md p-2 text-white hover:bg-white/10" aria-label={t('common.close')}><X className="size-5" /></Radix.Close>
                </motion.div>
              </Radix.Content>
            </Radix.Portal>
          )}
        </AnimatePresence>
      </Radix.Root>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-paper px-3 sm:px-6 lg:px-9">
          <button type="button" onClick={() => setMenuOpen(true)} className="rounded-md p-2.5 text-navy hover:bg-sand lg:hidden" aria-label={t('nav.menu')}><MenuIcon className="size-5.5" /></button>
          <div className="flex-1" />
          <LanguageSwitch />
          <NotificationBell />
          <Menu.Root modal={false}>
            <Menu.Trigger className="flex items-center gap-2 rounded-md p-1.5 hover:bg-sand" aria-label={t('nav.account', { name: user.fullName })}>
              <span className="grid size-8 place-items-center rounded-md bg-marigold text-sm font-bold text-navy" aria-hidden>{initials}</span>
              <span className="hidden text-left text-[15px] leading-tight sm:block"><span className="font-semibold text-navy">{user.fullName}</span><br /><span className="text-[13px] text-muted">{t(`role.${user.role}`)}</span></span>
              <ChevronDown className="hidden size-4 text-muted sm:block" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content align="end" sideOffset={8} className="z-40 min-w-48 rounded-lg border border-line bg-white p-1.5 shadow-xl [&>*]:flex [&>*]:cursor-pointer [&>*]:items-center [&>*]:gap-2.5 [&>*]:rounded-md [&>*]:px-3 [&>*]:py-2.5 [&>*]:text-[15px] [&>*]:outline-none [&>*]:data-highlighted:bg-sand">
                <Menu.Item onSelect={() => void navigate('/app/profile')}><UserRound className="size-4.5 text-muted" aria-hidden />{t('nav.profile')}</Menu.Item>
                <Menu.Item onSelect={() => void signOut()}><LogOut className="size-4.5 text-muted" aria-hidden />{t('nav.logout')}</Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-9 lg:py-9">
          <Suspense fallback={<div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64" /></div>}>
            <motion.div key={page} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>{outlet}</motion.div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
