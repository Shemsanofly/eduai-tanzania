import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { errorText } from '@/services/error-text';

interface Toast {
  id: number;
  tone: 'good' | 'bad';
  text: string;
}
const ToastContext = createContext<{ success: (text: string) => void; failure: (error: unknown) => void } | null>(null);
let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const i18n = useI18n();
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);
  const show = useCallback((tone: Toast['tone'], text: string) => {
    const id = (nextId += 1);
    setToasts((list) => [...list.slice(-2), { id, tone, text }]);
    setTimeout(() => dismiss(id), tone === 'good' ? 4000 : 8000);
  }, [dismiss]);
  const value = useMemo(() => ({ success: (text: string) => show('good', text), failure: (error: unknown) => show('bad', errorText(error, i18n)) }), [show, i18n]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end">
        <AnimatePresence>
          {toasts.map(({ id, tone, text }) => (
            <motion.div key={id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-lg px-4 py-3 text-[15px] shadow-float ${tone === 'good' ? 'bg-navy text-white' : 'bg-brick text-white'}`}>
              {tone === 'good' ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden /> : <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />}
              <span>{text}</span>
              <button type="button" onClick={() => dismiss(id)} className="-mr-1 rounded p-0.5 hover:bg-white/15" aria-label={i18n.t('common.close')}><X className="size-4" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast needs a ToastProvider');
  return context;
}
