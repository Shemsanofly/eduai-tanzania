import i18next from 'i18next';
import { useCallback, useMemo } from 'react';
import { initReactI18next, useTranslation } from 'react-i18next';
import type { Language } from '@/services/types';
import { common } from './strings/common';
import { errors } from './strings/errors';
import { landing } from './strings/landing';
import { learning } from './strings/learning';
import { people } from './strings/people';
import { school } from './strings/school';
import { teaching } from './strings/teaching';

/** Every text is written as [English, Kiswahili], so a missing translation is a type error. */
const strings = { ...common, ...errors, ...landing, ...learning, ...people, ...school, ...teaching };
export type TextKey = keyof typeof strings;
type Counted = { [K in TextKey]: K extends `${infer Base}.one` ? Base : never }[TextKey];

const side = (index: 0 | 1) => Object.fromEntries(Object.entries(strings).map(([key, pair]) => [key, pair[index]]));
const STORAGE_KEY = 'eduai.language';

export function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'EN' || saved === 'SW') return saved;
  } catch {
    // Private browsing can block storage. The browser language is a good second choice.
  }
  return navigator.language.toLowerCase().startsWith('sw') ? 'SW' : 'EN';
}

export function applyLanguage(language: Language): void {
  void i18next.changeLanguage(language.toLowerCase());
  document.documentElement.lang = language.toLowerCase();
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // See savedLanguage.
  }
}

void i18next.use(initReactI18next).init({
  resources: { en: { translation: side(0) }, sw: { translation: side(1) } },
  lng: savedLanguage().toLowerCase(), fallbackLng: 'en', keySeparator: false, nsSeparator: false, interpolation: { escapeValue: false },
});
document.documentElement.lang = savedLanguage().toLowerCase();

const ZONE = 'Africa/Dar_es_Salaam';
const MONTHS_SW = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ago', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS_SW: Record<string, string> = { Mon: 'Jumatatu', Tue: 'Jumanne', Wed: 'Jumatano', Thu: 'Alhamisi', Fri: 'Ijumaa', Sat: 'Jumamosi', Sun: 'Jumapili' };

export function useI18n() {
  const { t: translate, i18n } = useTranslation();
  const language: Language = i18n.language === 'sw' ? 'SW' : 'EN';
  const t = useCallback((key: TextKey, values?: Record<string, string | number>) => translate(key, values as never) as unknown as string, [translate]);

  return useMemo(() => {
    const parts = (value: string) => {
      const found = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONE }).formatToParts(new Date(value));
      return Object.fromEntries(found.map((p) => [p.type, p.value])) as Record<'day' | 'month' | 'year' | 'hour' | 'minute', string>;
    };
    /** Browsers often lack Kiswahili month names, so they are written here. */
    const date = (value: string, withYear = true) => {
      const p = parts(value);
      const month = language === 'SW' ? MONTHS_SW[Number(p.month) - 1] : new Date(2000, Number(p.month) - 1, 1).toLocaleString('en-GB', { month: 'short' });
      return `${Number(p.day)} ${month}${withYear ? ` ${p.year}` : ''}`;
    };
    return {
      t, language, date,
      /** "1 student", "3 students" */
      n: (key: Counted, count: number) => t(`${key}.${count === 1 ? 'one' : 'other'}` as TextKey, { count }),
      /** "Monday, 4 May" */
      weekday: (value: string) => {
        const day = (style: 'short' | 'long') => new Intl.DateTimeFormat('en-GB', { weekday: style, timeZone: ZONE }).format(new Date(value));
        return `${language === 'SW' ? DAYS_SW[day('short')] : day('long')}, ${date(value, false)}`;
      },
      time: (value: string) => `${date(value, false)}, ${parts(value).hour}:${parts(value).minute}`,
      money: (amount: number) => `TZS ${amount.toLocaleString('en-US')}`,
      percent: (value: number | null | undefined) => (value === null || value === undefined ? t('common.noValue') : `${Math.round(value)}%`),
      /** Picks the right field of something the API stores in both languages. */
      pick: (en: string, sw: string) => (language === 'SW' ? sw : en),
      has: (key: string): key is TextKey => key in strings,
    };
  }, [t, language]);
}
/** For joining a phrase into a sentence. Only the first letter changes, so names and months keep their capitals. */
export const inline = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export type I18n = ReturnType<typeof useI18n>;
