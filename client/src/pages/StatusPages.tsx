import { useRouteError } from 'react-router-dom';
import { Button, ButtonLink, EmptyState } from '@/components/ui';
import { useI18n } from '@/i18n';

export function NotFoundPage() {
  const { t } = useI18n();
  return <div className="mx-auto max-w-xl px-5 py-16"><EmptyState title={t('notFound.title')} body={t('notFound.body')} action={<ButtonLink to="/">{t('notFound.home')}</ButtonLink>} /></div>;
}
export function CrashPage() {
  const { t } = useI18n();
  const error = useRouteError();
  console.error(error);
  return <div className="mx-auto max-w-xl px-5 py-16"><EmptyState title={t('crash.title')} body={t('crash.body')} action={<Button onClick={() => window.location.reload()}>{t('crash.reload')}</Button>} /></div>;
}
