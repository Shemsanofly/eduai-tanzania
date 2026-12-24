import * as Menu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import type { Notice } from '@/services/types';

export const useNotifications = () => useApi<{ notifications: Notice[]; unread: number }>('/notifications', { refetchInterval: 30_000 });

/** Marks a notification as read and opens what it is about. */
export function useOpenNotice() {
  const navigate = useNavigate();
  const action = useAction({ silent: true });
  return (notice: Notice) => {
    if (!notice.readAt) action.mutate({ path: `/notifications/${notice.id}/read` });
    if (notice.link) void navigate(notice.link);
  };
}

export function NotificationBell() {
  const { t, pick, time } = useI18n();
  const navigate = useNavigate();
  const { data } = useNotifications();
  const open = useOpenNotice();
  const unread = data?.unread ?? 0;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="relative rounded-md p-2.5 text-navy hover:bg-sand" aria-label={t('notifications.unread', { count: unread })}>
        <Bell className="size-5" aria-hidden />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key={unread} initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className="absolute top-1 right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brick px-1 text-[11px] font-bold text-white" aria-hidden>
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={8} collisionPadding={12} className="z-40 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-lg border border-line bg-white shadow-xl">
          <p className="border-b border-line px-4 py-3 font-display text-lg font-semibold text-navy">{t('notifications.title')}</p>
          <div className="max-h-96 overflow-y-auto">
            {data?.notifications.slice(0, 6).map((notice) => (
              <Menu.Item key={notice.id} onSelect={() => open(notice)} className="flex cursor-pointer gap-3 border-b border-line/70 px-4 py-3 outline-none data-highlighted:bg-teal-wash/60">
                <span className={`mt-2 size-2 shrink-0 rounded-full ${notice.readAt ? 'bg-transparent' : 'bg-teal'}`} aria-hidden />
                <span className="min-w-0">
                  <span className={`block text-[15px] ${notice.readAt ? '' : 'font-semibold text-navy'}`}>{pick(notice.titleEn, notice.titleSw)}</span>
                  <span className="line-clamp-2 text-sm text-muted">{pick(notice.bodyEn, notice.bodySw)}</span>
                  <span className="text-[13px] text-muted">{time(notice.createdAt)}</span>
                </span>
              </Menu.Item>
            ))}
            {data?.notifications.length === 0 && <p className="px-4 py-8 text-center text-[15px] text-muted">{t('notifications.empty')}</p>}
          </div>
          <Menu.Item onSelect={() => void navigate('/app/notifications')} className="cursor-pointer px-4 py-3 text-center text-[15px] font-semibold text-teal-dark outline-none data-highlighted:bg-teal-wash/60">{t('notifications.all')}</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
