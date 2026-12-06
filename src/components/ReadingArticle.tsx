import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SECTION_SHORT, type ReadingCard } from '../types';
import { minutesFor } from '../data/reading';
import { glossaryUnderlinePref, usePref, useShowEnglish, type Progress } from '../lib/storage';
import { useSpeech } from '../lib/speech';
import { TappableText, WordPopup, targetFromClick, type WordTarget } from './Vocab';

interface Props {
  card: ReadingCard;
  progress: Progress;
  onToggleWord: (key: string) => void;
  /** extra links shown with the page tools (e.g. "page précédente") */
  extraTools?: ReactNode;
}

/** One reading page: tappable vocabulary, key points, English summary, read-aloud. */
export function ReadingArticle({ card, progress, onToggleWord, extraTools }: Props) {
  const [wordTarget, setWordTarget] = useState<WordTarget | null>(null);
  const [underline, toggleUnderline] = usePref(glossaryUnderlinePref);
  const [showEn, toggleEn] = useShowEnglish();
  const { speaking, speak, stop, supported } = useSpeech();
  const closeWord = useCallback(() => setWordTarget(null), []);

  // New page: close popups and stop reading aloud.
  useEffect(() => {
    setWordTarget(null);
    stop();
  }, [card.id, stop]);

  const isRead = progress.readIds.includes(card.id);
  const isArchived = progress.archivedIds.includes(card.id);
  const seen = new Set<string>(); // first-occurrence underline

  const listen = () =>
    speaking ? stop() : speak([card.title, ...card.body, 'À retenir.', ...card.keyPoints]);

  return (
    <>
      <article
        className={`reading ${underline ? 'gloss-on' : ''}`}
        onClick={(e) => {
          const t = targetFromClick(e);
          if (t) setWordTarget(t);
        }}
      >
        <div className="chips">
          <span className="chip">{SECTION_SHORT[card.section]}</span>
          {isRead && <span className="chip chip-good">✓ Lu</span>}
          {isArchived && <span className="chip chip-alt">Archivée</span>}
        </div>
        <h1 className="reading-title">{card.title}</h1>
        <div className="reading-meta-row">
          <p className="reading-meta">
            Livret p. {card.page} · {minutesFor(card)} min de lecture
          </p>
          {supported && (
            <button type="button" className={`listen-btn ${speaking ? 'is-on' : ''}`} onClick={listen} aria-pressed={speaking}>
              {speaking ? '⏹ Arrêter' : '🔊 Écouter'}
            </button>
          )}
        </div>

        {card.body.map((para, i) => (
          <p key={i} className="reading-p">
            <TappableText text={para} seen={seen} />
          </p>
        ))}

        {card.keyPoints.length > 0 && (
          <aside className="keypoints">
            <h2>💡 À retenir</h2>
            <ul>
              {card.keyPoints.map((k, i) => (
                <li key={i}>
                  <TappableText text={k} seen={seen} />
                </li>
              ))}
            </ul>
          </aside>
        )}

        {showEn && (
          <aside className="summary-en" lang="en">
            <h2>In English</h2>
            <p>{card.summary_en}</p>
          </aside>
        )}
      </article>
      <div className="reading-tools">
        <button className="link-btn" onClick={toggleEn} aria-pressed={showEn}>
          {showEn ? 'Masquer l’anglais' : 'Show English summary'}
        </button>
        <button className="link-btn" onClick={toggleUnderline} aria-pressed={underline}>
          {underline ? 'Masquer le soulignage' : 'Souligner le vocabulaire'}
        </button>
        {extraTools}
      </div>
      <p className="vocab-hint">💡 Touchez un mot pour sa traduction</p>
      {wordTarget && (
        <WordPopup
          target={wordTarget}
          saved={progress.savedWords.includes(wordTarget.entry?.fr ?? wordTarget.word.toLowerCase())}
          onToggleSave={onToggleWord}
          onClose={closeWord}
        />
      )}
    </>
  );
}
