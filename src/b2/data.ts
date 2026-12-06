import grammarRaw from '../data/b2/grammar.json';
import ceRaw from '../data/b2/ce.json';
import coRaw from '../data/b2/co.json';
import eeRaw from '../data/b2/ee.json';
import eoRaw from '../data/b2/eo.json';
import { LEVELS, type GrammarItem, type ListeningItem, type ReadingItem, type SpeakingTask, type WritingPrompt } from './types';

/** Keeps items that look valid and have a unique id; logs the rest. */
function keep<T extends { id: string }>(name: string, raw: unknown, ok: (x: T) => boolean): T[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return (raw as T[]).filter((x) => {
    const good = x && typeof x.id === 'string' && !seen.has(x.id) && ok(x);
    if (!good) console.warn(`[b2:${name}] invalid or duplicate item skipped`, x?.id);
    else seen.add(x.id);
    return good;
  });
}

const choiceOk = (x: { options_fr: unknown; correctIndex: unknown }) =>
  Array.isArray(x.options_fr) &&
  x.options_fr.length >= 2 &&
  typeof x.correctIndex === 'number' &&
  x.correctIndex >= 0 &&
  x.correctIndex < x.options_fr.length;

export const GRAMMAR = keep<GrammarItem>('grammar', grammarRaw, (x) => choiceOk(x) && typeof x.sentence === 'string');
export const READING_B2 = keep<ReadingItem>('ce', ceRaw, (x) => choiceOk(x) && LEVELS.includes(x.level) && typeof x.text === 'string');
export const LISTENING = keep<ListeningItem>(
  'co',
  coRaw,
  (x) => choiceOk(x) && LEVELS.includes(x.level) && Array.isArray(x.script) && x.script.length > 0,
);
export const WRITING = keep<WritingPrompt>('ee', eeRaw, (x) => [1, 2, 3].includes(x.task) && typeof x.prompt === 'string');
export const SPEAKING = keep<SpeakingTask>('eo', eoRaw, (x) => [1, 2, 3].includes(x.task) && typeof x.model === 'string');

export const GRAMMAR_TOPICS = [...new Set(GRAMMAR.map((g) => g.topic))];
