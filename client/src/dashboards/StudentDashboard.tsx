import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ScoreLine } from '@/components/charts';
import { Pindo } from '@/components/Kanga';
import { Badge, ButtonLink, EmptyState, Loaded, PageHeader, Panel, Progress, Rows, Section, StatStrip, Trend } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useApi, useSubscription } from '@/hooks/useApi';
import { inline, useI18n } from '@/i18n';

interface Data {
  stats: { courses: number; average: number | null; progress: number; completedWork: number; missed: number };
  courses: { courseId: string; title: string; subject: string; progress: number; average: number | null; trend: number | null }[];
  timeline: { at: string; score: number; title: string; course: string }[];
  upcoming: { id: string; title: string; type: 'QUIZ' | 'ASSIGNMENT'; dueDate: string; course: { title: string } }[];
  recent: { id: string; status: 'SUBMITTED' | 'GRADED'; score: number | null; submittedAt: string; assignment: { title: string; course: { title: string } } }[];
  recommendations: { id: string; content: string; course: { title: string }; done: number; total: number }[];
}

export default function StudentDashboard() {
  const { t, date, time, percent } = useI18n();
  const user = useUser();
  const query = useApi<Data>('/learning/dashboard');
  const premium = useSubscription().data?.premium;
  return (
    <Loaded query={query}>
      {({ stats, courses, timeline, upcoming, recent, recommendations }) => (
        <>
          <PageHeader hero title={t('student.welcome', { name: user.fullName.split(' ')[0]! })}>
            {upcoming[0] ? t('student.nextUp', { title: upcoming[0].title, date: time(upcoming[0].dueDate) }) : t('student.allDone')}
          </PageHeader>
          <StatStrip items={[
            { label: t('student.average'), value: stats.average, percent: true, to: '/app/progress' },
            { label: t('student.progress'), value: stats.progress, percent: true },
            { label: t('student.completed'), value: stats.completedWork },
            { label: t('student.missed'), value: stats.missed, alert: true },
          ]} />
          <div className="mt-9 grid gap-x-8 gap-y-9 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="min-w-0 space-y-9">
              <Section title={t('student.results')} action={<Link to="/app/progress" className="font-semibold text-brand-dark hover:underline">{t('nav.progress')}</Link>}>
                {timeline.length ? <Panel><ScoreLine points={timeline} label={t('student.results')} /></Panel> : <EmptyState title={t('student.noResults')} body={t('student.noResultsBody')} saying="Haba na haba hujaza kibaba" />}
              </Section>
              <Section title={t('courses.mine')} action={<Link to="/app/courses" className="font-semibold text-brand-dark hover:underline">{t('student.findCourses')}</Link>}>
                {courses.length ? (
                  <Rows>
                    {courses.map((c) => (
                      <li key={c.courseId}>
                        <Link to={`/app/courses/${c.courseId}`} className="grid grid-cols-[minmax(0,1fr)_minmax(7.5rem,auto)] gap-x-4 gap-y-2 px-5 py-4 hover:bg-brand-wash/50">
                          <span className="font-semibold text-navy">{c.title}</span>
                          <span className="text-right text-[15px] tabular-nums">{percent(c.average)}</span>
                          <div className="self-center"><Progress value={c.progress} label={`${t('common.progress')}: ${c.title}`} /></div>
                          <span className="text-right"><Trend value={c.trend} /></span>
                        </Link>
                      </li>
                    ))}
                  </Rows>
                ) : <EmptyState title={t('courses.none')} body={t('courses.introStudent')} action={<ButtonLink to="/app/courses">{t('student.findCourses')}</ButtonLink>} />}
              </Section>
            </div>
            <div className="min-w-0 space-y-9">
              <Section title={t('student.upcoming')}>
                {upcoming.length ? (
                  <Rows>
                    {upcoming.map((work) => (
                      <li key={work.id}>
                        <Link to={`/app/assignments/${work.id}`} className="block px-5 py-3.5 hover:bg-brand-wash/50">
                          <span className="block font-semibold text-navy">{work.title}</span>
                          <span className="text-sm text-muted">{work.course.title}, {inline(t('work.due', { date: date(work.dueDate, false) }))}</span>
                        </Link>
                      </li>
                    ))}
                  </Rows>
                ) : <Panel><p className="text-muted">{t('student.noUpcoming')}</p></Panel>}
              </Section>
              <Section title={t('student.plan')}>
                {recommendations.length ? recommendations.slice(0, 2).map((plan) => (
                  <Panel key={plan.id} className="mb-3">
                    <p className="text-sm font-semibold text-brand-dark">{plan.course.title}</p>
                    <p className="mt-1 mb-4 line-clamp-3">{plan.content}</p>
                    <Progress value={plan.total ? (plan.done / plan.total) * 100 : 0} label={t('student.plan')} />
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-sm text-muted">{t('student.planSteps', { done: plan.done, total: plan.total })}</span>
                      <ButtonLink small variant="outline" to="/app/recommendations">{t('student.openPlan')}</ButtonLink>
                    </div>
                  </Panel>
                )) : <Panel><p className="text-muted">{t(premium === false ? 'result.rec.PREMIUM_REQUIRED' : 'student.noPlan')}</p></Panel>}
              </Section>
              <div className="on-navy ocean overflow-hidden rounded-lg text-white shadow-soft">
                <div className="p-5">
                  <h2 className="text-lg text-white">{t('student.askTutor')}</h2>
                  <p className="mt-1 mb-4 text-white/80">{t('student.askTutorBody')}</p>
                  <ButtonLink to="/app/tutor" variant="accent" icon={MessageCircle}>{t('student.openTutor')}</ButtonLink>
                </div>
                <Pindo />
              </div>
              {recent.length > 0 && (
                <Section title={t('student.recent')}>
                  <Rows>
                    {recent.slice(0, 5).map((r) => (
                      <li key={r.id}>
                        <Link to={`/app/attempts/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-brand-wash/50">
                          <span className="min-w-0"><span className="block truncate">{r.assignment.title}</span><span className="text-sm text-muted">{date(r.submittedAt, false)}</span></span>
                          {r.status === 'SUBMITTED' ? <Badge tone="amber">{t('work.marking')}</Badge> : <span className="numeral text-lg font-semibold text-navy">{percent(r.score)}</span>}
                        </Link>
                      </li>
                    ))}
                  </Rows>
                </Section>
              )}
            </div>
          </div>
        </>
      )}
    </Loaded>
  );
}
