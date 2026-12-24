import { useState, type FormEvent } from 'react';
import { Dialog, FormButtons } from '@/components/Dialog';
import { Button, FormError, Input, Select, TextArea } from '@/components/ui';
import { useAction } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { TopicField } from '@/pages/CoursePage';
import type { Material, MaterialType } from '@/services/types';

export function MaterialForm({ courseId, topics, material, open, onClose }: { courseId: string; topics: string[]; material?: Material; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return <Dialog wide open={open} onClose={onClose} title={t(material ? 'materialForm.edit' : 'materialForm.add')}><Fields {...{ courseId, topics, material, onClose }} /></Dialog>;
}
function Fields({ courseId, topics, material, onClose }: Omit<Parameters<typeof MaterialForm>[0], 'open'>) {
  const { t } = useI18n();
  const [type, setType] = useState<MaterialType>(material?.type ?? 'NOTE');
  const save = useAction({ silent: true, done: t(material ? 'common.saved' : 'materialForm.added'), onSuccess: onClose });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (material) save.mutate({ method: 'patch', path: `/materials/${material.id}`, body: Object.fromEntries(data) });
    else save.mutate({ path: `/courses/${courseId}/materials`, body: type === 'DOCUMENT' || type === 'VIDEO' ? data : Object.fromEntries(data) });
  };
  return (
    <form onSubmit={submit} className="space-y-4.5">
      <FormError error={save.error} />
      {!material && (
        <Select name="type" label={t('materialForm.type')} value={type} onChange={(e) => setType(e.target.value as MaterialType)}>
          {(['NOTE', 'DOCUMENT', 'VIDEO', 'LINK'] as const).map((k) => <option key={k} value={k}>{t(`course.type.${k}`)}</option>)}
        </Select>
      )}
      <Input name="title" label={t('field.title')} maxLength={160} defaultValue={material?.title} />
      <TopicField topics={topics} defaultValue={material?.topic} />
      <Input name="description" label={t('courseForm.description')} optional maxLength={1000} defaultValue={material?.description} />
      {type === 'NOTE' && <TextArea name="body" label={t('materialForm.body')} hint={t('materialForm.bodyHint')} rows={12} defaultValue={material?.body ?? ''} />}
      {!material && type === 'LINK' && <Input name="url" type="url" label={t('materialForm.url')} placeholder="https://" />}
      {!material && (type === 'DOCUMENT' || type === 'VIDEO') && (
        <Input key={type} name="file" type="file" label={t(type === 'VIDEO' ? 'materialForm.fileVideo' : 'materialForm.fileDocument')} accept={type === 'VIDEO' ? '.mp4,.webm' : '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg'} className="file:mr-3 file:rounded file:border-0 file:bg-sand file:px-3 file:py-1 file:font-semibold" />
      )}
      <FormButtons onCancel={onClose}><Button type="submit" busy={save.isPending}>{t(material ? 'common.save' : 'materialForm.add')}</Button></FormButtons>
    </form>
  );
}
