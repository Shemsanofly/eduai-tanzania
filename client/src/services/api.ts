import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { User } from './types';

export interface SessionPayload {
  accessToken: string;
  user: User;
}

/** The access token lives in memory only. The refresh token is an HttpOnly cookie that scripts cannot read. */
let accessToken: string | null = null;
let onSessionEnd: () => void = () => {};
export const setAccessToken = (token: string | null) => void (accessToken = token);
export const onSignedOut = (handler: () => void) => void (onSessionEnd = handler);

export const api = axios.create({ baseURL: '/api', withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

export const isRefusal = (error: unknown) => axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403);

let refreshing: Promise<SessionPayload> | null = null;
/** Many requests can fail at once when the token runs out. They all wait for one refresh. */
export function refreshSession(): Promise<SessionPayload> {
  refreshing ??= axios
    .post<SessionPayload>('/api/auth/refresh', null, { withCredentials: true })
    .then(({ data }) => {
      accessToken = data.accessToken;
      return data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const request = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined;
  if (error.response?.status !== 401 || !request || request.retried || request.url?.startsWith('/auth/login') || request.url?.startsWith('/auth/register')) throw error;
  request.retried = true;
  try {
    await refreshSession();
  } catch (refreshError) {
    // Without a network the session may still be good, so only a refusal ends it.
    if (!isRefusal(refreshError)) throw refreshError;
    accessToken = null;
    onSessionEnd();
    throw error;
  }
  return api(request);
});

export interface ApiProblem {
  code: string;
  message: string;
  details?: unknown;
}

export function problemOf(error: unknown): ApiProblem {
  if (axios.isAxiosError(error)) {
    const problem = (error.response?.data as { error?: ApiProblem } | undefined)?.error;
    if (problem?.code) return problem;
    return error.response ? { code: 'INTERNAL', message: '' } : { code: 'OFFLINE', message: '' };
  }
  return { code: 'INTERNAL', message: '' };
}

/** Files need the sign-in header, so they are fetched and handed to the browser instead of linked. */
export async function fetchFile(path: string): Promise<{ url: string; name: string; type: string }> {
  try {
    const response = await api.get<Blob>(path, { responseType: 'blob' });
    const header = String(response.headers['content-disposition'] ?? '');
    const encoded = /filename\*=UTF-8''([^;]+)/.exec(header)?.[1];
    const name = encoded ? decodeURIComponent(encoded) : (/filename="([^"]+)"/.exec(header)?.[1] ?? 'file');
    return { url: URL.createObjectURL(response.data), name, type: response.data.type };
  } catch (error) {
    // The error body arrives as a blob too. Turn it back into JSON so the reason can be shown.
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      error.response.data = JSON.parse(await error.response.data.text().catch(() => '{}') || '{}');
    }
    throw error;
  }
}

export async function downloadFile(path: string): Promise<void> {
  const { url, name } = await fetchFile(path);
  const anchor = Object.assign(document.createElement('a'), { href: url, download: name });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
