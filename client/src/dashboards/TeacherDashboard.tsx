import { Link } from 'react-router-dom';
import { Columns } from '@/components/charts';
import { Badge, ButtonLink, EmptyState, Loaded, PageHeader, Panel, RiskBadge, Rows, Section, StatStrip } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { Risk } from '@/services/types';

interface Data {
  stats: { courses: number; students: number; toMark: number; pendingRecommendations: number; pendingAlerts: number; drafts: number };
  courses: { id: string; title: string; form: number; students: number; average: number | null; atRisk: number }[];
  recent: { id: string; status: 'SUBMITTED' | 'GRADED'; score: number | null; submittedAt: string; student: string; assignment: { id: string; title: string } }[];
  needsAttention: { average: number; riskLevel: Risk; courseId: string; course: string; studentId: string; student: string }[];
}

export default function TeacherDashboard() {
  const { t, n, percent, time } = useI18n();
  const user = useUser();
  const query = useApi<Data>('/learning/dashboard');
  return (
    <>
      <PageHeader hero title={t('parent.welcome', { name: user.fullName.split(' ')[0]! })}>{t('teacher.intro')}</PageHeader>
      <Loaded query={query}>
        {({ stats, courses, recent, needsAttention }) => courses.length === 0 ? <EmptyState title={t('courses.none')} body={t('courses.noneTeacher')} saying="Elimu ni bahari" action={<ButtonLink to="/app/courses">{t('courseForm.create')}</ButtonLink>} /> : (
          <>
            <StatStrip items={[
              { label: t('teacher.toMark'), value: stats.toMark, alert: true },
              { label: t('teacher.plansToReview'), value: stats.pendingRecommendations, to: '/app/reviews' }, { label: t('teacher.alertsToReview'), value: stats.pendingAlerts, to: '/app/reviews?tab=alerts' },
              { label: t('teacher.drafts'), value: stats.drafts }, { label: t('nav.courses'), value: stats.courses, to: '/app/courses' }, { label: t('course.students'), value: stats.students },
            ]} />
            <div className="mt-9 grid gap-x-8 gap-y-9 lg:grid-cols-2">
              <Section title={t('teacher.average')}><Panel><Columns data={courses.filter((c) => c.average !== null).map((c) => ({ name: c.title, value: Math.round(c.average!) }))} label={t('teacher.average')} unit={`${t('common.average')} (%)`} /></Panel></Section>
              <Section title={t('teacher.attention')} action={<Link to="/app/reviews?tab=alerts" className="font-semibold text-brand-dark hover:underline">{t('nav.reviews')}</Link>}>
                {needsAttention.length ? (
                  <Rows>{needsAttention.map((r) => <li key={r.studentId + r.courseId}><Link to={`/app/students/${r.studentId}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-brand-wash/50"><span className="flex-1"><span className="block font-semibold text-navy">{r.student}</span><span className="text-sm text-muted">{r.course}, {percent(r.average)}</span></span><RiskBadge level={r.riskLevel} /></Link></li>)}</Rows>
                ) : <Panel><p className="text-muted">{t('teacher.noAttention')}</p></Panel>}
              </Section>
              <Section title={t('teacher.recent')}>
                {recent.length ? (
                  <Rows>{recent.map((r) => <li key={r.id}><Link to={`/app/attempts/${r.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-brand-wash/50"><span className="min-w-0 flex-1"><span className="block font-medium text-navy">{r.student}</span><span className="block truncate text-sm text-muted">{r.assignment.title}</span><span className="block text-sm text-muted">{time(r.submittedAt)}</span></span>{r.status === 'SUBMITTED' ? <Badge tone="amber">{t('teacher.mark')}</Badge> : <span className="numeral text-lg font-semibold text-navy">{percent(r.score)}</span>}</Link></li>)}</Rows>
                ) : <Panel><p className="text-muted">{t('teacher.noRecent')}</p></Panel>}
              </Section>
              <Section title={t('courses.mine')}>
                <Rows>{courses.map((c) => <li key={c.id}><Link to={`/app/courses/${c.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-brand-wash/50"><span className="flex-1"><span className="block font-semibold text-navy">{c.title}</span><span className="text-sm text-muted">{t('common.form', { form: c.form })}, {n('count.students', c.students).toLowerCase()}</span></span><span className="numeral text-lg font-semibold text-navy">{percent(c.average)}</span></Link></li>)}</Rows>
              </Section>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
