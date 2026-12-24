import { useState, type FormEvent } from 'react';
import { Dialog, FormButtons } from '@/components/Dialog';
import { Button, FormError, Input, Select, TagInput, TextArea } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { Course } from '@/services/types';

export const useTeachers = (wanted: boolean) => useApi<{ users: { id: string; fullName: string; teacher: { subjects: string[] } | null }[] }>(wanted ? '/admin/users?role=TEACHER&status=ACTIVE' : null);

export function CourseForm({ course, open, onClose, onSaved }: { course?: Pick<Course, 'id' | 'title' | 'subject' | 'form' | 'description' | 'topics'>; open: boolean; onClose: () => void; onSaved?: (id: string) => void }) {
  const { t } = useI18n();
  return <Dialog open={open} onClose={onClose} title={t(course ? 'courseForm.edit' : 'courseForm.create')}><Fields course={course} onClose={onClose} onSaved={onSaved} /></Dialog>;
}
function Fields({ course, onClose, onSaved }: Omit<Parameters<typeof CourseForm>[0], 'open'>) {
  const { t } = useI18n();
  const isAdmin = useUser().role === 'SCHOOL_ADMIN';
  const teachers = useTeachers(isAdmin && !course);
  const [topics, setTopics] = useState(course?.topics ?? []);
  const save = useAction<{ course: { id: string } }>({ silent: true, done: t(course ? 'common.saved' : 'courseForm.created'), onSuccess: (data) => { onClose(); onSaved?.(data.course.id); } });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = { ...Object.fromEntries(new FormData(event.currentTarget)), topics };
    save.mutate(course ? { method: 'patch', path: `/courses/${course.id}`, body } : { path: '/courses', body });
  };
  return (
    <form onSubmit={submit} className="space-y-4.5">
      <FormError error={save.error} />
      <Input name="title" label={t('courseForm.title')} defaultValue={course?.title} minLength={2} maxLength={120} />
      <div className="grid grid-cols-2 gap-4">
        <Input name="subject" label={t('common.subject')} defaultValue={course?.subject} />
        <Select name="form" label={t('common.formLabel')} defaultValue={course?.form ?? 1}>{[1, 2, 3, 4, 5, 6].map((form) => <option key={form} value={form}>{t('common.form', { form })}</option>)}</Select>
      </div>
      {isAdmin && !course && (
        <Select name="teacherId" label={t('courseForm.teacher')} defaultValue="">
          <option value="" disabled>{t('common.choose')}</option>
          {teachers.data?.users.map((u) => <option key={u.id} value={u.id}>{u.fullName}{u.teacher?.subjects.length ? ` (${u.teacher.subjects.join(', ')})` : ''}</option>)}
        </Select>
      )}
      <TextArea name="description" label={t('courseForm.description')} optional rows={3} defaultValue={course?.description} />
      <TagInput label={t('courseForm.topics')} hint={t('courseForm.topicsHint')} optional value={topics} onChange={setTopics} />
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending}>{t(course ? 'common.save' : 'courseForm.create')}</Button></FormButtons>
    </form>
  );
}
