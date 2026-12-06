import type { Question, QuestionType, Theme } from '../types';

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
}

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

export const correctDisplayIndex = (item: SessionItem) => item.order.indexOf(item.q.correctIndex);

export const isCorrect = (item: SessionItem, displayIndex: number | null) =>
  displayIndex !== null && item.order[displayIndex] === item.q.correctIndex;

export function filterQuestions(questions: readonly Question[], f: DrillFilter): Question[] {
  return questions.filter(
    (q) => (f.theme === 'all' || q.theme === f.theme) && (f.type === 'all' || q.type === f.type),
  );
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
