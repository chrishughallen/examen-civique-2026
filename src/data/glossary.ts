import raw from './glossary.json';

export interface GlossaryEntry {
  /** headword as displayed; also the key used for saved words */
  fr: string;
  /** every spelling that appears in the reading text (lower case, phrases allowed) */
  forms: string[];
  en: string;
  note?: string;
}

/** Lower-case and unify apostrophes so ’ and ' match each other. */
export const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '’').trim();

export const GLOSSARY: GlossaryEntry[] = (raw as GlossaryEntry[]).filter((e) => {
  const ok = typeof e.fr === 'string' && typeof e.en === 'string' && Array.isArray(e.forms) && e.forms.length > 0;
  if (!ok) console.warn('[glossary] invalid entry skipped', e);
  return ok;
});

export const GLOSSARY_BY_FR = new Map(GLOSSARY.map((e) => [e.fr, e]));

/** form (normalised) → entry. First entry wins if two share a form. */
const BY_FORM = new Map<string, GlossaryEntry>();
for (const e of GLOSSARY) for (const f of e.forms) if (!BY_FORM.has(norm(f))) BY_FORM.set(norm(f), e);

export const lookupForm = (text: string) => BY_FORM.get(norm(text));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One regex matching any glossary form, longest first, on whole-word boundaries. */
const pattern = [...BY_FORM.keys()]
  .sort((a, b) => b.length - a.length)
  .map((f) => escape(f).replace(/’/g, '[’\']').replace(/ /g, '\\s+'))
  .join('|');

export const GLOSSARY_RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'giu');

/** French elisions (l’, d’, qu’…) stripped before looking a single word up. */
export const stripElision = (w: string) => w.replace(/^(?:[ldjmnstc]|qu|jusqu|lorsqu|puisqu)[’']/i, '');

export const wordReferenceUrl = (word: string) =>
  `https://www.wordreference.com/fren/${encodeURIComponent(norm(stripElision(word)))}`;
