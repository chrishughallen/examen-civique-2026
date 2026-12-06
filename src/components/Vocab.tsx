import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  GLOSSARY_BY_FR,
  GLOSSARY_RE,
  lookupForm,
  stripElision,
  wordReferenceUrl,
  type GlossaryEntry,
} from '../data/glossary';
import { sfx } from '../lib/sound';

/* ---------- tappable text ---------- */

const WORD_RE = /([\p{L}\p{N}][\p{L}\p{N}’'-]*)/gu;

/** Wraps every word in a span; glossary words/phrases become buttons. */
function renderPlain(text: string, keyBase: string): ReactNode[] {
  return text.split(WORD_RE).map((part, i) =>
    i % 2 === 1 ? (
      <span key={`${keyBase}-${i}`} className="w" data-word={part}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * `seen` is shared by all the TappableText blocks of one page, so only the
 * first occurrence of each glossary term gets the underline.
 */
export function TappableText({ text, seen }: { text: string; seen?: Set<string> }) {
  const out: ReactNode[] = [];
  let last = 0;
  GLOSSARY_RE.lastIndex = 0;
  for (const m of text.matchAll(GLOSSARY_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(...renderPlain(text.slice(last, start), `p${last}`));
    const entry = lookupForm(m[0]);
    const first = !!entry && !seen?.has(entry.fr);
    if (entry) seen?.add(entry.fr);
    out.push(
      <button key={`g${start}`} type="button" className={`gl ${first ? 'first' : ''}`} data-gl={entry?.fr}>
        {m[0]}
      </button>,
    );
    last = start + m[0].length;
  }
  if (last < text.length) out.push(...renderPlain(text.slice(last), `p${last}`));
  return <>{out}</>;
}

/* ---------- popup ---------- */

export interface WordTarget {
  /** glossary entry if known */
  entry?: GlossaryEntry;
  /** the word as tapped (used for unknown words and lookups) */
  word: string;
  rect: DOMRect;
}

/** Reads a click inside tappable text and returns what was tapped, if anything. */
export function targetFromClick(e: React.MouseEvent): WordTarget | null {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-gl], [data-word]');
  if (!el) return null;
  // Don't hijack a text selection (long-press to select).
  if (window.getSelection()?.toString()) return null;
  const rect = el.getBoundingClientRect();
  if (el.dataset.gl) return { entry: GLOSSARY_BY_FR.get(el.dataset.gl), word: el.textContent ?? '', rect };
  const word = el.dataset.word ?? '';
  const entry = lookupForm(word) ?? lookupForm(stripElision(word));
  return { entry, word: stripElision(word), rect };
}

const POPUP_W = 300;

export function WordPopup({
  target,
  saved,
  onToggleSave,
  onClose,
}: {
  target: WordTarget;
  saved: boolean;
  onToggleSave: (key: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; arrow: number }>({
    left: 12,
    top: target.rect.bottom + 10,
    above: false,
    arrow: 40,
  });

  // Place under the word, or above it if there isn't room before the bottom buttons.
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 180;
    const vw = window.innerWidth;
    const width = Math.min(POPUP_W, vw - 24);
    const centre = target.rect.left + target.rect.width / 2;
    const left = Math.min(Math.max(centre - width / 2, 12), vw - width - 12);
    const roomBelow = window.innerHeight - 150 - target.rect.bottom;
    const above = roomBelow < h + 14 && target.rect.top > h + 70;
    const top = above ? target.rect.top - h - 10 : target.rect.bottom + 10;
    setPos({ left, top, above, arrow: Math.min(Math.max(centre - left, 18), width - 18) });
  }, [target]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (ref.current?.contains(t)) return;
      if (t.closest('[data-gl], [data-word]')) return; // tapping another word replaces the popup
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onScroll = () => onClose();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [onClose]);

  const { entry, word } = target;
  const key = entry?.fr ?? word.toLowerCase();

  return (
    <div
      ref={ref}
      className={`word-pop ${pos.above ? 'is-above' : ''}`}
      role="dialog"
      aria-label={`Traduction : ${entry?.fr ?? word}`}
      style={{ left: pos.left, top: pos.top, width: Math.min(POPUP_W, window.innerWidth - 24), ['--arrow' as string]: `${pos.arrow}px` }}
    >
      <p className="wp-fr">{entry?.fr ?? word}</p>
      {entry ? (
        <>
          <p className="wp-en">🇬🇧 {entry.en}</p>
          {entry.note && <p className="wp-note">{entry.note}</p>}
        </>
      ) : (
        <p className="wp-note">Ce mot n’est pas dans le glossaire.</p>
      )}
      <div className="wp-actions">
        <button
          type="button"
          className={`wp-btn ${saved ? 'is-saved' : ''}`}
          onClick={() => {
            onToggleSave(key);
            sfx.tap();
          }}
          aria-pressed={saved}
        >
          {saved ? '★ Enregistré' : '☆ Mes mots'}
        </button>
        <a className="wp-btn wp-link" href={wordReferenceUrl(word)} target="_blank" rel="noopener noreferrer">
          WordReference ↗
        </a>
      </div>
    </div>
  );
}
