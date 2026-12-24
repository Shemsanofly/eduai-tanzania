import { Download } from 'lucide-react';
import { ScoreLine, TopicBars } from '@/components/charts';
import { Badge, Button, Loaded, PageHeader, Panel, Progress, RiskBadge, Rows, Section, StatStrip, Trend } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useApi, useDownload } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { StudentReport } from '@/services/types';
import type { ReactNode } from 'react';

/** The academic report. Parents, teachers and administrators see the same view; the API decides what it holds. */
export function ReportView({ studentId, actions }: { studentId: string; actions?: ReactNode }) {
  const { t, language, percent, date } = useI18n();
  const { role } = useUser();
  const query = useApi<{ report: StudentReport }>(`/monitoring/students/${studentId}/report`);
  const download = useDownload();
  return (
    <Loaded query={query}>
      {({ report: { student, overall, courses, feedback } }) => {
        const points = courses.flatMap((c) => c.results.map((r) => ({ ...r, course: c.title }))).sort((a, b) => a.at.localeCompare(b.at));
        return (
          <>
            <PageHeader title={t('report.title', { name: student.fullName })} actions={<>{actions}<Button variant="outline" icon={Download} busy={download.isPending} onClick={() => download.mutate(`/monitoring/students/${studentId}/report.pdf?lang=${language}`)}>{t('common.downloadPdf')}</Button></>}>
              {student.school}, {t('common.form', { form: student.form })}, {student.regNo}
            </PageHeader>
            <StatStrip items={[
              { label: t('student.average'), value: overall.average, percent: true }, { label: t('student.progress'), value: overall.progress, percent: true },
              { label: t('parent.workDone'), value: overall.assignmentsDone }, { label: t('parent.missed'), value: overall.missed, alert: true },
            ]} />
            <div className="mt-9 space-y-9">
              <Section title={t('report.results')}><Panel>{points.length ? <ScoreLine points={points} label={t('report.results')} /> : <p className="text-muted">{t('report.noResults')}</p>}</Panel></Section>
              <Section title={t('report.courses')}>
                <div className="grid gap-4 md:grid-cols-2">
                  {courses.map((c) => (
                    <Panel key={c.courseId}>
                      <div className="flex items-start justify-between gap-3"><div><h3 className="text-lg">{c.title}</h3><p className="text-sm text-muted">{t('report.teacher', { name: c.teacher.fullName })}</p></div><span className="numeral text-2xl font-semibold text-navy">{percent(c.average)}</span></div>
                      <div className="mt-3 mb-2"><Progress value={c.progress} label={`${t('common.progress')}: ${c.title}`} /></div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted"><span>{t('parent.workDone')}: {t('parent.ofTotal', { done: c.assignmentsDone, total: c.assignmentsTotal })}</span><Trend value={c.trend} />{role !== 'PARENT' && role !== 'STUDENT' && <RiskBadge level={c.riskLevel} />}</div>
                      {c.topics.some((topic) => topic.mastery !== null) && <div className="mt-5 border-t border-line pt-4"><TopicBars topics={c.topics} /></div>}
                      {c.missed.length > 0 && <div className="mt-4 rounded-md bg-brick-wash px-4 py-3 text-[15px]"><p className="font-semibold">{t('report.missed')}</p><ul>{c.missed.map((m) => <li key={m.id}>{m.title}, {date(m.dueDate, false)}</li>)}</ul></div>}
                    </Panel>
                  ))}
                </div>
              </Section>
              <Section title={t('report.feedback')}>
                {feedback.length ? <Rows>{feedback.map((f) => <li key={f.id} className="px-5 py-4"><p className="whitespace-pre-line">{f.body}</p><p className="mt-1.5 text-sm text-muted">{f.teacher}, {f.course}, {date(f.createdAt)}</p></li>)}</Rows> : <Panel><p className="text-muted">{t('report.noFeedback')}</p></Panel>}
              </Section>
              {role !== 'TEACHER' && <TermReports studentId={studentId} />}
            </div>
          </>
        );
      }}
    </Loaded>
  );
}

export function TermReports({ studentId }: { studentId: string }) {
  const { t, date, language } = useI18n();
  const query = useApi<{ reports: { id: string; term: string; publishedAt: string }[] }>(`/monitoring/students/${studentId}/term-reports`);
  const download = useDownload();
  return (
    <Section title={t('report.terms')}>
      <Loaded query={query}>
        {({ reports }) => reports.length ? (
          <Rows>
            {reports.map((r) => (
              <li key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                <span className="flex-1"><span className="block font-semibold text-navy">{r.term}</span><span className="text-sm text-muted">{t('report.published', { date: date(r.publishedAt) })}</span></span>
                <Button small variant="outline" icon={Download} aria-label={`${t('common.downloadPdf')}: ${r.term}`} busy={download.isPending} onClick={() => download.mutate(`/monitoring/students/${studentId}/term-reports/${r.id}.pdf?lang=${language}`)}>{t('common.downloadPdf')}</Button>
              </li>
            ))}
          </Rows>
        ) : <Panel><p className="text-muted">{t('report.noTerms')}</p></Panel>}
      </Loaded>
    </Section>
  );
}

export function SentAlerts({ studentId }: { studentId: string }) {
  const { t, pick, date } = useI18n();
  const query = useApi<{ alerts: { id: string; type: 'AT_RISK' | 'DECLINING' | 'MISSED_WORK'; message: string; messageSw: string; sentAt: string; course: { title: string } }[] }>(`/monitoring/students/${studentId}/alerts`);
  return (
    <Section title={t('report.alerts')} className="mt-9">
      <Loaded query={query}>
        {({ alerts }) => alerts.length
          ? <Rows>{alerts.map((a) => <li key={a.id} className="px-5 py-4"><Badge tone={a.type === 'AT_RISK' ? 'brick' : 'amber'}>{t(`reviews.alert.${a.type}`)}</Badge><p className="mt-2">{pick(a.message, a.messageSw)}</p><p className="mt-1 text-sm text-muted">{a.course.title}, {date(a.sentAt)}</p></li>)}</Rows>
          : <Panel><p className="text-muted">{t('report.noAlerts')}</p></Panel>}
      </Loaded>
    </Section>
  );
}
