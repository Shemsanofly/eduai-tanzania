import { AnimatePresence, motion } from 'framer-motion';
import { CircleCheck, CircleX, Clock, Download, FlaskConical, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog, Dialog, FormButtons } from '@/components/Dialog';
import { Badge, Button, FormError, Input, Loaded, PageHeader, Panel, Section, Table, type Tone } from '@/components/ui';
import { useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAction, useApi, useDownload } from '@/hooks/useApi';
import { useI18n, type TextKey } from '@/i18n';
import type { CurrentSubscription, MobileProvider, Payment, Plan, SubStatus } from '@/services/types';

const tone: Record<SubStatus, Tone> = { ACTIVE: 'teal', PENDING_PAYMENT: 'amber', VERIFYING: 'amber', PAYMENT_FAILED: 'brick', EXPIRED: 'brick', CANCELLED: 'plain' };

export function SubscriptionSummary({ current }: { current: CurrentSubscription }) {
  const { t, pick, date, has } = useI18n();
  const { subscription: s } = current;
  if (!s) return null;
  const payment = s.payments[0];
  const reason = `sub.reason.${payment?.failureReason}`;
  const Icon = s.status === 'ACTIVE' ? CircleCheck : s.status === 'PENDING_PAYMENT' || s.status === 'VERIFYING' ? Clock : CircleX;
  return (
    <div className="panel flex items-start gap-4 p-5">
      <Icon className={`mt-0.5 size-7 shrink-0 ${s.status === 'ACTIVE' ? 'text-teal' : tone[s.status] === 'brick' ? 'text-brick' : 'text-marigold-ink'}`} aria-hidden />
      <div>
        <h2 className="flex flex-wrap items-center gap-2.5 text-xl">{pick(s.plan.nameEn, s.plan.nameSw)} <Badge tone={tone[s.status]}>{t(`sub.status.${s.status}`)}</Badge></h2>
        <p className="mt-1">
          {s.status === 'ACTIVE' && s.expiry && t('sub.activeUntil', { date: date(s.expiry) })}
          {s.status === 'EXPIRED' && s.expiry && t('sub.expired', { date: date(s.expiry) })}
          {(s.status === 'PENDING_PAYMENT' || s.status === 'VERIFYING') && t('sub.pending', { phone: payment?.phone ?? '' })}
          {s.status === 'PAYMENT_FAILED' && <>{has(reason) && t(reason)} {t('sub.failed')}</>}
        </p>
      </div>
    </div>
  );
}

type Paying = { plan: Plan; mode: 'new' | 'retry' | 'renew' };

export function SubscriptionPage() {
  const { t, pick, money, n } = useI18n();
  const query = useApi<CurrentSubscription>('/subscriptions/current', { refetchInterval: ({ state }) => (['PENDING_PAYMENT', 'VERIFYING'].includes(state.data?.subscription?.status ?? '') ? 5000 : false) });
  const plans = useApi<{ plans: Plan[] }>('/public/plans');
  const [paying, setPaying] = useState<Paying | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const cancel = useAction({ done: t('sub.cancelled'), onSuccess: () => setCancelling(false) });
  const expire = useAction({ done: t('sub.expireDone') });
  return (
    <>
      <PageHeader title={t('sub.title')}>{t('sub.intro')}</PageHeader>
      <Loaded query={query}>
        {(current) => {
          const { subscription: s, gateway } = current;
          const payment = s?.payments[0];
          const choosing = !s || s.status === 'CANCELLED' || s.status === 'EXPIRED';
          return (
            <div className="space-y-9">
              {gateway.simulated && <p className="flex items-start gap-3 rounded-lg bg-marigold-wash px-4 py-3 text-marigold-ink"><FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />{t('sub.sandbox')}</p>}
              {s && s.status !== 'CANCELLED' && (
                <div className="space-y-4">
                  <SubscriptionSummary current={current} />
                  <div className="flex flex-wrap gap-2.5">
                    {s.status === 'PAYMENT_FAILED' && <Button icon={RefreshCw} onClick={() => setPaying({ plan: s.plan, mode: 'retry' })}>{t('sub.retry')}</Button>}
                    {payment && s.status === 'PAYMENT_FAILED' && mayStillArrive(payment) && <CheckButton payment={payment} />}
                    {s.status === 'EXPIRED' && <Button icon={RefreshCw} onClick={() => setPaying({ plan: s.plan, mode: 'renew' })}>{t('sub.renew')}</Button>}
                    {(s.status === 'PAYMENT_FAILED' || s.status === 'EXPIRED') && <Button variant="dangerQuiet" onClick={() => setCancelling(true)}>{t('sub.cancel')}</Button>}
                    {s.status === 'ACTIVE' && gateway.simulated && <Button small variant="outline" icon={FlaskConical} busy={expire.isPending} onClick={() => expire.mutate({ path: '/sandbox/expire' })}>{t('sub.expire')}</Button>}
                  </div>
                </div>
              )}
              <AnimatePresence>{s?.status === 'PENDING_PAYMENT' && payment?.status === 'PENDING' && (gateway.simulated ? <SandboxPhone key={payment.id} payment={payment} /> : <CheckButton key={payment.id} payment={payment} />)}</AnimatePresence>
              {choosing && (
                <Section title={t('sub.choose')}>
                  <Loaded query={plans}>
                    {({ plans: list }) => (
                      <ul className="grid gap-4 md:grid-cols-3">
                        {list.map((plan) => (
                          <li key={plan.id} className={`panel flex flex-col p-6 ${plan.featured ? '!border-2 !border-teal' : ''}`}>
                            <h3 className="text-xl">{pick(plan.nameEn, plan.nameSw)}</h3>
                            <p className="numeral mt-2 text-3xl font-semibold text-navy">{money(plan.priceTzs)}</p>
                            <p className="text-[15px] text-muted">{n('count.days', plan.durationDays)}</p>
                            <p className="mt-3 mb-5 flex-1">{pick(plan.descriptionEn, plan.descriptionSw)}</p>
                            <Button variant={plan.featured ? 'primary' : 'outline'} onClick={() => setPaying({ plan, mode: s?.status === 'EXPIRED' ? 'renew' : 'new' })}>{t('sub.select', { name: pick(plan.nameEn, plan.nameSw) })}</Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Loaded>
                </Section>
              )}
              <PaymentHistory />
              <Dialog open={!!paying} onClose={() => setPaying(null)} title={paying ? t('sub.pay', { name: pick(paying.plan.nameEn, paying.plan.nameSw) }) : ''} description={paying ? t('sub.payBody', { amount: money(paying.plan.priceTzs), days: n('count.days', paying.plan.durationDays).toLowerCase() }) : undefined}>
                {paying && <PayForm {...paying} subscriptionId={s?.id} onClose={() => setPaying(null)} />}
              </Dialog>
              {s && <ConfirmDialog open={cancelling} onClose={() => setCancelling(false)} title={t('sub.cancelTitle')} body={t('sub.cancelBody')} confirm={t('sub.cancel')} busy={cancel.isPending} onConfirm={() => cancel.mutate({ path: `/subscriptions/${s.id}/cancel` })} />}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

const providers: MobileProvider[] = ['MPESA', 'AIRTEL_MONEY', 'TIGO_PESA'];

function PayForm({ plan, mode, subscriptionId, onClose }: Paying & { subscriptionId?: string; onClose: () => void }) {
  const { t } = useI18n();
  const user = useUser();
  const [provider, setProvider] = useState<MobileProvider>('MPESA');
  const [phone, setPhone] = useState(user.phone ?? '');
  const pay = useAction({ silent: true, done: t('sub.requested'), onSuccess: onClose });
  const path = mode === 'new' ? '/subscriptions' : `/subscriptions/${subscriptionId}/${mode}`;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); pay.mutate({ path, body: { provider, phone, ...(mode === 'retry' ? {} : { planCode: plan.code }) } }); }}>
      <FormError error={pay.error} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t('sub.provider')}</legend>
        <div className="grid grid-cols-3 gap-2.5">
          {providers.map((p) => (
            <label key={p} className="flex min-h-14 cursor-pointer items-center justify-center rounded-md border border-[#b9b2a3] px-2 text-center text-[15px] font-semibold text-navy has-checked:border-teal has-checked:bg-teal-wash has-focus-visible:outline-2 has-focus-visible:outline-teal">
              <input type="radio" name="provider" className="sr-only" checked={provider === p} onChange={() => setProvider(p)} />{t(`provider.${p}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <Input type="tel" label={t('sub.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0754 123 456" autoComplete="tel" />
      <FormButtons onCancel={onClose}><Button type="submit" busy={pay.isPending}>{t('sub.request')}</Button></FormButtons>
    </form>
  );
}

/** Stands in for the payer's handset. The gateway then calls back and the server verifies, exactly as with a real operator. */
function SandboxPhone({ payment }: { payment: Payment }) {
  const { t, money } = useI18n();
  const confirm = useAction();
  const answer = (outcome: 'PAY' | 'DECLINE' | 'WRONG_AMOUNT') => confirm.mutate({ path: '/sandbox/confirm-pin', body: { reference: payment.reference, outcome } });
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid items-center gap-7 rounded-lg bg-sand p-6 md:grid-cols-[1fr_19rem]" aria-label={t('sub.phoneTitle')}>
      <div><h2 className="flex items-center gap-2.5 text-xl"><FlaskConical className="size-5 text-marigold-ink" aria-hidden />{t('sub.phoneTitle')}</h2><p className="mt-1.5 max-w-md">{t('sub.phoneBody', { phone: payment.phone })}</p></div>
      <div className="rounded-[1.75rem] border-[7px] border-navy bg-white p-4 pt-3">
        <span className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-navy/25" aria-hidden />
        <p className="text-sm font-semibold text-muted">{t(`provider.${payment.provider}`)}</p>
        <p className="mt-1 mb-4 break-words">{t('sub.prompt', { amount: money(payment.amount), reference: payment.reference })}</p>
        <div className="grid gap-2">
          <Button busy={confirm.isPending} onClick={() => answer('PAY')}>{t('sub.outcome.PAY')}</Button>
          <Button variant="outline" disabled={confirm.isPending} onClick={() => answer('DECLINE')}>{t('sub.outcome.DECLINE')}</Button>
          <Button variant="outline" disabled={confirm.isPending} onClick={() => answer('WRONG_AMOUNT')}>{t('sub.outcome.WRONG_AMOUNT')}</Button>
        </div>
      </div>
    </motion.section>
  );
}
/** The request ended without an answer, but the operator may have taken the money all the same. */
const mayStillArrive = (payment: Payment) => payment.failureReason === 'TIMED_OUT' || payment.failureReason === 'GATEWAY_UNAVAILABLE';
function CheckButton({ payment }: { payment: Payment }) {
  const { t } = useI18n();
  const toast = useToast();
  const check = useAction<{ payment: Payment }>({ onSuccess: (data) => { if (data.payment.status === payment.status && data.payment.failureReason === payment.failureReason) toast.success(t('sub.nothingYet')); } });
  return <Button variant="outline" icon={RefreshCw} busy={check.isPending} onClick={() => check.mutate({ path: `/payments/${payment.id}/check` })}>{t('sub.check')}</Button>;
}

function PaymentHistory() {
  const { t, time, money, language, has, pick } = useI18n();
  const query = useApi<{ payments: Payment[] }>('/payments');
  const download = useDownload();
  return (
    <Section title={t('sub.history')}>
      <Loaded query={query}>
        {({ payments }) => payments.length === 0 ? <Panel><p className="text-muted">{t('sub.noHistory')}</p></Panel> : (
          <Table caption={t('sub.history')} head={[t('common.date'), t('sub.plan'), t('sub.amount'), t('sub.provider'), t('common.status'), t('sub.receipt')]}>
            {payments.map((p) => {
              const reason = `sub.reason.${p.failureReason}`;
              return (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{time(p.createdAt)}</td>
                  <td>{pick(p.planName, p.planNameSw)}<br /><span className="text-[13px] text-muted">{p.reference}</span></td>
                  <td className="whitespace-nowrap tabular-nums">{money(p.amount)}</td>
                  <td>{t(`provider.${p.provider}`)}{p.simulated && <span className="block text-[13px] text-muted">{t('sub.simulated')}</span>}</td>
                  <td><Badge tone={p.status === 'VERIFIED' ? 'teal' : p.status === 'FAILED' ? 'brick' : 'amber'}>{t(`sub.pay.${p.status}`)}</Badge>{has(reason) && <span className="mt-1 block max-w-56 text-[13px] text-muted">{t(reason as TextKey)}</span>}</td>
                  <td>{p.receiptNumber ? <Button small variant="quiet" icon={Download} aria-label={`${t('sub.receipt')} ${p.receiptNumber}`} busy={download.isPending} onClick={() => download.mutate(`/payments/${p.id}/receipt.pdf?lang=${language}`)}>PDF</Button> : '-'}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </Loaded>
    </Section>
  );
}
