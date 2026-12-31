import { UserCheck } from 'lucide-react';
import { Columns, UsageLines } from '@/components/charts';
import { Insights } from '@/components/Insights';
import { ButtonLink, Loaded, PageHeader, Panel, PremiumNotice, Section, StatStrip } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { SubscriptionSummary } from '@/pages/SubscriptionPage';
import type { CurrentSubscription, SchoolReport, UsageDay } from '@/services/types';

export default function AdminDashboard() {
  const { t, n } = useI18n();
  const user = useUser();
  const query = useApi<{ report: SchoolReport; usage: UsageDay[]; subscription: CurrentSubscription; pendingUsers: number }>('/admin/overview');
  return (
    <>
      <PageHeader hero title={t('parent.welcome', { name: user.fullName.split(' ')[0]! })}>{t('admin.intro', { school: user.school?.name ?? '' })}</PageHeader>
      <Loaded query={query}>
        {({ report: { totals, courses, forms }, usage, subscription, pendingUsers }) => {
          const sum = (key: 'tutorQuestions' | 'materialsOpened') => usage.reduce((total, day) => total + day[key], 0);
          return (
            <>
              {pendingUsers > 0 && (
                <div className="mb-6 flex flex-wrap items-center gap-4 rounded-lg bg-brand-wash px-5 py-4 text-brand-dark">
                  <UserCheck className="size-6" aria-hidden /><p className="flex-1 font-semibold">{n('admin.pending', pendingUsers)}</p><ButtonLink small to="/app/users?status=PENDING">{t('admin.review')}</ButtonLink>
                </div>
              )}
              <StatStrip items={[
                { label: t('admin.students'), value: totals.students, to: '/app/users?role=STUDENT' }, { label: t('admin.teachers'), value: totals.teachers, to: '/app/users?role=TEACHER' },
                { label: t('admin.parents'), value: totals.parents }, { label: t('admin.activeCourses'), value: totals.activeCourses, to: '/app/courses' },
                { label: t('admin.average'), value: totals.average, percent: true }, { label: t('admin.atRisk'), value: totals.atRisk, alert: true },
              ]} />
              <div className="mt-9 space-y-9">
                {subscription.premium ? <SubscriptionSummary current={subscription} /> : <PremiumNotice />}
                <Section title={t('admin.usage')}>
                  <Panel>
                    <UsageLines rows={usage as never} label={t('admin.usage')} series={[{ key: 'activeUsers', name: t('admin.usage.activeUsers') }, { key: 'submissions', name: t('admin.usage.submissions') }, { key: 'materialsOpened', name: t('admin.usage.materialsOpened') }]} />
                    <p className="mt-3 text-[15px] text-muted">{t('admin.usage.none', { tutor: sum('tutorQuestions'), materials: sum('materialsOpened') })}</p>
                  </Panel>
                </Section>
                <div className="grid gap-x-8 gap-y-9 lg:grid-cols-[3fr_2fr]">
                  <Section title={t('admin.byCourse')}><Panel><Columns data={courses.filter((c) => c.average !== null).map((c) => ({ name: c.title, value: Math.round(c.average!) }))} label={t('admin.byCourse')} unit={`${t('common.average')} (%)`} /></Panel></Section>
                  <Section title={t('admin.byForm')}><Panel><Columns data={forms.map((f) => ({ name: t('common.form', { form: f.form }), value: f.students }))} label={t('admin.byForm')} unit={t('admin.students')} /></Panel></Section>
                </div>
                <Insights path="/insights/school" />
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
