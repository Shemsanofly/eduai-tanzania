import type { I18n } from '@/i18n';
import { problemOf } from './api';

/** The reader's language first, the API's English message as a fallback. Names the fields that need attention. */
export function errorText(error: unknown, { t, has }: Pick<I18n, 't' | 'has'>): string {
  const { code, message, details } = problemOf(error);
  const key = `errors.${code}`;
  const text = has(key) ? t(key) : message || t('errors.INTERNAL');
  if (code !== 'VALIDATION_FAILED' || !Array.isArray(details)) return text;
  const fields = (details as { field: string; message: string }[]).map(({ field }) => {
    const question = /^questions\.(\d+)/.exec(field);
    if (question) return t('field.question', { number: Number(question[1]) + 1 });
    const label = `field.${field.split('.')[0]}`;
    return has(label) ? t(label) : null;
  });
  const known = [...new Set(fields.filter(Boolean))];
  return known.length ? `${text} ${known.join('. ')}.` : text;
}
