import { INTERVIEW_THEMES, type InterviewItem } from '../types';
import { READING_BY_ID } from './reading';

/** Loads src/data/interview*.json. Invalid items are skipped with a warning. */
const files = import.meta.glob<unknown>('./interview*.json', { eager: true, import: 'default' });

const isStrList = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');

export const INTERVIEW: InterviewItem[] = [];
const seen = new Set<string>();

for (const [file, list] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  if (!Array.isArray(list)) continue;
  for (const raw of list) {
    const o = raw as Partial<InterviewItem>;
    const ok =
      typeof o.id === 'string' &&
      INTERVIEW_THEMES.includes(o.theme as never) &&
      typeof o.question === 'string' &&
      typeof o.question_en === 'string' &&
      isStrList(o.tips) &&
      typeof o.sample === 'string' &&
      isStrList(o.readingIds);
    if (!ok || seen.has(o.id!)) {
      console.warn(`[interview] ${file}: invalid or duplicate item skipped`, o.id);
      continue;
    }
    seen.add(o.id!);
    INTERVIEW.push({ ...(o as InterviewItem), readingIds: o.readingIds!.filter((id) => READING_BY_ID.has(id)) });
  }
}
