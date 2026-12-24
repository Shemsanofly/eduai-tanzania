import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import axios from 'axios';
import { useToast } from '@/contexts/ToastContext';
import { useUser } from '@/contexts/AuthContext';
import { api, downloadFile } from '@/services/api';
import type { CurrentSubscription } from '@/services/types';

/** GET a path of the REST API. The path is the cache key. */
export const useApi = <T>(path: string | null, options: Partial<UseQueryOptions<T>> = {}) =>
  useQuery<T>({ queryKey: [path], queryFn: async () => (await api.get<T>(path!)).data, enabled: path !== null, ...options });

type Method = 'post' | 'patch' | 'delete';
interface Call {
  method?: Method;
  path: string;
  body?: unknown;
}

/**
 * Changes something through the REST API. Everything on screen is refreshed afterwards, because one action
 * often changes several figures: a marked quiz moves the average, the risk level and the review list.
 */
export function useAction<T = unknown>({ done, silent, onSuccess }: { done?: string; silent?: boolean; onSuccess?: (data: T, call: Call) => void } = {}) {
  const queries = useQueryClient();
  const toast = useToast();
  return useMutation<T, unknown, Call>({
    mutationFn: async ({ method = 'post', path, body }) => (await api.request<T>({ method, url: path, data: body })).data,
    onSuccess: (data, call) => {
      if (done) toast.success(done);
      onSuccess?.(data, call);
      void queries.invalidateQueries();
    },
    onError: (error) => {
      if (!silent) toast.failure(error);
      // A conflict means that somebody else was faster, so the screen shows an old state.
      if (axios.isAxiosError(error) && error.response?.status === 409) void queries.invalidateQueries();
    },
  });
}

export function useDownload() {
  const toast = useToast();
  return useMutation({ mutationFn: downloadFile, onError: toast.failure });
}

export function useSubscription() {
  const { role } = useUser();
  return useApi<CurrentSubscription>(role === 'PARENT' ? null : '/subscriptions/current');
}
