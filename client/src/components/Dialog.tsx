import * as Radix from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import { useReturnFocus } from '@/hooks/usePage';
import { useI18n } from '@/i18n';

export function Dialog({ open, onClose, title, description, children, wide }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  const returnFocus = useReturnFocus(open);
  const body = useRef<HTMLDivElement>(null);
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <AnimatePresence>
        {open && (
          <Radix.Portal forceMount>
            <Radix.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-navy/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
            </Radix.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
              <Radix.Content asChild forceMount onCloseAutoFocus={returnFocus} onPointerDownOutside={(event) => { if (body.current?.querySelector('form')) event.preventDefault(); /* A slip of the finger must not throw typed text away. */ }} {...(description ? {} : { 'aria-describedby': undefined })}>
                <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, pointerEvents: 'none' }} transition={{ duration: 0.2, ease: 'easeOut' }}
                  className={`pointer-events-auto flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl bg-white shadow-2xl sm:rounded-xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
                  <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                    <div>
                      <Radix.Title className="text-xl">{title}</Radix.Title>
                      {description && <Radix.Description className="mt-1 text-[15px] text-muted">{description}</Radix.Description>}
                    </div>
                    <Radix.Close className="-mr-1.5 rounded-md p-1.5 text-muted hover:bg-sand hover:text-navy" aria-label={t('common.close')}><X className="size-5" /></Radix.Close>
                  </div>
                  <div ref={body} className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
                </motion.div>
              </Radix.Content>
            </div>
          </Radix.Portal>
        )}
      </AnimatePresence>
    </Radix.Root>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, body, confirm, busy, danger = true }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: string; confirm: string; busy?: boolean; danger?: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} description={body}>
      <FormButtons onCancel={onClose}><Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirm}</Button></FormButtons>
    </Dialog>
  );
}

export function FormButtons({ onCancel, children }: { onCancel: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return <div className="flex flex-wrap justify-end gap-2.5"><Button variant="outline" onClick={onCancel}>{t('common.cancel')}</Button>{children}</div>;
}
