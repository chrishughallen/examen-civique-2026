import type { Question, QuestionType, Theme } from '../types';
import { isNumbersQuestion } from '../data';

export const EXAM_SIZE = 40;
export const EXAM_DURATION_MS = 45 * 60 * 1000;
export const PASS_RATIO = 0.8; // 32/40

/** A question as shown in a session, with its options in a shuffled order. */
export interface SessionItem {
  q: Question;
  /** order[displayIndex] = original option index */
  order: number[];
}

export interface DrillFilter {
  theme: Theme | 'all';
  type: QuestionType | 'all';
  /** only questions whose answer is a date or number */
  numbers?: boolean;
}

/**
 * Official split (arrêté du 10 octobre 2025, art. 3): 40 questions,
 * mises en situation only in themes 1 and 3.
 */
export const EXAM_SPEC: { theme: Theme; knowledge: number; situation: number }[] = [
  { theme: 'Principes et valeurs de la République', knowledge: 5, situation: 6 },
  { theme: 'Système institutionnel et politique', knowledge: 6, situation: 0 },
  { theme: 'Droits et devoirs', knowledge: 5, situation: 6 },
  { theme: 'Histoire, géographie et culture', knowledge: 8, situation: 0 },
  { theme: 'Vivre dans la société française', knowledge: 4, situation: 0 },
];

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeItems(questions: readonly Question[], limit = questions.length): SessionItem[] {
  return shuffle(questions)
    .slice(0, limit)
    .map((q) => ({ q, order: shuffle(q.options_fr.map((_, i) => i)) }));
}

/** Anything with shuffled options: civic questions and B2 items. */
export interface ChoiceSession {
  q: { options_fr: string[]; correctIndex: number };
  order: number[];
}

export function makeChoiceItems<T extends { options_fr: string[] }>(items: readonly T[]): { q: T; order: number[] }[] {
  return items.map((q) => ({ q, order: shuffle(q.options_fr.map((_, i) => i)) }));
}

export const correctDisplayIndex = (item: ChoiceSession) => item.order.indexOf(item.q.correctIndex);

export const isCorrect = (item: ChoiceSession, displayIndex: number | null) =>
  displayIndex !== null && item.order[displayIndex] === item.q.correctIndex;

export function filterQuestions(questions: readonly Question[], f: DrillFilter): Question[] {
  return questions.filter(
    (q) =>
      (f.theme === 'all' || q.theme === f.theme) &&
      (f.type === 'all' || q.type === f.type) &&
      (!f.numbers || isNumbersQuestion(q)),
  );
}

/**
 * Draws a mock exam following EXAM_SPEC. If a slot can't be filled (small
 * bank), it falls back to the same theme, then to any unused question.
 */
export function drawExam(questions: readonly Question[]): Question[] {
  const used = new Set<string>();
  const take = (pool: Question[], n: number) => {
    const picked = shuffle(pool.filter((q) => !used.has(q.id))).slice(0, n);
    picked.forEach((q) => used.add(q.id));
    return picked;
  };
  const out: Question[] = [];
  for (const { theme, knowledge, situation } of EXAM_SPEC) {
    const inTheme = questions.filter((q) => q.theme === theme);
    const part = [
      ...take(inTheme.filter((q) => q.type === 'situation'), situation),
      ...take(inTheme.filter((q) => q.type === 'knowledge'), knowledge),
    ];
    part.push(...take(inTheme, knowledge + situation - part.length));
    out.push(...part);
  }
  out.push(...take([...questions], Math.min(EXAM_SIZE, questions.length) - out.length));
  return out;
}

export interface QStat {
  /** times answered */
  n: number;
  /** consecutive correct answers */
  run: number;
  /** last answered, YYYY-MM-DD */
  last: string;
}

export const MASTERY_RUN = 2;
export const REVIEW_SIZE = 15;

/**
 * Daily review: mistakes first, then unseen questions, weak themes and
 * questions not seen for a while — with a little randomness.
 */
export function pickReview(
  questions: readonly Question[],
  stats: Record<string, QStat>,
  missed: ReadonlySet<string>,
  themeAccuracy: (t: Theme) => number,
  today: string,
  n = REVIEW_SIZE,
): Question[] {
  const days = (d: string) => (Date.parse(today) - Date.parse(d)) / 86_400_000;
  const scored = questions.map((q) => {
    const s = stats[q.id];
    let score = Math.random() * 10;
    if (missed.has(q.id)) score += 100;
    if (!s) score += 40;
    else score += Math.min(days(s.last), 14) * 2 - s.run * 5;
    score += (1 - themeAccuracy(q.theme)) * 30;
    return { q, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, n).map((x) => x.q);
}

export const passMarkFor = (total: number) => Math.ceil(total * PASS_RATIO);

export interface ExamResult {
  items: SessionItem[];
  /** chosen display index per item, null = unanswered */
  answers: (number | null)[];
  correct: number;
  total: number;
  passMark: number;
  passed: boolean;
  elapsedMs: number;
  timedOut: boolean;
}

export function scoreExam(
  items: SessionItem[],
  answers: (number | null)[],
  elapsedMs: number,
  timedOut: boolean,
): ExamResult {
  const correct = items.filter((it, i) => isCorrect(it, answers[i])).length;
  const total = items.length;
  const passMark = passMarkFor(total);
  return { items, answers, correct, total, passMark, passed: correct >= passMark, elapsedMs, timedOut };
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
