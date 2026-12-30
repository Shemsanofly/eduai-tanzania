import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { Loaded, Panel, Section } from '@/components/ui';
import { useApi, useSubscription } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { Insights as Data } from '@/services/types';

const icons = { good: [CircleCheck, 'text-brand'], attention: [CircleAlert, 'text-brick'], neutral: [Info, 'text-muted'] } as const;

export function Insights({ path }: { path: string }) {
  const { t, language } = useI18n();
  const premium = useSubscription().data?.premium;
  const query = useApi<Data>(premium ? `${path}?lang=${language}` : null);
  if (premium === undefined) return null;
  return (
    <Section title={t('insights.title')}>
      {!premium ? <Panel><p className="text-muted">{t('insights.locked')}</p></Panel> : (
        <Loaded query={query}>
          {({ insights, modelVersion }) => (
            <Panel>
              <ul className="space-y-3">
                {insights.map(({ tone, text }) => {
                  const [Icon, colour] = icons[tone];
                  return <li key={text} className="flex gap-3"><Icon className={`mt-0.5 size-5 shrink-0 ${colour}`} aria-hidden /><span>{text}</span></li>;
                })}
              </ul>
              <p className="mt-4 text-sm text-muted">{t('insights.note', { model: modelVersion })}</p>
            </Panel>
          )}
        </Loaded>
      )}
    </Section>
  );
}
