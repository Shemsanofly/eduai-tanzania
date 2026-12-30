import { useId } from 'react';

/**
 * The border strip (pindo) of a kanga, the printed cloth that always carries a Kiswahili saying.
 * It marks the few places where EduAI speaks in its own voice. Decoration only, so it is hidden from screen readers.
 */
export function Pindo({ className = '' }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={`block h-6 w-full ${className}`}>
      <defs>
        <pattern id={id} width="48" height="24" patternUnits="userSpaceOnUse">
          <rect width="48" height="24" fill="#1a3a7a" />
          <path d="M0 0h48v2.5H0zM0 21.5h48V24H0z" fill="#8fb4ff" />
          <path d="M24 4l12 8-12 8-12-8z" fill="#8fb4ff" />
          <path d="M24 8l6 4-6 4-6-4z" fill="#0a1c40" />
          <circle cx="24" cy="12" r="1.7" fill="#f5b82e" />
          <path d="M0 5l8 7-8 7zM48 5l-8 7 8 7z" fill="#f5b82e" />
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
      <rect x="1" y="1" width="118" height="70" rx="10" fill="#1a3a7a" />
      <rect x="8" y="8" width="104" height="56" rx="5" fill="none" stroke="#8fb4ff" strokeWidth="2.5" strokeDasharray="6 3" />
      <path d="M60 14l24 22-24 22-24-22z" fill="#8fb4ff" />
      <path d="M60 24l13 12-13 12-13-12z" fill="#0a1c40" />
      <circle cx="60" cy="36" r="4.5" fill="#f5b82e" />
      <path d="M17 28l9 8-9 8zM103 28l-9 8 9 8z" fill="#f5b82e" />
    </svg>
  );
}

/** The centre motif of the cloth, drawn as thin lines that spread like rings on water. For dark surfaces only. */
export function Diamonds({ className = '', centre = false }: { className?: string; centre?: boolean }) {
  return (
    <svg viewBox="0 0 240 240" aria-hidden className={`pointer-events-none ${className}`} fill="none" stroke="#a9c4ff">
      {[24, 48, 72, 96, 119].map((r, i) => <path key={r} d={`M120 ${120 - r}l${r} ${r}-${r} ${r}-${r}-${r}z`} strokeOpacity={0.42 - i * 0.08} strokeWidth="1.2" />)}
      {centre && <circle cx="120" cy="120" r="4" fill="#f5b82e" stroke="none" />}
    </svg>
  );
}

/** Three swells where dark water meets the page: "Elimu ni bahari", education is an ocean. */
export function Waves({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden className={`block h-12 w-full sm:h-20 ${className}`}>
      <path d="M0 26C220 2 430 58 720 34s470-34 720-6v62H0z" fill="#2558c9" fillOpacity="0.55" />
      <path d="M0 46C260 18 500 74 780 50s450-22 660-4v44H0z" fill="#8fb4ff" fillOpacity="0.45" />
      <path d="M0 62c240-20 520 24 800 6s450-16 640 0v22H0z" fill="#f8f9fc" />
    </svg>
  );
}

export function Logo({ onNavy = false }: { onNavy?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#1a3a7a" />
        <path d="M16 5l11 11-11 11L5 16z" fill="#f5b82e" />
        <path d="M16 10l6 6-6 6-6-6z" fill="#0a1c40" />
        <circle cx="16" cy="16" r="2.6" fill="#f5b82e" />
      </svg>
      <span className={`text-[17px] leading-none font-extrabold tracking-tight whitespace-nowrap ${onNavy ? 'text-white' : 'text-navy'}`}>EduAI <span className={onNavy ? 'text-accent-soft' : 'text-brand'}>Tanzania</span></span>
    </span>
  );
}
