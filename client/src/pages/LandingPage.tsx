import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, Bell, BookOpen, ChevronDown, ClipboardCheck, FileText, FlaskConical, Languages, ListChecks, LockKeyhole, Menu, PencilLine, Send, Smartphone, Users, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Diamonds, Logo, Pindo, Waves } from '@/components/Kanga';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { RichText } from '@/components/RichText';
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

/** The pill that leads out of a section. */
function Cta({ to, children, tone = 'accent' }: { to: string; children: ReactNode; tone?: 'accent' | 'glass' | 'navy' }) {
  const look = {
    accent: ['bg-accent text-navy shadow-[0_14px_34px_-12px_#f5b82e8c] hover:bg-accent-soft', 'bg-navy/12'],
    glass: ['border border-white/25 text-white hover:border-white/60 hover:bg-white/8', 'bg-white/12'],
    navy: ['bg-navy text-white hover:bg-navy-soft', 'bg-white/14'],
  }[tone];
  return (
    <Link to={to} className={`group inline-flex min-h-13 items-center gap-4 rounded-full py-2 pr-2 pl-6 font-semibold transition-colors ${look[0]}`}>
      {children}
      <span className={`grid size-9 shrink-0 place-items-center rounded-full transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${look[1]}`} aria-hidden><ArrowUpRight className="size-4" /></span>
    </Link>
  );
}
function Heading({ title, body, light = false, className = 'max-w-2xl' }: { title: string; body?: string; light?: boolean; className?: string }) {
  return (
    <div className={className}>
      <h2 className={`display text-[2.2rem] leading-[1.1] sm:text-[2.9rem] ${light ? 'text-white' : ''}`}>{title}</h2>
      {body && <p className={`mt-5 text-lg leading-relaxed ${light ? 'text-white/80' : 'text-muted'}`}>{body}</p>}
    </div>
  );
}

function TopBar() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const pill = 'inline-flex min-h-10 items-center rounded-full px-4.5 text-[15px] font-semibold whitespace-nowrap transition-colors';
  const account = user ? <Link to="/app" className={`${pill} bg-navy text-white hover:bg-navy-soft`}>{t('land.openApp')}</Link>
    : <><Link to="/login" className={`${pill} text-navy hover:bg-navy/7`}>{t('auth.login')}</Link><Link to="/register" className={`${pill} bg-navy text-white hover:bg-navy-soft`}>{t('auth.register')}</Link></>;
  return (
    <header className="sticky top-0 z-40 -mb-19 px-3 pt-3 sm:px-6">
      <div className={`mx-auto max-w-6xl border border-line bg-white/95 shadow-lift backdrop-blur transition-[border-radius] ${open ? 'rounded-xl' : 'rounded-[2rem]'}`}>
        <div className="flex h-15 items-center gap-2 pr-2.5 pl-3">
          <Link to="/" aria-label={t('nav.home')} className="rounded-full"><Logo /></Link>
          <nav aria-label={t('nav.menu')} className="hidden flex-1 gap-1 pl-5 lg:flex">{anchors.map(([href, key]) => <a key={href} href={href} className="rounded-full px-3.5 py-2 text-[15px] font-medium text-ink hover:bg-navy/7">{t(key)}</a>)}</nav>
          <div className="flex-1 lg:hidden" />
          <LanguageSwitch />
          <div className="hidden gap-1 md:flex">{account}</div>
          <button type="button" className="grid size-10 shrink-0 place-items-center rounded-full bg-navy text-white hover:bg-navy-soft lg:hidden" aria-expanded={open} aria-label={t('nav.menu')} onClick={() => setOpen(!open)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav aria-label={t('nav.menu')} initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden lg:hidden">
              <div className="flex flex-col border-t border-line px-5 py-3">{anchors.map(([href, key]) => <a key={href} href={href} onClick={() => setOpen(false)} className="py-2.5 text-lg font-medium text-navy">{t(key)}</a>)}<div className="-ml-2 flex flex-wrap gap-2 pt-3 pb-2 md:hidden">{account}</div></div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

/** Two sentences, one for the machine and one for the teacher. The second carries the colour, because the teacher has the last word. */
function Hero() {
  const { t, language } = useI18n();
  const [first, ...rest] = t('land.hero.title').split('. ');
  const facts: [LucideIcon, TextKey][] = [[Users, 'land.hero.roles'], [Languages, 'land.hero.languages'], [FileText, 'land.hero.reports'], [Smartphone, 'land.hero.phone']];
  return (
    <section className="on-navy ocean relative text-white">
      <div className={`${wrap} grid items-center gap-x-10 gap-y-16 pt-32 pb-14 sm:pt-38 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]`}>
        <div>
          <motion.h1 key={language} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="display text-[2.9rem] leading-[1.04] text-white sm:text-[4.1rem]">
            {first}. <em className="block pb-1 text-accent-soft">{rest.join('. ')}</em>
          </motion.h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">{t('land.hero.body')}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3"><Cta to="/register?as=school">{t('land.hero.primary')}</Cta><Cta to="/login" tone="glass">{t('auth.login')}</Cta></div>
          <p className="mt-5"><Link to="/register" className="text-white/80 underline decoration-accent/60 underline-offset-6 hover:text-white">{t('land.hero.secondary')}</Link></p>
          <ul className="mt-10 grid max-w-xl grid-cols-2 gap-y-6 border-t border-white/12 pt-6 sm:grid-cols-4">
            {facts.map(([Icon, key]) => <li key={key} className="pr-4 text-[15px] leading-snug text-white/80 not-first:sm:border-l not-first:sm:border-white/12 not-first:sm:pl-4"><Icon className="mb-2.5 size-4.5 text-accent" aria-hidden />{t(key)}</li>)}
          </ul>
        </div>
        <PhoneScene />
      </div>
      <p lang="sw" className={`${wrap} display pb-5 text-xl text-white/85 italic sm:text-center sm:text-2xl`}>Elimu ni bahari, haina mwisho.</p>
      <Waves />
    </section>
  );
}
/** What a student sees after a hard quiz. The plan is a draft until the stamp lands on it. */
function PhoneScene() {
  const { t } = useI18n();
  const still = useReducedMotion();
  const at = (delay: number) => ({ duration: still ? 0 : 0.4, delay: still ? 0 : delay });
  const tile = 'absolute z-10 rounded-md bg-white px-4 py-2.5 text-navy shadow-float';
  return (
    <figure className="relative mx-auto w-full max-w-[19.5rem]">
      <Diamonds className="absolute top-1/2 left-1/2 w-[34rem] max-w-none -translate-x-1/2 -translate-y-1/2" />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={at(0.2)} className="relative rounded-[2.6rem] bg-navy p-2 shadow-float ring-1 ring-white/20">
        <div className="rounded-[2.15rem] bg-paper px-3 pt-3 pb-4 text-ink">
          <span className="mx-auto block h-4 w-24 rounded-full bg-navy" aria-hidden />
          <div className="mt-3 flex items-center justify-between px-1.5">
            <p className="text-[13px] leading-tight text-muted">{t('nav.recommendations')}<br /><span className="text-[15px] font-bold text-navy">Juma</span></p>
            <span className="relative grid size-9 place-items-center rounded-full bg-white shadow-soft" aria-hidden><Bell className="size-4 text-navy" /><span className="absolute top-1 right-1 size-2 rounded-full bg-brick" /></span>
          </div>
          <div className="panel mt-3 p-4">
            <div className="flex items-start justify-between gap-2"><span className="text-sm leading-snug font-semibold text-navy">{t('land.slip.quiz')}</span><span className="shrink-0 rounded-full bg-brick-wash px-2 py-0.5 text-xs font-semibold text-brick-ink">{t('land.slip.weak')}</span></div>
            <p className="numeral mt-1.5 text-4xl font-extrabold text-brick">40%</p>
            <div className="mt-2 h-1.5 rounded-full bg-sand" aria-hidden><div className="h-full w-2/5 rounded-full bg-brick" /></div>
          </div>
          <div className="ocean mt-3 rounded-lg p-4 text-white">
            <p className="text-[13px] font-semibold text-accent-soft">{t('land.slip.draft')}</p>
            <p className="mt-1 text-[15px] leading-relaxed">{t('land.slip.text')}</p>
            <motion.p initial={{ opacity: 0, scale: 1.25, rotate: -7 }} animate={{ opacity: 1, scale: 1, rotate: -2 }} transition={{ ...at(1.2), ease: [0.2, 1.3, 0.5, 1] }} className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-bold text-navy">
              <BadgeCheck className="size-4.5 shrink-0" aria-hidden />{t('land.slip.approved')}
            </motion.p>
          </div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={at(0.7)}>
        <p className={`${tile} -left-3 -top-5 -rotate-4 sm:-left-24 sm:top-52`}><span className="block text-xs text-muted">{t('land.slip.practice')}</span><span className="font-bold text-brand-dark">{t('land.slip.practiceValue')}</span></p>
        <p className={`${tile} -right-1 bottom-7 rotate-3 sm:-right-14 sm:bottom-14`}><span className="block text-xs text-muted">{t('land.slip.finish')}</span><span className="font-bold">{t('land.slip.finishValue')}</span></p>
      </motion.div>
      <figcaption className="mt-5 text-center text-sm text-white/65">{t('land.hero.scene')}</figcaption>
    </figure>
  );
}

function IconDot({ icon: Icon, className = '' }: { icon: LucideIcon; className?: string }) {
  return <span className={`grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white text-brand shadow-soft ${className}`} aria-hidden><Icon className="size-5" /></span>;
}

function Features() {
  const { t } = useI18n();
  const items = [['courses', BookOpen], ['quizzes', ListChecks], ['reports', FileText], ['privacy', LockKeyhole], ['languages', Languages], ['phone', Smartphone]] as const;
  return (
    <section id="features" className="scroll-mt-20 py-20 sm:py-28">
      <div className={`${wrap} grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]`}>
        <Heading title={t('land.features.title')} body={t('land.features.body')} />
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {items.map(([id, Icon]) => <div key={id} className="flex gap-4 border-t border-line py-6"><IconDot icon={Icon} /><div><dt className="text-[17px] font-bold text-navy">{t(`land.f.${id}`)}</dt><dd className="mt-1 text-muted">{t(`land.f.${id}Body`)}</dd></div></div>)}
        </dl>
      </div>
    </section>
  );
}

function StudentPart() {
  const { t } = useI18n();
  const topics = [['Pythagoras', 80], [t('land.slip.quiz').split(': ')[1]!, 40]] as const;
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className={`${wrap} grid items-center gap-x-20 gap-y-12 lg:grid-cols-2`}>
        <div className="lg:order-2"><Heading title={t('land.student.title')} body={t('land.student.body')} /><div className="mt-8"><Cta to="/register?as=student" tone="navy">{t('land.student.cta')}</Cta></div></div>
        <div className="bezel p-6 sm:p-9" aria-hidden>
          <div className="space-y-6">{topics.map(([name, value]) => <div key={name}><p className="mb-2.5 flex items-baseline justify-between font-semibold text-navy"><span>{name}</span><span className="numeral text-2xl font-extrabold">{value}%</span></p><div className="h-2 rounded-full bg-sand"><motion.div initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: 'easeOut' }} className={`h-full origin-left rounded-full ${value < 50 ? 'bg-brick' : 'bg-chart'}`} style={{ width: `${value}%` }} /></div></div>)}</div>
          <ol className="mt-8 divide-y divide-line rounded-lg bg-paper px-5 py-2">
            {(['REVISIT_TOPIC', 'READ_MATERIAL', 'PRACTICE_QUESTIONS'] as const).map((kind, i) => <li key={kind} className="flex items-center gap-3 py-3.5"><span className={`size-5 shrink-0 rounded-sm border-2 ${i === 0 ? 'border-chart bg-chart' : 'border-edge bg-white'}`} /><span className={i === 0 ? 'text-muted line-through' : ''}>{t(`activity.${kind}`, { topic: topics[1][0] })}</span></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
}

function TeacherPart() {
  const { t } = useI18n();
  const steps = [['1', ClipboardCheck], ['2', PencilLine], ['3', Send], ['4', Users]] as const;
  return (
    <section className="py-20 sm:py-28">
      <div className={`${wrap} grid gap-x-20 gap-y-12 lg:grid-cols-2`}>
        <div className="self-start lg:sticky lg:top-28"><Heading title={t('land.teacher.title')} body={t('land.teacher.body')} /><div className="mt-8"><Cta to="/register?as=teacher" tone="navy">{t('land.teacher.cta')}</Cta></div></div>
        <ol className="border-b border-line">
          {steps.map(([step, icon]) => <li key={step} className="flex items-center gap-6 border-t border-line py-7"><span className="display w-14 shrink-0 text-5xl text-[#7fa2e8] italic" aria-hidden>{step}</span><p className="flex-1 text-xl leading-snug font-bold text-navy">{t(`land.teacher.step${step}`)}</p><IconDot icon={icon} /></li>)}
        </ol>
      </div>
    </section>
  );
}

function ParentPart() {
  const { t } = useI18n();
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className={`${wrap} grid items-center gap-x-20 gap-y-12 lg:grid-cols-2`}>
        <div><Heading title={t('land.parent.title')} body={t('land.parent.body')} /><div className="mt-8"><Cta to="/register?as=parent" tone="navy">{t('land.parent.cta')}</Cta></div></div>
        <figure>
          <div className="space-y-4 rounded-xl bg-linear-to-br from-brand-wash to-sand p-5 text-[17px] ring-1 ring-line sm:p-8">
            <p className="flex max-w-md gap-3 rounded-lg rounded-bl-sm bg-white px-5 py-4 shadow-soft"><Smartphone className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />{t('land.parent.alert')}</p>
            <p className="ml-auto max-w-sm rounded-lg rounded-br-sm bg-navy-soft px-5 py-4 text-white shadow-soft">{t('land.parent.reply')}</p>
          </div>
          <figcaption className="mt-4 text-center text-sm text-muted">{t('land.parent.exchange')}</figcaption>
        </figure>
      </div>
    </section>
  );
}

function TutorPart() {
  const { t, language } = useI18n();
  const [chosen, setChosen] = useState<1 | 2 | 3>(1);
  return (
    <section id="tutor" className="scroll-mt-20 py-20 sm:py-28">
      <div className={wrap}>
        <div className="on-navy ocean grid gap-x-14 gap-y-10 rounded-xl p-6 text-white shadow-float ring-5 ring-navy/8 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:p-14">
          <div>
            <Heading light title={t('land.tutor.title')} body={t('land.tutor.body')} />
            <div role="group" aria-label={t('land.nav.tutor')} className="mt-8 grid gap-2.5">
              {([1, 2, 3] as const).map((i) => <button key={i} type="button" aria-pressed={chosen === i} onClick={() => setChosen(i)} className={`rounded-md border px-4.5 py-3.5 text-left font-medium transition-colors ${chosen === i ? 'border-accent bg-accent/15 text-white' : 'border-white/15 bg-white/5 text-white/85 hover:border-white/45'}`}>{t(`land.tutor.q${i}`)}</button>)}
            </div>
          </div>
          <div className="flex min-h-96 flex-col rounded-lg border border-white/12 bg-white/5 p-4 sm:p-6" aria-live="polite">
            <p className="flex items-start gap-2 text-sm text-white/70"><FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />{t('land.tutor.note')}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${chosen}${language}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="mt-5 space-y-4">
                <p className="w-fit max-w-[85%] rounded-lg rounded-bl-sm border border-white/12 bg-white/10 px-4.5 py-3">{t(`land.tutor.q${chosen}`)}</p>
                <div className="ml-auto max-w-[94%] rounded-lg rounded-br-sm bg-white px-5 py-4 text-ink"><RichText text={t(`land.tutor.a${chosen}`)} /></div>
              </motion.div>
            </AnimatePresence>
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
    <li key={key} className={`flex flex-col rounded-xl p-6 sm:p-7 ${featured ? 'ocean text-white shadow-float ring-5 ring-navy/8' : 'border border-line bg-white shadow-soft'}`}>
      <h3 className={`text-lg ${featured ? 'text-accent-soft' : ''}`}>{name}</h3><p className={`numeral mt-4 text-[1.7rem] font-extrabold whitespace-nowrap ${featured ? 'text-white' : 'text-navy'}`}>{price}</p><p className={`min-h-6 ${featured ? 'text-white/70' : 'text-muted'}`}>{period}</p><p className={`mt-5 flex-1 border-t pt-5 text-[15px] ${featured ? 'border-white/15 text-white/85' : 'border-line'}`}>{body}</p>
    </li>
  );
  return (
    <section id="plans" className="scroll-mt-20 pb-20 sm:pb-28">
      <div className={wrap}>
        <Heading title={t('land.plans.title')} body={t('land.plans.body')} />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {card('basic', t('land.plans.basic'), t('land.plans.free'), '', t('land.plans.basicBody'))}
          {query.data?.plans.map((p) => card(p.id, pick(p.nameEn, p.nameSw), money(p.priceTzs), n('count.days', p.durationDays), `${t('land.plans.ai')} ${pick(p.descriptionEn, p.descriptionSw)}`, p.featured))}
        </ul>
        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4"><Cta to="/register?as=school" tone="navy">{t('land.plans.choose')}</Cta><p className="flex items-center gap-2 text-[15px] text-marigold-ink"><FlaskConical className="size-4 shrink-0" aria-hidden />{t('land.plans.sandbox')}</p></div>
      </div>
    </section>
  );
}

function Faq() {
  const { t } = useI18n();
  return (
    <section id="faq" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className={`${wrap} grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]`}>
        <Heading title={t('land.faq.title')} />
        <div className="divide-y divide-line border-y border-line">
          {([1, 2, 3, 4, 5] as const).map((i) => (
            <details key={i} className="group">
              <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-bold text-navy [&::-webkit-details-marker]:hidden">{t(`land.faq.q${i}`)}<span className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-brand transition-colors group-open:border-navy group-open:bg-navy group-open:text-white" aria-hidden><ChevronDown className="size-4.5 transition-transform group-open:rotate-180" /></span></summary>
              <p className="max-w-2xl pb-6 leading-relaxed text-muted">{t(`land.faq.a${i}`)}</p>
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
    <section className="bg-white pb-20 sm:pb-28">
      <div className={wrap}>
        <div className="on-navy ocean relative flex flex-wrap items-center justify-between gap-x-10 gap-y-7 overflow-hidden rounded-xl px-7 py-11 shadow-float ring-5 ring-navy/8 sm:px-14 sm:py-16">
          <Diamonds className="absolute -top-24 -right-52 w-96 sm:-right-20" />
          <div className="relative"><h2 className="display text-[2.2rem] text-white sm:text-[2.9rem]">{t('land.end.title')}</h2><p className="mt-3 max-w-lg text-lg text-white/80">{t('land.end.body')}</p></div>
          <div className="relative flex flex-wrap gap-3"><Cta to="/register?as=school">{t('land.hero.primary')}</Cta></div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const { t } = useI18n();
  const joins: [string, TextKey][] = [['/register?as=school', 'auth.kind.school'], ['/register?as=student', 'auth.kind.student'], ['/register?as=teacher', 'auth.kind.teacher'], ['/register?as=parent', 'auth.kind.parent']];
  return (
    <footer className="on-navy ocean text-white/75">
      <Pindo />
      <div className={`${wrap} grid gap-x-12 gap-y-9 py-14 sm:grid-cols-[2fr_1fr_1fr]`}>
        <div><Logo onNavy /><p className="mt-4 max-w-sm">{t('land.foot.about')}</p></div>
        <nav aria-label={t('land.foot.platform')}><h2 className="mb-3 text-[15px] text-accent-soft">{t('land.foot.platform')}</h2><ul className="space-y-2">{anchors.map(([href, key]) => <li key={href}><a href={href} className="hover:text-white hover:underline">{t(key)}</a></li>)}</ul></nav>
        <nav aria-label={t('land.foot.join')}><h2 className="mb-3 text-[15px] text-accent-soft">{t('land.foot.join')}</h2><ul className="space-y-2">{joins.map(([to, key]) => <li key={to}><Link to={to} className="hover:text-white hover:underline">{t(key)}</Link></li>)}<li><Link to="/login" className="hover:text-white hover:underline">{t('auth.login')}</Link></li></ul></nav>
      </div>
    </footer>
  );
}
