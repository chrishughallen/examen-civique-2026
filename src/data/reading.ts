import { READING_SECTIONS, type ReadingCard } from '../types';

/**
 * Loads every `src/data/reading*.json` file (sorted by file name, cards kept
 * in file order) and merges them. To add pages, append to one of the files or
 * add a new reading-*.json file. Invalid cards are skipped with a warning.
 */
const files = import.meta.glob<unknown>('./reading*.json', { eager: true, import: 'default' });

function problemWith(c: unknown): string | null {
  if (typeof c !== 'object' || c === null) return 'not an object';
  const o = c as Record<string, unknown>;
  const str = (k: string) => typeof o[k] === 'string' && (o[k] as string).trim() !== '';
  const strList = (k: string) => Array.isArray(o[k]) && (o[k] as unknown[]).every((x) => typeof x === 'string');
  if (!str('id')) return 'missing "id"';
  if (!READING_SECTIONS.includes(o.section as never)) return `unknown section "${String(o.section)}"`;
  if (!str('title')) return 'missing "title"';
  if (typeof o.page !== 'number') return '"page" must be a number';
  if (!strList('body') || (o.body as string[]).length === 0) return '"body" must be a list of paragraphs';
  if (!strList('keyPoints')) return '"keyPoints" must be a list of strings';
  if (!str('summary_en')) return 'missing "summary_en"';
  return null;
}

const seen = new Set<string>();
export const READING: ReadingCard[] = [];

for (const [file, list] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  if (!Array.isArray(list)) {
    console.warn(`[reading] ${file} must contain a JSON array – skipped`);
    continue;
  }
  list.forEach((c, i) => {
    const problem = problemWith(c);
    if (problem) return console.warn(`[reading] ${file} #${i}: ${problem} – skipped`);
    const card = c as ReadingCard;
    if (seen.has(card.id)) return console.warn(`[reading] ${file} #${i}: duplicate id ${card.id} – skipped`);
    seen.add(card.id);
    READING.push(card);
  });
}

export const READING_BY_ID = new Map(READING.map((c) => [c.id, c]));

/** Rough reading time at ~170 words per minute, minimum 1. */
export function minutesFor(card: ReadingCard): number {
  const words = [...card.body, ...card.keyPoints].join(' ').split(/\s+/).length;
  return Math.max(1, Math.round(words / 170));
}
