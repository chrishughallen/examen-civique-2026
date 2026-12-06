import { useSyncExternalStore } from 'react';
import type { Mode, Question } from '../types';
import { MASTERY_RUN, type QStat } from './quiz';
import { emptyLevelStats, type Level, type LevelStats, type Skill } from '../b2/types';

export interface B2Mock {
  section: Skill;
  date: string; // ISO
  /** correct answers (co/ce) or mark out of 20 (ee/eo) */
  score: number;
  total: number;
  level: string | null;
}

export interface B2Progress {
  co: LevelStats;
  ce: LevelStats;
  gr: { n: number; ok: number };
  /** self-assessed marks out of 20, newest last */
  ee: number[];
  eo: number[];
  mocks: B2Mock[];
}

export const emptyB2 = (): B2Progress => ({ co: emptyLevelStats(), ce: emptyLevelStats(), gr: { n: 0, ok: 0 }, ee: [], eo: [], mocks: [] });

const PROGRESS_KEY = 'examen-civique:progress:v1';
const SHOW_EN_KEY = 'examen-civique:show-en';

export interface ThemeStat {
  answered: number;
  correct: number;
}

export interface ExamRecord {
  date: string; // ISO
  correct: number;
  total: number;
  passed: boolean;
}

export interface Progress {
  version: 1;
  totalAnswered: number;
  totalCorrect: number;
  byTheme: Record<string, ThemeStat>;
  /** IDs answered incorrectly and not yet fixed in practice */
  missedIds: string[];
  streak: { current: number; best: number; lastStudyDate: string | null };
  exams: ExamRecord[];
  xp: number;
  /** XP earned per local day (YYYY-MM-DD), last 30 days */
  dailyXp: Record<string, number>;
  dailyGoal: number;
  /** reading cards marked as read */
  readIds: string[];
  /** reading cards hidden from the reading queue */
  archivedIds: string[];
  /** saved vocabulary: glossary headwords or raw words, newest last */
  savedWords: string[];
  /** per-question history, used by the daily review and mistake mastery */
  qStats: Record<string, QStat>;
  /** last day the daily review was completed (YYYY-MM-DD) */
  lastReviewDate: string | null;
  /** date of the real exam (YYYY-MM-DD), if set */
  examDate: string | null;
  /** interview questions marked as practised */
  practisedIds: string[];
  /** Français B2 · TCF IRN */
  b2: B2Progress;
}

export const DAILY_GOALS = [20, 50, 100, 200];

export const emptyProgress = (): Progress => ({
  version: 1,
  totalAnswered: 0,
  totalCorrect: 0,
  byTheme: {},
  missedIds: [],
  streak: { current: 0, best: 0, lastStudyDate: null },
  exams: [],
  xp: 0,
  dailyXp: {},
  dailyGoal: 50,
  readIds: [],
  archivedIds: [],
  savedWords: [],
  qStats: {},
  lastReviewDate: null,
  examDate: null,
  practisedIds: [],
  b2: emptyB2(),
});

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage full or unavailable – ignore */
  }
}

export function loadProgress(): Progress {
  const raw = safeGet(PROGRESS_KEY);
  if (!raw) return emptyProgress();
  try {
    return normaliseProgress(JSON.parse(raw));
  } catch {
    return emptyProgress();
  }
}

const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const dateOrNull = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Fills in defaults for anything missing (older saves, imported backups). */
export function normaliseProgress(raw: unknown): Progress {
  const p = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Progress>;
  const base = emptyProgress();
  return {
      ...base,
      ...p,
      streak: { ...base.streak, ...p.streak },
      byTheme: p.byTheme ?? {},
      missedIds: Array.isArray(p.missedIds) ? p.missedIds : [],
      exams: Array.isArray(p.exams) ? p.exams : [],
      xp: typeof p.xp === 'number' ? p.xp : 0,
      dailyXp: p.dailyXp ?? {},
      dailyGoal: typeof p.dailyGoal === 'number' ? p.dailyGoal : base.dailyGoal,
      readIds: strList(p.readIds),
      archivedIds: strList(p.archivedIds),
      savedWords: strList(p.savedWords),
      qStats: typeof p.qStats === 'object' && p.qStats !== null ? p.qStats : {},
      lastReviewDate: dateOrNull(p.lastReviewDate),
      examDate: dateOrNull(p.examDate),
      practisedIds: strList(p.practisedIds),
      b2: normaliseB2(p.b2),
    };
}

export const saveProgress = (p: Progress) => safeSet(PROGRESS_KEY, JSON.stringify(p));
export const clearProgress = () => safeSet(PROGRESS_KEY, null);

function normaliseB2(raw: unknown): B2Progress {
  const b = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<B2Progress>;
  const base = emptyB2();
  const lv = (x: unknown): LevelStats => ({ ...base.co, ...(typeof x === 'object' && x !== null ? (x as LevelStats) : {}) });
  const nums = (x: unknown) => (Array.isArray(x) ? x.filter((n) => typeof n === 'number') : []);
  return {
    co: lv(b.co),
    ce: lv(b.ce),
    gr: b.gr && typeof b.gr.n === 'number' ? b.gr : base.gr,
    ee: nums(b.ee),
    eo: nums(b.eo),
    mocks: Array.isArray(b.mocks) ? b.mocks : [],
  };
}

/* ---------- streak (consecutive study days, local time) ---------- */

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};

function bumpStreak(s: Progress['streak']): Progress['streak'] {
  const today = dayKey(new Date());
  if (s.lastStudyDate === today) return s;
  const current = s.lastStudyDate === yesterdayKey() ? s.current + 1 : 1;
  return { current, best: Math.max(s.best, current), lastStudyDate: today };
}

export const studiedToday = (p: Progress) => p.streak.lastStudyDate === dayKey(new Date());

/** Streak as it stands today (0 if a day was missed). */
export function activeStreak(p: Progress): number {
  const last = p.streak.lastStudyDate;
  return last === dayKey(new Date()) || last === yesterdayKey() ? p.streak.current : 0;
}

/* ---------- recording answers ---------- */

export function recordAnswers(
  p: Progress,
  results: { q: Question; correct: boolean }[],
  mode: Mode,
): Progress {
  if (results.length === 0) return p;
  const byTheme = { ...p.byTheme };
  const missed = new Set(p.missedIds);
  const qStats = { ...p.qStats };
  const today = dayKey(new Date());
  let correctCount = 0;

  for (const { q, correct } of results) {
    const t = byTheme[q.theme] ?? { answered: 0, correct: 0 };
    byTheme[q.theme] = { answered: t.answered + 1, correct: t.correct + (correct ? 1 : 0) };
    const st = qStats[q.id] ?? { n: 0, run: 0, last: today };
    const run = correct ? st.run + 1 : 0;
    qStats[q.id] = { n: st.n + 1, run, last: today };
    if (correct) {
      correctCount++;
      // A mistake is cleared after MASTERY_RUN correct answers in a row,
      // and only in practice: an exam only ever adds mistakes.
      if (mode !== 'exam' && run >= MASTERY_RUN) missed.delete(q.id);
    } else {
      missed.add(q.id);
    }
  }

  return {
    ...p,
    totalAnswered: p.totalAnswered + results.length,
    totalCorrect: p.totalCorrect + correctCount,
    byTheme,
    missedIds: [...missed],
    qStats,
    streak: bumpStreak(p.streak),
  };
}

/** How many more correct answers in a row a mistake needs before it's cleared. */
export const toMaster = (p: Progress, id: string) => Math.max(1, MASTERY_RUN - (p.qStats[id]?.run ?? 0));

export const markReviewDone = (p: Progress): Progress => ({ ...p, lastReviewDate: dayKey(new Date()) });
export const reviewDoneToday = (p: Progress) => p.lastReviewDate === dayKey(new Date());

/** Accuracy for a theme, 0.5 when nothing answered yet. */
export const themeAccuracy = (p: Progress, theme: string) => {
  const s = p.byTheme[theme];
  return s && s.answered ? s.correct / s.answered : 0.5;
};

/* ---------- interview practice ---------- */

export function markPractised(p: Progress, id: string): Progress {
  const practisedIds = p.practisedIds.includes(id) ? p.practisedIds : [...p.practisedIds, id];
  return { ...p, practisedIds, streak: bumpStreak(p.streak) };
}

/* ---------- exam date & readiness ---------- */

export const setExamDate = (p: Progress, date: string | null): Progress => ({ ...p, examDate: dateOrNull(date) });

/** Whole days from today until the exam (negative if past). */
export function daysUntil(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

/** Readiness 0-1: average of the last 3 mock exams, else practice accuracy. */
export function readiness(p: Progress): { value: number; basis: 'exams' | 'practice' | 'none'; count: number } {
  const last = p.exams.slice(-3);
  if (last.length) return { value: last.reduce((a, e) => a + e.correct / e.total, 0) / last.length, basis: 'exams', count: last.length };
  if (p.totalAnswered) return { value: p.totalCorrect / p.totalAnswered, basis: 'practice', count: p.totalAnswered };
  return { value: 0, basis: 'none', count: 0 };
}

export function recordExam(p: Progress, rec: Omit<ExamRecord, 'date'>): Progress {
  return { ...p, exams: [...p.exams, { ...rec, date: new Date().toISOString() }].slice(-20) };
}

/* ---------- reading ---------- */

/** Marks a card as read (counts as studying today for the streak). */
export function markRead(p: Progress, id: string): Progress {
  const readIds = p.readIds.includes(id) ? p.readIds : [...p.readIds, id];
  return { ...p, readIds, streak: bumpStreak(p.streak) };
}

export function setArchived(p: Progress, id: string, archived: boolean): Progress {
  const rest = p.archivedIds.filter((x) => x !== id);
  return { ...p, archivedIds: archived ? [...rest, id] : rest };
}

export function toggleSavedWord(p: Progress, key: string): Progress {
  const has = p.savedWords.includes(key);
  return { ...p, savedWords: has ? p.savedWords.filter((w) => w !== key) : [...p.savedWords, key] };
}

/* ---------- XP, levels, daily goal ---------- */

export function addXp(p: Progress, amount: number): Progress {
  if (amount <= 0) return p;
  const today = dayKey(new Date());
  const dailyXp = { ...p.dailyXp, [today]: (p.dailyXp[today] ?? 0) + amount };
  const recent = Object.keys(dailyXp).sort().slice(-30);
  return { ...p, xp: p.xp + amount, dailyXp: Object.fromEntries(recent.map((k) => [k, dailyXp[k]])) };
}

export const todayXp = (p: Progress) => p.dailyXp[dayKey(new Date())] ?? 0;

/** Level L starts at 50·L·(L−1) XP: 0, 100, 300, 600, 1000, … */
export function levelFor(xp: number) {
  let level = 1;
  while (xp >= 50 * (level + 1) * level) level++;
  const start = 50 * level * (level - 1);
  const end = 50 * (level + 1) * level;
  return { level, into: xp - start, span: end - start };
}

export function cycleGoal(p: Progress): Progress {
  const i = DAILY_GOALS.indexOf(p.dailyGoal);
  return { ...p, dailyGoal: DAILY_GOALS[(i + 1) % DAILY_GOALS.length] };
}

/* ---------- small boolean preferences (shared across components) ---------- */

function createPref(key: string, fallback: boolean) {
  const stored = safeGet(key);
  let value = stored === null ? fallback : stored === '1';
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    toggle: () => {
      value = !value;
      safeSet(key, value ? '1' : '0');
      listeners.forEach((l) => l());
    },
    subscribe: (cb: () => void) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

type Pref = ReturnType<typeof createPref>;

export const showEnglishPref = createPref(SHOW_EN_KEY, false);
export const soundPref = createPref('examen-civique:sound', true);
export const glossaryUnderlinePref = createPref('examen-civique:gloss-underline', true);

export function usePref(pref: Pref): [boolean, () => void] {
  return [useSyncExternalStore(pref.subscribe, pref.get), pref.toggle];
}

export const useShowEnglish = () => usePref(showEnglishPref);

/* ---------- backup ---------- */

const PREF_KEYS = ['examen-civique:show-en', 'examen-civique:sound', 'examen-civique:gloss-underline'];

export function exportBackup(p: Progress): string {
  const prefs = Object.fromEntries(PREF_KEYS.map((k) => [k, safeGet(k)]));
  return JSON.stringify({ app: 'examen-civique', version: 1, exportedAt: new Date().toISOString(), progress: p, prefs }, null, 2);
}

/** Validates a backup file; returns the progress it holds, or an error message. */
export function readBackup(text: string): { progress: Progress; prefs: Record<string, string | null> } | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'Ce fichier n’est pas une sauvegarde valide (JSON illisible).' };
  }
  const d = data as { app?: string; progress?: unknown; prefs?: Record<string, string | null> };
  if (d?.app !== 'examen-civique' || typeof d.progress !== 'object') {
    return { error: 'Ce fichier ne vient pas de cette application.' };
  }
  return { progress: normaliseProgress(d.progress), prefs: d.prefs ?? {} };
}

/** Writes an imported backup to storage; the caller reloads the page. */
export function applyBackup(p: Progress, prefs: Record<string, string | null>) {
  saveProgress(p);
  for (const k of PREF_KEYS) if (k in prefs) safeSet(k, prefs[k]);
}

/* ---------- Français B2 ---------- */

/** Records one B2 multiple-choice answer (grammar, reading or listening). */
export function recordB2Answer(p: Progress, kind: 'co' | 'ce' | 'gr', id: string, level: Level | null, correct: boolean): Progress {
  const b2 = { ...p.b2 };
  if (kind === 'gr') b2.gr = { n: b2.gr.n + 1, ok: b2.gr.ok + (correct ? 1 : 0) };
  else if (level) {
    const s = b2[kind][level];
    b2[kind] = { ...b2[kind], [level]: { n: s.n + 1, ok: s.ok + (correct ? 1 : 0) } };
  }
  const today = dayKey(new Date());
  const st = p.qStats[id] ?? { n: 0, run: 0, last: today };
  const qStats = { ...p.qStats, [id]: { n: st.n + 1, run: correct ? st.run + 1 : 0, last: today } };
  return { ...p, b2, qStats, streak: bumpStreak(p.streak) };
}

/** Records a self-assessed writing/speaking mark out of 20. */
export function recordB2Mark(p: Progress, skill: 'ee' | 'eo', mark: number): Progress {
  const b2 = { ...p.b2, [skill]: [...p.b2[skill], mark].slice(-30) };
  return { ...p, b2, streak: bumpStreak(p.streak) };
}

export function recordB2Mock(p: Progress, mock: Omit<B2Mock, 'date'>): Progress {
  return { ...p, b2: { ...p.b2, mocks: [...p.b2.mocks, { ...mock, date: new Date().toISOString() }].slice(-30) } };
}

/* drafts for writing tasks: a per-device convenience, kept out of the backup */
const DRAFTS_KEY = 'examen-civique:b2-drafts';
export function loadDraft(id: string): string {
  try {
    return (JSON.parse(safeGet(DRAFTS_KEY) ?? '{}') as Record<string, string>)[id] ?? '';
  } catch {
    return '';
  }
}
export function saveDraft(id: string, text: string) {
  let all: Record<string, string> = {};
  try {
    all = JSON.parse(safeGet(DRAFTS_KEY) ?? '{}');
  } catch {
    /* ignore */
  }
  if (text.trim()) all[id] = text;
  else delete all[id];
  safeSet(DRAFTS_KEY, JSON.stringify(all));
}
