import { AnimatePresence, motion } from 'framer-motion';
import { FlaskConical, Info, Plus, SendHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ConfirmDialog } from '@/components/Dialog';
import { Pindo } from '@/components/Kanga';
import { RichText } from '@/components/RichText';
import { Badge, Button, FormError, Loaded, PageHeader, PremiumNotice } from '@/components/ui';
import { useAction, useApi, useSubscription } from '@/hooks/useApi';
import { useI18n } from '@/i18n';
import { problemOf } from '@/services/api';
import type { Language } from '@/services/types';

interface Message { id: string; sender: 'STUDENT' | 'TUTOR'; content: string; provider: string | null }
interface Conversation { id: string; title: string; updatedAt: string; messages?: Message[] }

export function TutorPage() {
  const { t, language: appLanguage, date } = useI18n();
  const status = useApi<{ live: boolean }>('/tutor/status');
  const subscription = useSubscription();
  const list = useApi<{ conversations: Conversation[] }>('/tutor/conversations');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [asked, setAsked] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>(appLanguage);
  const [deleting, setDeleting] = useState<string | null>(null);
  const current = useApi<{ conversation: Conversation }>(openId && `/tutor/conversations/${openId}`);
  const end = useRef<HTMLDivElement>(null);
  const ask = useAction<{ conversation: Conversation }>({ silent: true, onSuccess: ({ conversation }) => setOpenId(conversation.id) });
  const remove = useAction({ done: t('common.deleted'), onSuccess: () => { if (deleting === openId) setOpenId(null); setDeleting(null); } });
  const messages = (openId && current.data?.conversation.messages) || [];
  // The question stays on screen until the stored conversation, which includes it, has arrived.
  const pending = asked && !messages.some((m) => m.content === asked && m.sender === 'STUDENT') ? asked : null;

  useEffect(() => { if (messages.length || pending) end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length, pending]);
  const send = (question: string) => {
    if (!question.trim() || ask.isPending) return;
    setAsked(question.trim());
    setDraft('');
    ask.mutate({ path: '/tutor/ask', body: { question, language, conversationId: openId ?? undefined } }, { onError: () => { setAsked(null); setDraft(question); } });
  };
  const start = (id: string | null) => { setOpenId(id); setAsked(null); ask.reset(); };
  const topics = (problemOf(ask.error).details as { topics?: string[] } | undefined)?.topics;

  if (subscription.data?.premium === false) return <><PageHeader title={t('tutor.title')} /><PremiumNotice /></>;
  return (
    <>
      <PageHeader title={t('tutor.title')} actions={openId && <Button variant="outline" icon={Plus} onClick={() => start(null)}>{t('tutor.new')}</Button>} />
      {status.data && (
        <p className={`mb-5 flex items-start gap-3 rounded-lg px-4 py-3 text-[15px] ${status.data.live ? 'bg-brand-wash text-brand-dark' : 'bg-marigold-wash text-marigold-ink'}`}>
          {status.data.live ? <Info className="mt-0.5 size-5 shrink-0" aria-hidden /> : <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />}{t(status.data.live ? 'tutor.live' : 'tutor.demo')}
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section className="panel flex min-h-[60dvh] flex-col overflow-hidden" aria-label={t('tutor.title')}>
          <Pindo />
          <div className="flex-1 space-y-5 p-5 sm:p-6" aria-live="polite">
            {!openId && !pending && (
              <div className="py-6">
                <p lang="sw" className="display text-[2.2rem] leading-tight text-navy italic">{t('tutor.saying')}</p>
                <p className="mt-1 text-muted">{t('tutor.sayingMeaning')}</p>
                <p className="mt-8 mb-2.5 text-sm font-semibold">{t('tutor.start')}</p>
                <div className="flex flex-wrap gap-2.5">{(['tutor.ex1', 'tutor.ex2', 'tutor.ex3', 'tutor.ex4'] as const).map((key) => <Button key={key} small variant="outline" onClick={() => send(t(key))} className="!whitespace-normal">{t(key)}</Button>)}</div>
              </div>
            )}
            {openId && !current.data && !pending && <Loaded query={current}>{() => null}</Loaded>}
            {messages.map((m) => <Bubble key={m.id} message={m} />)}
            {pending && <Bubble message={{ id: 'pending', sender: 'STUDENT', content: pending, provider: null }} />}
            {ask.isPending && <p className="flex items-center gap-2.5 text-[15px] text-muted"><span className="flex gap-1" aria-hidden>{[0, 1, 2].map((i) => <motion.span key={i} className="size-2 rounded-full bg-brand" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.18 }} />)}</span>{t('tutor.thinking')}</p>}
            {!!ask.error && <div className="space-y-3"><FormError error={ask.error} />{topics && <div><p className="mb-2 text-sm font-semibold">{t('tutor.topics')}</p><div className="flex flex-wrap gap-2">{topics.map((topic) => <Button key={topic} small variant="outline" onClick={() => setDraft(topic)}>{topic}</Button>)}</div></div>}</div>}
            <div ref={end} />
          </div>
          <form className="border-t border-line bg-paper/60 p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); send(draft); }}>
            <label htmlFor="question" className="sr-only">{t('tutor.ask')}</label>
            <textarea id="question" rows={2} maxLength={2000} className="field resize-none" placeholder={t('tutor.placeholder')} value={draft} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(draft); } }} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-muted">{t('tutor.answerIn')}
                <select className="field !w-auto !py-1.5" value={language} onChange={(e) => setLanguage(e.target.value as Language)}><option value="EN">{t('language.EN')}</option><option value="SW">{t('language.SW')}</option></select>
              </label>
              <Button type="submit" icon={SendHorizontal} busy={ask.isPending} disabled={!draft.trim()}>{t('tutor.send')}</Button>
            </div>
          </form>
        </section>
        {!!list.data?.conversations.length && (
          <aside>
            <h2 className="mb-3 text-lg">{t('tutor.history')}</h2>
            <ul className="space-y-1">
              <AnimatePresence initial={false}>
                {list.data.conversations.map((c) => (
                  <motion.li key={c.id} exit={{ opacity: 0 }} className={`flex items-center rounded-md ${c.id === openId ? 'bg-brand-wash' : 'hover:bg-sand'}`}>
                    <button type="button" onClick={() => start(c.id)} aria-current={c.id === openId || undefined} className="min-w-0 flex-1 px-3 py-2 text-left"><span className="block truncate text-[15px]">{c.title}</span><span className="text-[13px] text-muted">{date(c.updatedAt, false)}</span></button>
                    <button type="button" onClick={() => setDeleting(c.id)} aria-label={`${t('common.delete')}: ${c.title}`} className="mr-1 rounded p-2 text-muted hover:text-brick"><Trash2 className="size-4" /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </aside>
        )}
      </div>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={t('tutor.deleteTitle')} body={t('tutor.deleteBody')} confirm={t('common.delete')} busy={remove.isPending} onConfirm={() => remove.mutate({ method: 'delete', path: `/tutor/conversations/${deleting}` })} />
    </>
  );
}

function Bubble({ message }: { message: Message }) {
  const { t } = useI18n();
  if (message.sender === 'STUDENT') return <p className="ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-navy px-4 py-2.5 whitespace-pre-line text-white">{message.content}</p>;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="max-w-[44rem]">
      <div className="mb-2"><Badge tone={message.provider === 'DEMO' ? 'amber' : 'blue'} icon={message.provider === 'DEMO' ? FlaskConical : undefined}>{t(message.provider === 'DEMO' ? 'tutor.demoReply' : 'tutor.liveReply')}</Badge></div>
      <RichText text={message.content} />
    </motion.div>
  );
}
