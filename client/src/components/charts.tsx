import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { useI18n } from '@/i18n';

/** Checked with a colour-vision simulation: neighbouring series stay apart for every common type of colour blindness. */
export const SERIES = ['#008A7E', '#C08008', '#4A5FA8'] as const;
const MUTED = '#566175';
const GRID = '#e8e2d6';
const axis = { tick: { fill: MUTED, fontSize: 13 }, axisLine: false, tickLine: false } as const;

/** Every chart also exists as a table, for screen readers and for anyone who wants the exact figures. */
function Figure({ label, height, head, rows, children }: { label: string; height: number; head: string[]; rows: (string | number)[][]; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <figure>
      <div style={{ height }} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>{children as never}</ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="text-teal-dark underline-offset-2 hover:underline">{t('common.showTable')}</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left">
            <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line py-1.5 pr-4 font-semibold text-muted">{h}</th>)}</tr></thead>
            <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border-b border-line/60 py-1.5 pr-4 tabular-nums">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function Tip({ active, payload, title, percent }: Partial<TooltipContentProps<number, string>> & { title: (row: Record<string, unknown>) => string; percent?: boolean }) {
  const first = payload?.[0];
  if (!active || !first) return null;
  return (
    <div className="max-w-60 rounded-md border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-muted">{title(first.payload as Record<string, unknown>)}</p>
      {payload!.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-ink">
          <span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden />
          {payload!.length > 1 && <span>{p.name}</span>}
          <strong className="tabular-nums">{Math.round(Number(p.value))}{percent && '%'}</strong>
        </p>
      ))}
    </div>
  );
}

export function ScoreLine({ points, label }: { points: { at: string; score: number; title: string; course?: string }[]; label: string }) {
  const { t, date } = useI18n();
  const still = useReducedMotion() ?? false;
  const key = JSON.stringify(points);
  // A new array on every render would restart the drawing animation each time.
  const data = useMemo(() => points.map((p, i) => ({ ...p, i })), [key]);
  return (
    <Figure label={label} height={260} head={[t('common.date'), t('common.name'), t('common.score')]} rows={points.map((p) => [date(p.at), p.course ? `${p.title} (${p.course})` : p.title, `${Math.round(p.score)}%`])}>
      <LineChart data={data} margin={{ top: 12, right: 20, left: -8, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="i" {...axis} tickFormatter={(i: number) => (data[i] ? date(data[i].at, false) : '')} minTickGap={24} padding={{ left: 14, right: 4 }} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} width={52} {...axis} />
        <Tooltip cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} content={(props) => <Tip {...(props as never as TooltipContentProps<number, string>)} percent title={(row) => `${String(row.title)}, ${date(String(row.at))}`} />} />
        <Line type="linear" dataKey="score" name={t('common.score')} stroke={SERIES[0]} strokeWidth={2.5} dot={{ r: 4.5, fill: SERIES[0], stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={!still} animationDuration={700} />
      </LineChart>
    </Figure>
  );
}

export function UsageLines({ rows, series, label }: { rows: { day: string; [key: string]: string | number }[]; series: { key: string; name: string }[]; label: string }) {
  const { t, date } = useI18n();
  const still = useReducedMotion() ?? false;
  return (
    <Figure label={label} height={280} head={[t('common.date'), ...series.map((s) => s.name)]} rows={rows.map((r) => [date(r.day), ...series.map((s) => r[s.key]!)])}>
      <LineChart data={rows} margin={{ top: 8, right: 20, left: -20, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" {...axis} tickFormatter={(d: string) => date(d, false)} minTickGap={28} padding={{ left: 14, right: 4 }} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} content={(props) => <Tip {...(props as never as TooltipContentProps<number, string>)} title={(row) => date(String(row.day))} />} />
        <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 14, paddingTop: 8 }} formatter={(name: string) => <span style={{ color: '#17253d' }}>{name}</span>} />
        {series.map((s, i) => <Line key={s.key} type="linear" dataKey={s.key} name={s.name} stroke={SERIES[i]} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={!still} animationDuration={700} />)}
      </LineChart>
    </Figure>
  );
}

const PHONE = '(max-width: 639px)';
const useNarrow = () => useSyncExternalStore((changed) => { const query = window.matchMedia(PHONE); query.addEventListener('change', changed); return () => query.removeEventListener('change', changed); }, () => window.matchMedia(PHONE).matches);

/** One bar per name. On a phone the bars lie down, because long names do not fit side by side. */
export function Columns({ data, label, unit }: { data: { name: string; value: number }[]; label: string; unit: string }) {
  const { t } = useI18n();
  const still = useReducedMotion() ?? false;
  const narrow = useNarrow();
  if (!data.length) return <p className="text-muted">{t('report.noResults')}</p>;
  return (
    <Figure label={label} height={narrow ? data.length * 48 + 8 : 240} head={[t('common.name'), unit]} rows={data.map((d) => [d.name, d.value])}>
      <BarChart data={data} layout={narrow ? 'vertical' : 'horizontal'} margin={narrow ? { top: 0, right: 36, left: 0, bottom: 0 } : { top: 22, right: 4, left: 4, bottom: 0 }}>
        {narrow ? <YAxis type="category" dataKey="name" width={112} {...axis} interval={0} /> : <XAxis dataKey="name" {...axis} interval={0} />}
        {narrow ? <XAxis type="number" hide allowDecimals={false} /> : <YAxis hide allowDecimals={false} />}
        <Tooltip cursor={{ fill: '#f1ebdf99' }} content={(props) => <Tip {...(props as never as TooltipContentProps<number, string>)} title={(row) => String(row.name)} />} />
        <Bar dataKey="value" name={unit} fill={SERIES[0]} radius={narrow ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={narrow ? 22 : 44} isAnimationActive={!still} animationDuration={600}>
          <LabelList dataKey="value" position={narrow ? 'right' : 'top'} fill="#17253d" fontSize={14} fontWeight={600} />
        </Bar>
      </BarChart>
    </Figure>
  );
}

/** Marks per topic. The length and the number carry the value, so colour is only a hint for weak topics. */
export function TopicBars({ topics }: { topics: { topic: string; mastery: number | null }[] }) {
  const { percent, t } = useI18n();
  return (
    <ul className="space-y-3.5">
      {topics.map(({ topic, mastery }) => (
        <li key={topic}>
          <div className="mb-1.5 flex justify-between gap-4 text-[15px]"><span>{topic}</span><span className={`tabular-nums ${mastery === null ? 'text-muted' : 'font-semibold'}`}>{percent(mastery)}</span></div>
          <div className="h-2 rounded-full bg-sand" role="img" aria-label={`${topic}: ${mastery === null ? t('common.noValue') : `${Math.round(mastery)}%`}`}>
            {mastery !== null && <div className={`h-full rounded-full ${mastery < 50 ? 'bg-brick' : 'bg-[#008A7E]'}`} style={{ width: `${Math.max(mastery, 2)}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
