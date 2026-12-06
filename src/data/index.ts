import { THEMES, type Question } from '../types';
import { READING_BY_ID } from './reading';

/**
 * Loads every `src/data/questions*.json` file (e.g. questions.json,
 * questions-histoire.json, questions-2.json) and merges them.
 * To add questions: append to questions.json or drop in a new
 * questions-*.json file. No component code needs to change.
 *
 * Invalid entries and duplicate IDs are skipped with a console warning.
 */
const files = import.meta.glob<unknown>('./questions*.json', { eager: true, import: 'default' });

function problemWith(q: unknown): string | null {
  if (typeof q !== 'object' || q === null) return 'not an object';
  const o = q as Record<string, unknown>;
  const str = (k: string) => typeof o[k] === 'string' && (o[k] as string).trim() !== '';
  if (!str('id')) return 'missing "id"';
  if (!THEMES.includes(o.theme as never)) return `unknown theme "${String(o.theme)}"`;
  if (o.type !== 'knowledge' && o.type !== 'situation') return `"type" must be "knowledge" or "situation"`;
  if (!str('question_fr')) return 'missing "question_fr"';
  const opts = o.options_fr;
  if (!Array.isArray(opts) || opts.length < 2 || opts.length > 9 || !opts.every((x) => typeof x === 'string'))
    return '"options_fr" must be 2–9 strings';
  const ci = o.correctIndex;
  if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci >= opts.length)
    return '"correctIndex" out of range';
  if (!str('explanation_fr')) return 'missing "explanation_fr"';
  if (!str('explanation_en')) return 'missing "explanation_en"';
  if (o.readingId !== undefined && typeof o.readingId !== 'string') return '"readingId" must be a string';
  return null;
}

const seen = new Set<string>();
export const QUESTIONS: Question[] = [];

for (const [file, list] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  if (!Array.isArray(list)) {
    console.warn(`[questions] ${file} must contain a JSON array – skipped`);
    continue;
  }
  list.forEach((q, i) => {
    const problem = problemWith(q);
    const label = `${file} #${i}${(q as { id?: string })?.id ? ` (${(q as { id: string }).id})` : ''}`;
    if (problem) return console.warn(`[questions] ${label}: ${problem} – skipped`);
    const question = q as Question;
    if (seen.has(question.id)) return console.warn(`[questions] ${label}: duplicate id – skipped`);
    seen.add(question.id);
    QUESTIONS.push(question);
  });
}

export const QUESTION_BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

/* ---------- links to Lecture pages ---------- */

// Questions may carry a hand-checked "readingId"; unknown ids are dropped.
for (const q of QUESTIONS) {
  if (q.readingId && !READING_BY_ID.has(q.readingId)) {
    console.warn(`[questions] ${q.id}: unknown readingId ${q.readingId}`);
    q.readingId = undefined;
  }
}

/* ---------- "dates et chiffres" ---------- */

/** Questions whose correct answer contains a number or year. */
export const isNumbersQuestion = (q: Question) => /\d/.test(q.options_fr[q.correctIndex]);
