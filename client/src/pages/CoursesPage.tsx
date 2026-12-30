import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CourseForm } from '@/components/CourseForm';
import { Badge, Button, EmptyState, Loaded, PageHeader, Progress, Section } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { Course } from '@/services/types';

export function CoursesPage() {
  const { t } = useI18n();
  const { role } = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const query = useApi<{ courses: Course[] }>('/courses');
  const search = params.get('search') ?? '';
  const staff = role !== 'STUDENT';
  const create = staff && <Button icon={Plus} onClick={() => setCreating(true)}>{t('courseForm.create')}</Button>;
  return (
    <>
      <PageHeader title={t('courses.title')} actions={create}>{t(role === 'STUDENT' ? 'courses.introStudent' : role === 'TEACHER' ? 'courses.introTeacher' : 'courses.introAdmin')}</PageHeader>
      <Loaded query={query}>
        {({ courses }) => {
          if (!courses.length) return <EmptyState title={t('courses.none')} body={t(role === 'STUDENT' ? 'courses.noneStudent' : role === 'TEACHER' ? 'courses.noneTeacher' : 'courses.noneAdmin')} saying="Elimu ni bahari" action={create} />;
          const words = search.toLowerCase().split(/\s+/).filter(Boolean);
          const shown = courses.filter((c) => words.every((word) => [c.title, c.subject, c.description, c.teacher.fullName, ...c.topics].join(' ').toLowerCase().includes(word)));
          const mine = shown.filter((c) => c.enrolled);
          const others = shown.filter((c) => !c.enrolled);
          return (
            <>
              <label className="relative mb-7 block max-w-md">
                <span className="sr-only">{t('courses.search')}</span>
                <Search className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
                <input type="search" className="field !pl-10" placeholder={t('courses.search')} value={search} onChange={(e) => setParams(e.target.value ? { search: e.target.value } : {}, { replace: true })} />
              </label>
              {!shown.length && <EmptyState title={t('courses.noMatch')} body={t('courses.noMatchBody')} />}
              {staff ? <Grid courses={shown} /> : (
                <div className="space-y-9">
                  {mine.length > 0 && <Section title={t('courses.mine')}><Grid courses={mine} /></Section>}
                  {others.length > 0 && <Section title={t('courses.available')}><Grid courses={others} /></Section>}
                </div>
              )}
            </>
          );
        }}
      </Loaded>
      {staff && <CourseForm open={creating} onClose={() => setCreating(false)} onSaved={(id) => void navigate(`/app/courses/${id}`)} />}
    </>
  );
}

function Grid({ courses }: { courses: Course[] }) {
  const { t, n, percent } = useI18n();
  const { role } = useUser();
  const join = useAction({ done: t('courses.joined') });
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {courses.map((c) => (
        <li key={c.id} className="panel relative flex flex-col p-5 transition-colors hover:border-brand">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg"><Link to={`/app/courses/${c.id}`} className="after:absolute after:inset-0 after:rounded-lg">{c.title}</Link></h3>
            {!c.active ? <Badge tone="amber">{t('courses.closed')}</Badge> : <Badge>{t('common.form', { form: c.form })}</Badge>}
          </div>
          <p className="mt-0.5 text-sm text-muted">{c.teacher.fullName}</p>
          <p className="mt-3 mb-4 line-clamp-2 flex-1 text-[15px]">{c.description || c.topics.join(', ')}</p>
          {c.enrolled ? (
            <><Progress value={c.progress ?? 0} label={`${t('common.progress')}: ${c.title}`} /><p className="mt-2 flex justify-between text-sm text-muted"><span>{t('common.progress')} {Math.round(c.progress ?? 0)}%</span><span>{t('common.average')}: {percent(c.average)}</span></p></>
          ) : role === 'STUDENT' ? (
            <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted">{n('count.materials', c.materials)}</span><Button small className="relative" busy={join.isPending && join.variables?.path.includes(c.id)} onClick={() => join.mutate({ path: `/courses/${c.id}/enroll` })}>{t('courses.join')}</Button></div>
          ) : <p className="text-sm text-muted">{n('count.students', c.students)}, {n('count.materials', c.materials).toLowerCase()}</p>}
        </li>
      ))}
    </ul>
  );
}
