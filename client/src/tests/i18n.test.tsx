import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { AuthProvider } from '@/contexts/AuthContext';
import { applyLanguage, inline, useI18n } from '@/i18n';
import i18next from 'i18next';

const all = (language: 'en' | 'sw') => i18next.getResourceBundle(language, 'translation') as Record<string, string>;
const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

beforeEach(() => { localStorage.clear(); act(() => applyLanguage('EN')); });

describe('translations', () => {
  it('has a text in both languages for every key, with the same values inside', () => {
    const [en, sw] = [all('en'), all('sw')];
    const wrong = Object.keys(en).filter((key) => !en[key]?.trim() || !sw[key]?.trim() || String([...new Set(placeholders(en[key]))]) !== String([...new Set(placeholders(sw[key]!))]));
    expect(wrong).toEqual([]);
  });

  it('writes dates in Tanzanian time, with Kiswahili month names', () => {
    const { result } = renderHook(() => useI18n());
    expect(result.current.time('2026-12-31T22:30:00Z')).toBe('1 Jan, 01:30');
    act(() => applyLanguage('SW'));
    expect(result.current.date('2026-12-01T10:00:00Z')).toMatch(/^1 Des 2026$/);
  });

  it('joins a phrase into a sentence without touching names', () => expect(inline('Due 28 Dec')).toBe('due 28 Dec'));
});

describe('language switch', () => {
  const Greeting = () => <p>{useI18n().t('nav.courses')}</p>;
  it('changes the texts at once, marks the page language and remembers the choice', async () => {
    render(<QueryClientProvider client={new QueryClient()}><AuthProvider><LanguageSwitch /><Greeting /></AuthProvider></QueryClientProvider>);
    expect(screen.getByText('Courses')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kiswahili' }));
    expect(screen.getByText('Kozi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kiswahili' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.lang).toBe('sw');
    expect(localStorage.getItem('eduai.language')).toBe('SW');
  });
});
