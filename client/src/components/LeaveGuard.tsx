import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmDialog } from '@/components/Dialog';
import { useI18n } from '@/i18n';

/** Asks before unsaved changes are lost. A navigation with the state `{ discard: true }` passes. */
export function LeaveGuard({ when }: { when: boolean }) {
  const { t } = useI18n();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname && !(nextLocation.state as { discard?: boolean } | null)?.discard);
  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);
  return <ConfirmDialog open={blocker.state === 'blocked'} onClose={() => blocker.reset?.()} onConfirm={() => blocker.proceed?.()} title={t('leave.title')} body={t('leave.body')} confirm={t('leave.confirm')} />;
}
