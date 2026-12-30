import type { ReactNode } from 'react';

const bold = (text: string): ReactNode[] => text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

/** Paragraphs, numbered steps, bullet points and **bold**. React escapes the text, so an answer can never inject markup. */
export function RichText({ text }: { text: string }) {
  const blocks: { kind: 'p' | 'ol' | 'ul' | 'h'; lines: string[]; start?: number }[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const numbered = /^(\d+)[.)]\s+(.*)/.exec(line);
    const bullet = /^[-*•]\s+(.*)/.exec(line);
    const heading = /^#{1,4}\s+(.*)/.exec(line);
    const last = blocks.at(-1);
    if (!line) { blocks.push({ kind: 'p', lines: [] }); continue; }
    if (heading) blocks.push({ kind: 'h', lines: [heading[1]!] });
    else if (numbered) { if (last?.kind === 'ol') last.lines.push(numbered[2]!); else blocks.push({ kind: 'ol', lines: [numbered[2]!], start: Number(numbered[1]) }); }
    else if (bullet) { if (last?.kind === 'ul') last.lines.push(bullet[1]!); else blocks.push({ kind: 'ul', lines: [bullet[1]!] }); }
    else if (last?.kind === 'p') last.lines.push(line);
    else blocks.push({ kind: 'p', lines: [line] });
  }
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.filter((b) => b.lines.length).map((b, i) => {
        if (b.kind === 'h') return <p key={i} className="font-display text-lg font-semibold text-navy">{bold(b.lines[0]!)}</p>;
        if (b.kind === 'ol') return <ol key={i} start={b.start} className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-brand-dark">{b.lines.map((l, j) => <li key={j}>{bold(l)}</li>)}</ol>;
        if (b.kind === 'ul') return <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-brand">{b.lines.map((l, j) => <li key={j}>{bold(l)}</li>)}</ul>;
        return <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{bold(l)}</span>)}</p>;
      })}
    </div>
  );
}
