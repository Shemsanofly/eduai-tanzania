import { Link } from 'react-router-dom';
import { useNotifications, useOpenNotice } from '@/components/NotificationBell';
import { ButtonLink, EmptyState, Loaded, PageHeader, Rows, Section, Trend } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { LinkChildButton } from '@/pages/parent';
import type { StudentReport } from '@/services/types';

interface Child {
  id: string; fullName: string; school: string; form: number; relationship: string; overall: StudentReport['overall']; alerts: number;
  latestFeedback: { body: string; course: string; teacher: string } | null;
  recentResults: { assignmentId: string; title: string; score: number; at: string; course: string }[];
  courses: { courseId: string; title: string; average: number | null; trend: number | null }[];
}

export default function ParentDashboard() {
  const { t, date, percent, pick, time } = useI18n();
  const user = useUser();
  const query = useApi<{ students: Child[] }>('/monitoring/students');
  const news = useNotifications();
  const open = useOpenNotice();
  return (
    <>
      <PageHeader hero title={t('parent.welcome', { name: user.fullName.split(' ')[0]! })} actions={!!query.data?.students.length && <LinkChildButton variant="outline" />}>{t('parent.intro')}</PageHeader>
      <Loaded query={query}>
        {({ students }) => students.length === 0 ? <EmptyState title={t('parent.noChildren')} body={t('parent.noChildrenBody')} saying="Mtoto umleavyo ndivyo akuavyo" action={<LinkChildButton />} /> : (
          <div className="space-y-6">
            {students.map((s) => (
              <article key={s.id} className="panel overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                  <div><h2 className="text-[1.4rem]">{s.fullName}</h2><p className="text-sm text-muted">{s.school}, {t('common.form', { form: s.form })}</p></div>
                  <div className="flex flex-wrap gap-2.5"><ButtonLink small to={`/app/children/${s.id}`}>{t('parent.viewReport')}</ButtonLink><ButtonLink small variant="outline" to={`/app/messages?student=${s.id}`}>{t('parent.writeTeacher')}</ButtonLink></div>
                </header>
                <dl className="divide-y divide-line border-b border-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {([[t('student.average'), percent(s.overall.average)], [t('parent.workDone'), t('parent.ofTotal', { done: s.overall.assignmentsDone, total: s.overall.assignmentsTotal })], [t('parent.missed'), String(s.overall.missed)]] as const).map(([label, value], i) => (
                    <div key={label} className="flex items-center justify-between gap-4 px-5 py-3 sm:flex-col sm:items-start sm:gap-1 sm:px-6 sm:py-4"><dt className="text-sm text-muted">{label}</dt><dd className={`numeral text-lg font-bold sm:text-2xl ${i === 2 && s.overall.missed ? 'text-brick' : 'text-navy'}`}>{value}</dd></div>
                  ))}
                </dl>
                <div className="grid gap-x-10 gap-y-6 px-5 py-5 sm:px-6 md:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-base">{t('report.courses')}</h3>
                    <ul className="space-y-2">{s.courses.map((c) => <li key={c.courseId} className="grid grid-cols-[minmax(0,1fr)_auto_9rem] items-baseline gap-4"><span>{c.title}</span><span className="font-semibold tabular-nums">{percent(c.average)}</span><span className="text-right"><Trend value={c.trend} /></span></li>)}</ul>
                  </div>
                  <div>
                    <h3 className="mb-2 text-base">{t('student.recent')}</h3>
                    {s.recentResults.length ? <ul className="space-y-2">{s.recentResults.slice(0, 4).map((r) => <li key={r.assignmentId} className="flex items-baseline justify-between gap-4"><span className="min-w-0 truncate">{r.title} <span className="text-sm text-muted">{date(r.at, false)}</span></span><span className="font-semibold tabular-nums">{percent(r.score)}</span></li>)}</ul> : <p className="text-muted">{t('report.noResults')}</p>}
                  </div>
                  {s.latestFeedback && <blockquote className="border-l-3 border-accent pl-4 md:col-span-2"><p>{s.latestFeedback.body}</p><footer className="mt-1 text-sm text-muted">{s.latestFeedback.teacher}, {s.latestFeedback.course}</footer></blockquote>}
                </div>
              </article>
            ))}
            {!!news.data?.notifications.length && (
              <Section title={t('parent.latestNews')} action={<Link to="/app/notifications" className="font-semibold text-brand-dark hover:underline">{t('notifications.all')}</Link>}>
                <Rows>{news.data.notifications.slice(0, 4).map((n) => <li key={n.id}><button type="button" onClick={() => open(n)} className="w-full px-5 py-3.5 text-left hover:bg-brand-wash/50"><span className={`block ${n.readAt ? '' : 'font-semibold text-navy'}`}>{pick(n.titleEn, n.titleSw)}</span><span className="text-sm text-muted">{pick(n.bodyEn, n.bodySw)} {time(n.createdAt)}</span></button></li>)}</Rows>
              </Section>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}
