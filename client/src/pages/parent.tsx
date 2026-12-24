import { MessagesSquare, Plus, Unlink } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { ReportView, SentAlerts } from '@/components/ReportView';
import { Button, ButtonLink, EmptyState, FormError, Input, Loaded, PageHeader, Rows, Select } from '@/components/ui';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n, type TextKey } from '@/i18n';

const relationships = ['Mother', 'Father', 'Guardian', 'Aunt', 'Uncle', 'Grandparent'] as const;
interface LinkRow { linkId: string; relationship: string; studentId: string; fullName: string; regNo: string; form: number; school: string }

export function LinkChildButton({ variant = 'primary' }: { variant?: 'primary' | 'outline' }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} icon={Plus} onClick={() => setOpen(true)}>{t('parent.link')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('parent.link')} description={t('parent.noChildrenBody')}><LinkForm onClose={() => setOpen(false)} /></Dialog>
    </>
  );
}
function LinkForm({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const link = useAction({ silent: true, done: t('parent.linked'), onSuccess: onClose });
  return (
    <form className="space-y-4.5" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); link.mutate({ path: '/parent/links', body: Object.fromEntries(new FormData(e.currentTarget)) }); }}>
      <FormError error={link.error} />
      <Input name="schoolCode" label={t('profile.schoolCode')} minLength={4} autoComplete="off" className="uppercase" />
      <Input name="regNo" label={t('field.regNo')} autoComplete="off" className="uppercase" />
      <Input name="linkCode" label={t('profile.parentCode')} minLength={4} autoComplete="off" className="uppercase" />
      <Select name="relationship" label={t('parent.relationship')}>{relationships.map((r) => <option key={r} value={r}>{t(`parent.rel.${r}`)}</option>)}</Select>
      <FormButtons onCancel={onClose}><Button type="submit" busy={link.isPending}>{t('parent.link')}</Button></FormButtons>
    </form>
  );
}

export function ChildrenPage() {
  const { t, has } = useI18n();
  const query = useApi<{ students: LinkRow[] }>('/parent/links');
  const [removing, setRemoving] = useState<LinkRow | null>(null);
  const unlink = useAction({ done: t('parent.unlinked'), onSuccess: () => setRemoving(null) });
  const relation = (r: string) => (has(`parent.rel.${r}`) ? t(`parent.rel.${r}` as TextKey) : r);
  return (
    <>
      <PageHeader title={t('nav.children')} actions={<LinkChildButton />} />
      <Loaded query={query}>
        {({ students: links }) => links.length ? (
          <Rows>
            {links.map((l) => (
              <li key={l.linkId} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <span className="min-w-48 flex-1"><Link to={`/app/children/${l.studentId}`} className="font-semibold text-navy hover:underline">{l.fullName}</Link><span className="block text-sm text-muted">{l.school}, {t('common.form', { form: l.form })}, {l.regNo}. {t('parent.relationship')} {relation(l.relationship).toLowerCase()}.</span></span>
                <ButtonLink small variant="outline" to={`/app/children/${l.studentId}`}>{t('parent.viewReport')}</ButtonLink>
                <Button small variant="dangerQuiet" icon={Unlink} onClick={() => setRemoving(l)}>{t('parent.unlink')}</Button>
              </li>
            ))}
          </Rows>
        ) : <EmptyState title={t('parent.noChildren')} body={t('parent.noChildrenBody')} saying="Mtoto umleavyo ndivyo akuavyo" action={<LinkChildButton />} />}
      </Loaded>
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} title={t('parent.unlinkTitle', { name: removing?.fullName ?? '' })} body={t('parent.unlinkBody')} confirm={t('parent.unlink')} busy={unlink.isPending} onConfirm={() => unlink.mutate({ method: 'delete', path: `/parent/links/${removing!.linkId}` })} />
    </>
  );
}

export function ChildReportPage() {
  const { studentId } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <>
      <ReportView studentId={studentId!} actions={<Button icon={MessagesSquare} onClick={() => void navigate(`/app/messages?student=${studentId}`)}>{t('parent.writeTeacher')}</Button>} />
      <SentAlerts studentId={studentId!} />
    </>
  );
}
/** The same report for the student's teachers and administrators. */
export function StudentPage() {
  const { studentId } = useParams();
  return <><ReportView studentId={studentId!} /><SentAlerts studentId={studentId!} /></>;
}
