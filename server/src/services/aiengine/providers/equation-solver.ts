import type { Language } from '../../../generated/prisma/client.js';

type Terms = [constant: number, x: number, xx: number];

const tidy = (value: number) => String(Number(value.toFixed(4)));

/** Reads one side such as "3x - 7" or "x^2 + 5x". Null when it is not a simple polynomial in one letter. */
function readSide(side: string): Terms | null {
  const terms: Terms = [0, 0, 0];
  const text = side.replace(/\s|\*/g, '').replace(/²/g, '^2').replace(/[−–]/g, '-');
  const pattern = /([+-]?)(\d+(?:\.\d+)?)?(x(?:\^2)?)?/y;
  while (pattern.lastIndex < text.length) {
    const start = pattern.lastIndex;
    const match = pattern.exec(text);
    if (!match || match[0] === '' || (!match[2] && !match[3]) || (start > 0 && !match[1])) return null;
    const value = (match[1] === '-' ? -1 : 1) * Number(match[2] ?? 1);
    terms[match[3] === undefined ? 0 : match[3] === 'x' ? 1 : 2] += value;
  }
  return text ? terms : null;
}

/** Solves the first linear or quadratic equation in x found in the question, showing every step. */
export function solveEquation(question: string, language: Language): string | null {
  const found = question.toLowerCase().match(/([\dx][\dx\s.+\-−–*^²]*|-[\dx\s.+\-−–*^²]+)=([\dx\s.+\-−–*^²]+)/);
  if (!found) return null;
  // Words before the equation end in letters, for example "solve": only the part made of terms is kept.
  const left = readSide(found[1]!);
  const right = readSide(found[2]!.replace(/[\s.]+$/, ''));
  if (!left || !right || (left[1] === 0 && left[2] === 0 && right[1] === 0 && right[2] === 0)) return null;
  const [c, b, a] = [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
  return a === 0 ? linear(b, c, language) : quadratic(a, b, c, language);
}

function linear(b: number, c: number, language: Language): string {
  const sw = language === 'SW';
  if (b === 0) {
    return c === 0
      ? sw ? 'Pande zote mbili ni sawa kila wakati, hivyo kila namba ni jibu.' : 'Both sides are always equal, so every number is a solution.'
      : sw ? `Herufi zinafutana na kubaki ${tidy(c)} = 0, jambo lisilowezekana. Mlinganyo huu hauna jibu.` : `The letters cancel and leave ${tidy(c)} = 0, which is never true. This equation has no solution.`;
  }
  const answer = tidy(-c / b);
  return (sw
    ? [`1. Kusanya herufi upande mmoja na namba upande wa pili: ${tidy(b)}x = ${tidy(-c)}`, `2. Gawanya pande zote kwa ${tidy(b)}: **x = ${answer}**`, `3. Hakiki: weka x = ${answer} kwenye mlinganyo wa mwanzo. Pande zote mbili zinapaswa kuwa sawa.`, '', 'Jaribu mwenyewe: ungeanzaje kama kungekuwa na mabano upande mmoja?']
    : [`1. Bring the letters to one side and the numbers to the other: ${tidy(b)}x = ${tidy(-c)}`, `2. Divide both sides by ${tidy(b)}: **x = ${answer}**`, `3. Check: put x = ${answer} back into the first equation. Both sides should be equal.`, '', 'Try it yourself: how would you start if there were brackets on one side?']
  ).join('\n');
}

function quadratic(a: number, b: number, c: number, language: Language): string {
  const sw = language === 'SW';
  const d = b * b - 4 * a * c;
  const signed = (value: number) => (value < 0 ? `- ${tidy(-value)}` : `+ ${tidy(value)}`);
  const lines = [
    `${sw ? '1. Andika katika umbo la kawaida' : '1. Write it in standard form'}: ${tidy(a)}x² ${signed(b)}x ${signed(c)} = 0`,
    `${sw ? '2. Tafuta' : '2. Work out'} b² - 4ac = (${tidy(b)})² - 4 × ${tidy(a)} × ${tidy(c)} = ${tidy(d)}`,
  ];
  if (d < 0) {
    lines.push(sw ? '3. Ni hasi, na hakuna namba halisi yenye kipeo cha pili hasi. Hakuna jibu la namba halisi.' : '3. This is negative, and no real number has a negative square. There is no real solution.');
    return lines.join('\n');
  }
  const roots = [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((p, q) => p - q).map(tidy);
  lines.push(
    d === 0
      ? `3. x = -b ÷ 2a: **x = ${roots[0]}** ${sw ? '(jibu moja)' : '(one repeated solution)'}`
      : `3. x = (-b ± √${tidy(d)}) ÷ 2a: **x = ${roots[0]}** ${sw ? 'au' : 'or'} **x = ${roots[1]}**`,
    sw ? '4. Hakiki kwa kuweka kila jibu kwenye mlinganyo wa mwanzo.' : '4. Check each answer in the first equation.',
    '', sw ? 'Swali kwako: unaweza kupata majibu hayahaya kwa kutafuta vigawo?' : 'A question for you: can you reach the same answers by factorising?',
  );
  return lines.join('\n');
}
