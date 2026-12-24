import { useId } from 'react';

/**
 * The border strip (pindo) of a kanga, the printed cloth that always carries a Kiswahili saying.
 * It marks the few places where EduAI speaks in its own voice. Decoration only, so it is hidden from screen readers.
 */
export function Pindo({ className = '', vertical = false, tone = 'navy' }: { className?: string; vertical?: boolean; tone?: 'navy' | 'paper' }) {
  const id = useId();
  const [ground, first, second] = tone === 'navy' ? ['#0f2340', '#0b7a75', '#faf7f1'] : ['#faf7f1', '#0b7a75', '#0f2340'];
  return (
    <svg aria-hidden className={`block ${vertical ? 'h-full w-6' : 'h-6 w-full'} ${className}`}>
      <defs>
        <pattern id={id} width="48" height="24" patternUnits="userSpaceOnUse" patternTransform={vertical ? 'rotate(90) translate(0 -24)' : undefined}>
          <rect width="48" height="24" fill={ground} />
          <path d="M0 0h48v2.5H0zM0 21.5h48V24H0z" fill={first} />
          <path d="M24 4l12 8-12 8-12-8z" fill={first} />
          <path d="M24 8l6 4-6 4-6-4z" fill={second} />
          <circle cx="24" cy="12" r="1.7" fill="#e3a72f" />
          <path d="M0 5l8 7-8 7zM48 5l-8 7 8 7z" fill="#e3a72f" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** A whole cloth: border, centre motif and the saying (jina) beneath it. Used where a screen has nothing else to show. */
export function KangaMotif({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 72" aria-hidden className={className}>
      <rect x="1" y="1" width="118" height="70" rx="4" fill="#fff" stroke="#0f2340" strokeWidth="2" />
      <rect x="7" y="7" width="106" height="58" fill="none" stroke="#0b7a75" strokeWidth="3" strokeDasharray="6 3" />
      <path d="M60 16l22 20-22 20-22-20z" fill="#0b7a75" />
      <path d="M60 24l13 12-13 12-13-12z" fill="#faf7f1" />
      <circle cx="60" cy="36" r="4.5" fill="#e3a72f" />
      <path d="M16 28l9 8-9 8zM104 28l-9 8 9 8z" fill="#0f2340" />
    </svg>
  );
}

export function Logo({ onNavy = false }: { onNavy?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <path d="M16 1l15 15-15 15L1 16z" fill="#0b7a75" />
        <path d="M16 8l8 8-8 8-8-8z" fill="#faf7f1" />
        <circle cx="16" cy="16" r="3" fill="#e3a72f" />
      </svg>
      <span className={`font-display text-[19px] leading-none font-semibold ${onNavy ? 'text-white' : 'text-navy'}`}>EduAI Tanzania</span>
    </span>
  );
}
