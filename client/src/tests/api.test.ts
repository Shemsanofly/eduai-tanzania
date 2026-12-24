import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, onSignedOut, setAccessToken } from '@/services/api';
import { errorText } from '@/services/error-text';

const reply = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { config, status, data, headers: {}, statusText: '' };
  if (status >= 400) throw new AxiosError('failed', undefined, config, null, response);
  return response;
};
const original = { api: api.defaults.adapter, axios: axios.defaults.adapter };
afterEach(() => { api.defaults.adapter = original.api; axios.defaults.adapter = original.axios; setAccessToken(null); });

describe('session', () => {
  it('renews an expired session once for many requests, then repeats them', async () => {
    const refresh = vi.fn((async (config) => reply(config, 200, { accessToken: 'new', user: {} })) as AxiosAdapter);
    axios.defaults.adapter = refresh;
    api.defaults.adapter = async (config) => reply(config, config.headers.Authorization === 'Bearer new' ? 200 : 401, { ok: true });
    setAccessToken('old');
    const answers = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('signs the person out when the session cannot be renewed', async () => {
    const ended = vi.fn();
    onSignedOut(ended);
    axios.defaults.adapter = async (config) => reply(config, 401, {});
    api.defaults.adapter = async (config) => reply(config, 401, {});
    await expect(api.get('/a')).rejects.toBeInstanceOf(AxiosError);
    expect(ended).toHaveBeenCalledTimes(1);
  });
});

describe('error messages', () => {
  const texts: Record<string, string> = { 'errors.VALIDATION_FAILED': 'Check the form.', 'errors.OFFLINE': 'No connection.', 'errors.INTERNAL': 'Our fault.', 'field.email': 'Email' };
  const i18n = { has: (key: string) => key in texts, t: (key: string) => texts[key] } as never;
  const failure = (data?: unknown) => { const e = new AxiosError('x'); if (data) e.response = { data, status: 400, statusText: '', headers: {}, config: {} as never }; return e; };

  it('names the fields that need attention', () =>
    expect(errorText(failure({ error: { code: 'VALIDATION_FAILED', message: '', details: [{ field: 'email', message: '' }] } }), i18n)).toBe('Check the form. Email.'));
  it('tells a lost connection from a server fault', () => {
    expect(errorText(failure(), i18n)).toBe('No connection.');
    expect(errorText(failure('<html>'), i18n)).toBe('Our fault.');
  });
  it('falls back to the message of the API for a code it does not know', () =>
    expect(errorText(failure({ error: { code: 'NEW', message: 'Something new.' } }), i18n)).toBe('Something new.'));
});
