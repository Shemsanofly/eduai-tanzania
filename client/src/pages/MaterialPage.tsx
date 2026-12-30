import { useMutation } from '@tanstack/react-query';
import { CircleCheck, Download, ExternalLink, Pencil, Play, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/Dialog';
import { MaterialForm } from '@/components/MaterialForm';
import { RichText } from '@/components/RichText';
import { Button, Loaded, PageHeader, Panel } from '@/components/ui';
import { useToast } from '@/contexts/ToastContext';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi, useDownload } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { fetchFile } from '@/services/api';
import type { Material } from '@/services/types';

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function MaterialPage() {
  const { id } = useParams();
  const query = useApi<{ material: Material }>(`/materials/${id}`);
  return <Loaded query={query}>{({ material }) => <View material={material} />}</Loaded>;
}

function View({ material }: { material: Material }) {
  const { t } = useI18n();
  const { role } = useUser();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const download = useDownload();
  const progress = useAction();
  const remove = useAction({ done: t('common.deleted'), onSuccess: () => void navigate(`/app/courses/${material.courseId}`) });
  const toggle = () => progress.mutate({ path: `/materials/${material.id}/progress`, body: { completed: !material.completed } });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={material.title} actions={role === 'TEACHER' && (
        <><Button variant="outline" icon={Pencil} onClick={() => setDialog('edit')}>{t('common.edit')}</Button><Button variant="dangerQuiet" icon={Trash2} onClick={() => setDialog('delete')}>{t('common.delete')}</Button></>
      )}>
        <Link to={`/app/courses/${material.courseId}`} className="text-brand-dark hover:underline">{t('result.backToCourse')}</Link>
        {material.description && <p className="mt-2">{material.description}</p>}
      </PageHeader>
      <Panel className="sm:!p-8">
        {material.type === 'NOTE' && <div className="text-[17px]"><RichText text={material.body ?? ''} /></div>}
        {material.type === 'LINK' && material.url && <a href={material.url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-4.5 font-semibold text-white hover:bg-brand-dark"><ExternalLink className="size-4" aria-hidden />{t('material.openLink')}</a>}
        {material.type === 'VIDEO' && <VideoPlayer id={material.id} title={material.title} />}
        {material.fileName && (
          <div className="mt-5 flex flex-wrap items-center gap-4 first:mt-0">
            <span className="flex-1 text-[15px] break-all text-muted">{t('material.fileHint', { name: material.fileName, size: size(material.sizeBytes ?? 0) })}</span>
            <Button variant={material.type === 'VIDEO' ? 'outline' : 'primary'} icon={Download} busy={download.isPending} onClick={() => download.mutate(`/materials/${material.id}/file`)}>{t('common.download')}</Button>
          </div>
        )}
      </Panel>
      {role === 'STUDENT' && <div className="mt-6"><Button variant={material.completed ? 'quiet' : 'primary'} icon={CircleCheck} busy={progress.isPending} aria-pressed={material.completed} onClick={toggle}>{t(material.completed ? 'material.done' : 'material.markDone')}</Button></div>}
      {role === 'TEACHER' && (
        <>
          <MaterialForm courseId={material.courseId} topics={[material.topic]} material={material} open={dialog === 'edit'} onClose={() => setDialog(null)} />
          <ConfirmDialog open={dialog === 'delete'} onClose={() => setDialog(null)} title={t('workForm.deleteTitle', { title: material.title })} body={t('materialForm.deleteBody')} confirm={t('common.delete')} busy={remove.isPending} onConfirm={() => remove.mutate({ method: 'delete', path: `/materials/${material.id}` })} />
        </>
      )}
    </div>
  );
}

/** Loaded on request: a video can cost a student a lot of mobile data. */
function VideoPlayer({ id, title }: { id: string; title: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const load = useMutation({ mutationFn: () => fetchFile(`/materials/${id}/file`), onError: toast.failure });
  const url = load.data?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (url) return <video src={url} controls className="w-full rounded-md bg-navy" aria-label={title} />;
  return <div className="grid aspect-video place-items-center rounded-md bg-navy"><Button variant="accent" icon={Play} busy={load.isPending} onClick={() => load.mutate()}>{t('material.loadVideo')}</Button></div>;
}
