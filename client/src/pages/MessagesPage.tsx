import { ArrowLeft, Plus, SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Dialog, FormButtons } from '@/components/Dialog';
import { Pindo } from '@/components/Kanga';
import { Button, EmptyState, FormError, Loaded, PageHeader, Select, TextArea } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useAction, useApi } from '@/hooks/useApi';
import { useI18n } from '@/i18n';

interface Thread { id: string; student: string; with: string; lastMessage: string; updatedAt: string; unread: number }
interface Contact { studentId: string; student: string; personId: string; person: string; about: string }

export function MessagesPage() {
  const { threadId } = useParams();
  const { t, date } = useI18n();
  const { role } = useUser();
  const [params, setParams] = useSearchParams();
  const [writing, setWriting] = useState(params.has('student'));
  const threads = useApi<{ threads: Thread[] }>('/messages/threads', { refetchInterval: 20_000 });
  const close = () => { setWriting(false); if (params.has('student')) setParams({}, { replace: true }); };
  const write = <Button icon={Plus} onClick={() => setWriting(true)}>{t('messages.new')}</Button>;
  return (
    <>
      <div className={threadId ? 'max-lg:hidden' : ''}><PageHeader title={t('messages.title')} actions={write} /></div>
      <Loaded query={threads}>
        {({ threads: list }) => list.length === 0 && !threadId ? <EmptyState title={t('messages.empty')} body={t(role === 'PARENT' ? 'messages.emptyParent' : 'messages.emptyTeacher')} action={write} /> : (
          <div className="panel grid overflow-hidden lg:h-[calc(100dvh-14rem)] lg:min-h-96 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <ul className={`divide-y divide-line overflow-y-auto border-line lg:border-r ${threadId ? 'max-lg:hidden' : ''}`}>
              {list.map((thread) => (
                <li key={thread.id}>
                  <Link to={`/app/messages/${thread.id}`} aria-current={thread.id === threadId ? 'page' : undefined} className="block px-4 py-3.5 hover:bg-sand/60 focus-visible:-outline-offset-2 aria-[current=page]:bg-brand-wash">
                    <span className="flex items-baseline justify-between gap-3"><span className="truncate font-semibold text-navy">{thread.with}</span><span className="shrink-0 text-[13px] text-muted">{date(thread.updatedAt, false)}</span></span>
                    <span className="block text-sm text-brand-dark">{t('messages.about', { name: thread.student })}</span>
                    <span className="flex items-center gap-2"><span className={`truncate text-sm ${thread.unread ? 'font-semibold' : 'text-muted'}`}>{thread.lastMessage}</span>{thread.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brick px-1.5 text-xs font-bold text-white">{thread.unread}</span>}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {threadId ? <Conversation key={threadId} id={threadId} /> : <p className="hidden place-items-center p-8 text-muted lg:grid">{t('messages.pick')}</p>}
          </div>
        )}
      </Loaded>
      <Dialog open={writing} onClose={close} title={t('messages.new')}><Compose studentId={params.get('student')} onClose={close} /></Dialog>
    </>
  );
}

function Conversation({ id }: { id: string }) {
  const { t, time } = useI18n();
  const query = useApi<{ thread: { with: string; student: string; messages: { id: string; body: string; createdAt: string; mine: boolean }[] } }>(`/messages/threads/${id}`, { refetchInterval: 10_000 });
  const [body, setBody] = useState('');
  const send = useAction({ silent: true, onSuccess: () => setBody('') });
  const box = useRef<HTMLDivElement>(null);
  const count = query.data?.thread.messages.length;
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [count]);
  return (
    <section className="flex min-h-[70dvh] flex-col overflow-hidden lg:min-h-0">
      <Loaded query={query}>
        {({ thread }) => (
          <>
            <header className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Link to="/app/messages" className="rounded-md p-2 hover:bg-sand lg:hidden" aria-label={t('common.back')}><ArrowLeft className="size-5" /></Link>
              <div><h2 className="text-lg">{thread.with}</h2><p className="text-sm text-muted">{t('messages.about', { name: thread.student })}</p></div>
            </header>
            <Pindo className="shrink-0 !h-3" />
            <div ref={box} className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5" tabIndex={0} aria-live="polite">
              {thread.messages.map((m) => (
                <div key={m.id} className={`w-fit max-w-[85%] ${m.mine ? 'ml-auto' : ''}`}>
                  <p className={`rounded-lg px-4 py-2.5 whitespace-pre-line ${m.mine ? 'rounded-br-sm bg-navy text-white' : 'rounded-bl-sm bg-sand'}`}>{m.body}</p>
                  <p className={`mt-1 text-[13px] text-muted ${m.mine ? 'text-right' : ''}`}>{time(m.createdAt)}</p>
                </div>
              ))}
            </div>
            <form className="space-y-3 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send.mutate({ path: `/messages/threads/${id}`, body: { body } }); }}>
              <FormError error={send.error} />
              <div className="flex items-end gap-2">
                <label htmlFor="reply" className="sr-only">{t('messages.write')}</label>
                <textarea id="reply" rows={2} className="field resize-none" maxLength={4000} placeholder={t('messages.write')} value={body} onChange={(e) => setBody(e.target.value)} />
                <Button type="submit" icon={SendHorizontal} busy={send.isPending} disabled={!body.trim()}>{t('common.send')}</Button>
              </div>
            </form>
          </>
        )}
      </Loaded>
    </section>
  );
}

function Compose({ studentId, onClose }: { studentId: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const { role } = useUser();
  const navigate = useNavigate();
  const query = useApi<{ contacts: Contact[] }>('/messages/contacts');
  const [chosen, setChosen] = useState('');
  const [body, setBody] = useState('');
  const send = useAction<{ thread: { id: string } }>({ silent: true, done: t('messages.sent'), onSuccess: ({ thread }) => { onClose(); void navigate(`/app/messages/${thread.id}`); } });
  return (
    <Loaded query={query}>
      {({ contacts: all }) => {
        const contacts = studentId ? all.filter((c) => c.studentId === studentId) : all;
        const contact = contacts[Number(chosen || -1)];
        if (!contacts.length) return <p className="text-muted">{t('messages.noContacts')}</p>;
        return (
          <form className="space-y-4.5" onSubmit={(e) => { e.preventDefault(); if (contact) send.mutate({ path: '/messages', body: { studentId: contact.studentId, [role === 'PARENT' ? 'teacherId' : 'parentId']: contact.personId, body } }); }}>
            <FormError error={send.error} />
            <Select label={t('messages.to')} value={chosen} onChange={(e) => setChosen(e.target.value)}>
              <option value="" disabled>{t('common.choose')}</option>
              {contacts.map((c, i) => <option key={i} value={i}>{t('messages.contact', { person: c.person, about: c.about, student: c.student })}</option>)}
            </Select>
            <TextArea label={t('messages.text')} rows={5} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
            <FormButtons onCancel={onClose}><Button type="submit" busy={send.isPending} disabled={!contact || !body.trim()}>{t('common.send')}</Button></FormButtons>
          </form>
        );
      }}
    </Loaded>
  );
}
