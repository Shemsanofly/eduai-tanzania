import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import axios from 'axios';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '@/components/Dialog';
import { ToastProvider } from '@/contexts/ToastContext';
import { useAction } from '@/hooks/useApi';
import { api, onSignedOut } from '@/services/api';

const answer = (config: InternalAxiosRequestConfig, status: number): Promise<AxiosResponse> => {
  const response = { data: {}, status, statusText: '', headers: {}, config };
  return status < 400 ? Promise.resolve(response) : Promise.reject(new AxiosError('refused', undefined, config, undefined, response));
};
const real = { api: api.defaults.adapter, axios: axios.defaults.adapter };
afterEach(() => { api.defaults.adapter = real.api; axios.defaults.adapter = real.axios; onSignedOut(() => {}); });

describe('useAction', () => {
  it('sends a request once, however fast the clicks come', async () => {
    const sent = vi.fn<AxiosAdapter>((config) => answer(config, 200));
    api.defaults.adapter = sent;
    const HandIn = () => { const action = useAction(); return <button type="button" onClick={() => action.mutate({ path: '/attempts' })}>Hand in</button>; };
    render(<QueryClientProvider client={new QueryClient()}><ToastProvider><HandIn /></ToastProvider></QueryClientProvider>);
    const button = screen.getByRole('button', { name: 'Hand in' });
    act(() => { fireEvent.click(button); fireEvent.click(button); });
    await waitFor(() => expect(sent).toHaveBeenCalled());
    expect(sent).toHaveBeenCalledTimes(1);
    await act(async () => { await new Promise((done) => setTimeout(done, 20)); });
    fireEvent.click(button);
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
  });
});

describe('a session', () => {
  const ended = vi.fn();
  const expired = (refresh: AxiosAdapter) => { ended.mockClear(); onSignedOut(ended); api.defaults.adapter = (config) => answer(config, 401); axios.defaults.adapter = refresh; return api.get('/courses').catch((error: AxiosError) => error); };
  it('survives a lost connection', async () => {
    const error = await expired((config) => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config)));
    expect(ended).not.toHaveBeenCalled();
    expect((error as AxiosError).response).toBeUndefined();
  });
  it('ends when the server refuses to renew it', async () => {
    await expired((config) => answer(config, 401));
    expect(ended).toHaveBeenCalledOnce();
  });
});

describe('Dialog', () => {
  const Page = () => {
    const [open, setOpen] = useState(false);
    return <><button type="button" onClick={() => setOpen(true)}>Add</button><Dialog open={open} onClose={() => setOpen(false)} title="New course"><form><input aria-label="Title" /></form></Dialog></>;
  };
  it('gives the focus back to the button that opened it', async () => {
    render(<Page />);
    const button = screen.getByRole('button', { name: 'Add' });
    button.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.type(await screen.findByLabelText('Title'), 'Biology{Escape}');
    await waitFor(() => expect(button).toHaveFocus());
  });
});
