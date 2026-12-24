import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BadgeCheck, ChevronDown, FlaskConical, Menu, Smartphone, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo, Pindo } from '@/components/Kanga';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { RichText } from '@/components/RichText';
import { ButtonLink } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useI18n, type TextKey } from '@/i18n';
import type { Plan } from '@/services/types';

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const anchors = [['#features', 'land.nav.features'], ['#tutor', 'land.nav.tutor'], ['#plans', 'land.nav.plans'], ['#faq', 'land.nav.faq']] as const;

export default function LandingPage() {
  const { t } = useI18n();
  return (
    <div className="overflow-x-clip">
      <a href="#main" className="sr-only z-[80] rounded-md bg-navy px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t('common.skip')}</a>
      <TopBar />
      <main id="main">
        <Hero />
        <Features />
        <StudentPart />
        <TeacherPart />
        <ParentPart />
        <TutorPart />
        <Plans />
        <Faq />
        <End />
      </main>
      <Footer />
    </div>
  );
}

function TopBar() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const account = user ? <ButtonLink small to="/app">{t('land.openApp')}</ButtonLink> : <><ButtonLink small variant="quiet" to="/login">{t('auth.login')}</ButtonLink><ButtonLink small to="/register">{t('auth.register')}</ButtonLink></>;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className={`${wrap} flex h-17 items-center gap-6`}>
        <Link to="/" aria-label={t('nav.home')}><Logo /></Link>
        <nav aria-label={t('nav.menu')} className="hidden flex-1 gap-6 pl-4 lg:flex">{anchors.map(([href, key]) => <a key={href} href={href} className="font-medium text-navy underline-offset-4 hover:underline">{t(key)}</a>)}</nav>
        <div className="flex-1 lg:hidden" />
        <LanguageSwitch />
        <div className="hidden gap-2 sm:flex">{account}</div>
        <button type="button" className="-mr-2 rounded-md p-2 text-navy hover:bg-sand lg:hidden" aria-expanded={open} aria-label={t('nav.menu')} onClick={() => setOpen(!open)}>{open ? <X className="size-6" /> : <Menu className="size-6" />}</button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav aria-label={t('nav.menu')} initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-t border-line lg:hidden">
            <div className={`${wrap} flex flex-col py-3`}>{anchors.map(([href, key]) => <a key={href} href={href} onClick={() => setOpen(false)} className="py-2.5 text-lg font-medium text-navy">{t(key)}</a>)}<div className="flex gap-2 pt-3 pb-2 sm:hidden">{account}</div></div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

/** A kanga hung as a banner. On it, the one thing that sets EduAI apart: a plan is a draft until a teacher approves it. */
function Hero() {
  const { t, language } = useI18n();
  return (
    <section className="on-navy bg-navy text-white">
      <Pindo />
      <div className={`${wrap} grid items-center gap-x-14 gap-y-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:py-24`}>
        <div>
          <motion.h1 key={language} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="text-[2.75rem] leading-[1.02] text-white sm:text-6xl">{t('land.hero.title')}</motion.h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">{t('land.hero.body')}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <ButtonLink to="/register?as=school" variant="accent" className="!px-6 !text-base">{t('land.hero.primary')}</ButtonLink>
            <Link to="/register" className="font-semibold text-white underline decoration-marigold decoration-2 underline-offset-6 hover:decoration-white">{t('land.hero.secondary')}</Link>
          </div>
        </div>
        <Slip />
      </div>
      <div className="relative">
        <p lang="sw" className={`${wrap} pb-6 font-display text-xl font-medium text-white/90 sm:text-center sm:text-2xl`}>Elimu ni bahari, haina mwisho.</p>
        <Pindo />
      </div>
    </section>
  );
}
function Slip() {
  const { t } = useI18n();
  const still = useReducedMotion();
  const at = (delay: number) => ({ duration: still ? 0 : 0.4, delay: still ? 0 : delay });
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={at(0.25)} className="rounded-lg bg-white p-6 text-ink sm:p-7">
        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4"><span className="font-semibold text-navy">{t('land.slip.quiz')}</span><span className="numeral text-3xl font-semibold text-brick">40%</span></div>
        <p className="mt-4 text-sm font-semibold text-marigold-ink">{t('land.slip.draft')}</p>
        <p className="mt-1.5 text-[17px] leading-relaxed">{t('land.slip.text')}</p>
        <motion.p initial={{ opacity: 0, scale: 1.25, rotate: -7 }} animate={{ opacity: 1, scale: 1, rotate: -2.5 }} transition={{ ...at(1.25), ease: [0.2, 1.3, 0.5, 1] }} className="mt-6 inline-flex items-center gap-2 rounded-md border-2 border-teal px-3.5 py-2 font-semibold text-teal-dark">
          <BadgeCheck className="size-5" aria-hidden />{t('land.slip.approved')}
        </motion.p>
      </motion.div>
      <figcaption className="mt-3 text-sm text-white/70">{t('land.slip.example')}</figcaption>
    </figure>
  );
}

function Features() {
  const { t } = useI18n();
  const items = ['courses', 'quizzes', 'reports', 'privacy', 'languages', 'phone'] as const;
  return (
    <section id="features" className="scroll-mt-20 py-20 sm:py-24">
      <div className={`${wrap} grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}>
        <div><h2 className="text-4xl">{t('land.features.title')}</h2><p className="mt-4 text-lg text-muted">{t('land.features.body')}</p></div>
        <dl className="grid gap-x-10 sm:grid-cols-2">{items.map((id) => <div key={id} className="border-t border-navy/20 py-5"><dt className="font-display text-xl font-semibold text-navy">{t(`land.f.${id}`)}</dt><dd className="mt-1.5 text-ink/85">{t(`land.f.${id}Body`)}</dd></div>)}</dl>
      </div>
    </section>
  );
}

function StudentPart() {
  const { t } = useI18n();
  const topics = [['Pythagoras', 80], [t('land.slip.quiz').split(': ')[1]!, 40]] as const;
  return (
    <section className="bg-white py-20 sm:py-24">
      <div className={`${wrap} grid items-center gap-x-16 gap-y-10 lg:grid-cols-2`}>
        <div className="lg:order-2"><h2 className="text-4xl">{t('land.student.title')}</h2><p className="mt-4 max-w-xl text-lg leading-relaxed">{t('land.student.body')}</p><ButtonLink to="/register?as=student" variant="outline" className="mt-7">{t('land.student.cta')}</ButtonLink></div>
        <div className="rounded-lg border border-line bg-paper p-6 sm:p-8" aria-hidden>
          <div className="space-y-5">{topics.map(([name, value]) => <div key={name}><p className="mb-2 flex justify-between font-medium text-navy"><span>{name}</span><span className="tabular-nums">{value}%</span></p><div className="h-2.5 rounded-full bg-sand"><motion.div initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: 'easeOut' }} className={`h-full origin-left rounded-full ${value < 50 ? 'bg-brick' : 'bg-teal'}`} style={{ width: `${value}%` }} /></div></div>)}</div>
          <ol className="mt-7 divide-y divide-line border-t border-line">
            {(['REVISIT_TOPIC', 'READ_MATERIAL', 'PRACTICE_QUESTIONS'] as const).map((kind, i) => <li key={kind} className="flex items-center gap-3 py-3"><span className={`size-5 rounded border-2 ${i === 0 ? 'border-teal bg-teal' : 'border-[#8f8a7d]'}`} /><span className={i === 0 ? 'text-muted line-through' : ''}>{t(`activity.${kind}`, { topic: topics[1][0] })}</span></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
}

function TeacherPart() {
  const { t } = useI18n();
  return (
    <section className="py-20 sm:py-24">
      <div className={wrap}>
        <div className="max-w-2xl"><h2 className="text-4xl">{t('land.teacher.title')}</h2><p className="mt-4 text-lg leading-relaxed">{t('land.teacher.body')}</p></div>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {(['1', '2', '3', '4'] as const).map((step) => <li key={step} className="bg-white p-6"><span className="numeral grid size-9 place-items-center rounded-md bg-navy text-lg font-semibold text-white" aria-hidden>{step}</span><p className="mt-4 font-display text-xl leading-snug font-semibold text-navy">{t(`land.teacher.step${step}`)}</p></li>)}
        </ol>
        <ButtonLink to="/register?as=teacher" variant="outline" className="mt-8">{t('land.teacher.cta')}</ButtonLink>
      </div>
    </section>
  );
}

function ParentPart() {
  const { t } = useI18n();
  return (
    <section className="bg-teal-wash py-20 sm:py-24">
      <div className={`${wrap} grid items-center gap-x-16 gap-y-10 lg:grid-cols-2`}>
        <div><h2 className="text-4xl">{t('land.parent.title')}</h2><p className="mt-4 max-w-xl text-lg leading-relaxed">{t('land.parent.body')}</p><ButtonLink to="/register?as=parent" className="mt-7">{t('land.parent.cta')}</ButtonLink></div>
        <figure>
          <div className="space-y-3 text-[17px]">
            <p className="flex max-w-md gap-3 rounded-lg rounded-bl-sm bg-white px-5 py-4"><Smartphone className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />{t('land.parent.alert')}</p>
            <p className="ml-auto max-w-sm rounded-lg rounded-br-sm bg-navy px-5 py-4 text-white">{t('land.parent.reply')}</p>
          </div>
          <figcaption className="mt-3 text-sm text-teal-dark">{t('land.parent.exchange')}</figcaption>
        </figure>
      </div>
    </section>
  );
}

function TutorPart() {
  const { t, language } = useI18n();
  const [chosen, setChosen] = useState<1 | 2 | 3>(1);
  return (
    <section id="tutor" className="on-navy scroll-mt-16 bg-navy py-20 text-white sm:py-24">
      <div className={wrap}>
        <div className="max-w-2xl"><h2 className="text-4xl text-white">{t('land.tutor.title')}</h2><p className="mt-4 text-lg leading-relaxed text-white/85">{t('land.tutor.body')}</p></div>
        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div role="group" aria-label={t('land.nav.tutor')} className="grid gap-2.5">
            {([1, 2, 3] as const).map((i) => <button key={i} type="button" aria-pressed={chosen === i} onClick={() => setChosen(i)} className={`rounded-md border px-4.5 py-3.5 text-left font-medium transition-colors ${chosen === i ? 'border-marigold bg-white/10' : 'border-white/25 hover:border-white/60'}`}>{t(`land.tutor.q${i}`)}</button>)}
          </div>
          <div className="min-h-80 rounded-lg bg-white p-6 text-ink sm:p-7" aria-live="polite">
            <p className="mb-5 flex items-center gap-2 text-sm font-medium text-marigold-ink"><FlaskConical className="size-4 shrink-0" aria-hidden />{t('land.tutor.note')}</p>
            <AnimatePresence mode="wait" initial={false}><motion.div key={`${chosen}${language}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="text-[17px]"><RichText text={t(`land.tutor.a${chosen}`)} /></motion.div></AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

function Plans() {
  const { t, pick, money, n } = useI18n();
  const query = useApi<{ plans: Plan[] }>('/public/plans');
  const card = (key: string, name: string, price: string, period: ReactNode, body: string, featured = false) => (
    <li key={key} className={`flex flex-col border-line bg-white p-6 not-last:border-b sm:p-7 md:not-last:border-r md:not-last:border-b-0 ${featured ? 'relative before:absolute before:inset-x-0 before:top-0 before:h-1.5 before:bg-marigold' : ''}`}>
      <h3 className="text-xl">{name}</h3><p className="numeral mt-4 text-3xl font-semibold whitespace-nowrap text-navy">{price}</p><p className="min-h-6 text-muted">{period}</p><p className="mt-4 flex-1">{body}</p>
    </li>
  );
  return (
    <section id="plans" className="scroll-mt-16 py-20 sm:py-24">
      <div className={wrap}>
        <div className="max-w-2xl"><h2 className="text-4xl">{t('land.plans.title')}</h2><p className="mt-4 text-lg leading-relaxed">{t('land.plans.body')}</p></div>
        <ul className="mt-10 grid overflow-hidden rounded-lg border border-line md:grid-cols-2 lg:grid-cols-4">
          {card('basic', t('land.plans.basic'), t('land.plans.free'), '', t('land.plans.basicBody'))}
          {query.data?.plans.map((p) => card(p.id, pick(p.nameEn, p.nameSw), money(p.priceTzs), n('count.days', p.durationDays), `${t('land.plans.ai')} ${pick(p.descriptionEn, p.descriptionSw)}`, p.featured))}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3"><ButtonLink to="/register?as=school">{t('land.plans.choose')}</ButtonLink><p className="flex items-center gap-2 text-[15px] text-marigold-ink"><FlaskConical className="size-4 shrink-0" aria-hidden />{t('land.plans.sandbox')}</p></div>
      </div>
    </section>
  );
}

function Faq() {
  const { t } = useI18n();
  return (
    <section id="faq" className="scroll-mt-16 bg-white py-20 sm:py-24">
      <div className={`${wrap} grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}>
        <h2 className="text-4xl">{t('land.faq.title')}</h2>
        <div className="divide-y divide-line border-y border-line">
          {([1, 2, 3, 4, 5] as const).map((i) => (
            <details key={i} className="group">
              <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-semibold text-navy [&::-webkit-details-marker]:hidden">{t(`land.faq.q${i}`)}<ChevronDown className="size-5 shrink-0 text-teal transition-transform group-open:rotate-180" aria-hidden /></summary>
              <p className="max-w-2xl pb-6 leading-relaxed">{t(`land.faq.a${i}`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function End() {
  const { t } = useI18n();
  return (
    <section className="bg-marigold py-16"><div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-6`}><div><h2 className="text-4xl">{t('land.end.title')}</h2><p className="mt-2 text-lg text-navy">{t('land.end.body')}</p></div><ButtonLink to="/register?as=school" className="!bg-navy !px-6 !text-base hover:!bg-navy-soft">{t('land.hero.primary')}</ButtonLink></div></section>
  );
}

function Footer() {
  const { t } = useI18n();
  const joins: [string, TextKey][] = [['/register?as=school', 'auth.kind.school'], ['/register?as=student', 'auth.kind.student'], ['/register?as=teacher', 'auth.kind.teacher'], ['/register?as=parent', 'auth.kind.parent']];
  return (
    <footer className="on-navy bg-navy text-white/80">
      <Pindo />
      <div className={`${wrap} grid gap-x-12 gap-y-9 py-12 sm:grid-cols-[2fr_1fr_1fr]`}>
        <div><Logo onNavy /><p className="mt-4 max-w-sm">{t('land.foot.about')}</p></div>
        <nav aria-label={t('land.foot.platform')}><h2 className="mb-3 text-lg text-white">{t('land.foot.platform')}</h2><ul className="space-y-2">{anchors.map(([href, key]) => <li key={href}><a href={href} className="hover:text-white hover:underline">{t(key)}</a></li>)}</ul></nav>
        <nav aria-label={t('land.foot.join')}><h2 className="mb-3 text-lg text-white">{t('land.foot.join')}</h2><ul className="space-y-2">{joins.map(([to, key]) => <li key={to}><Link to={to} className="hover:text-white hover:underline">{t(key)}</Link></li>)}<li><Link to="/login" className="hover:text-white hover:underline">{t('auth.login')}</Link></li></ul></nav>
      </div>
    </footer>
  );
}
