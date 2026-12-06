import { useEffect, useRef } from 'react';
import { READING_BY_ID } from '../data/reading';
import type { Progress } from '../lib/storage';
import { ReadingArticle } from './ReadingArticle';

interface Props {
  cardId: string;
  progress: Progress;
  onToggleWord: (key: string) => void;
  onMarkRead: (id: string) => void;
  onClose: () => void;
}

/** A Lecture page shown on top of the current screen (quiz, results, interview). */
export function ReadingOverlay({ cardId, progress, onToggleWord, onMarkRead, onClose }: Props) {
  const card = READING_BY_ID.get(cardId);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    // Lock the page behind the overlay.
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (!card) return null;
  const isRead = progress.readIds.includes(card.id);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={card.title}>
      <div className="overlay-panel" ref={panel} tabIndex={-1}>
        <div className="overlay-head">
          <span className="eyebrow">📖 Lecture</span>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <ReadingArticle card={card} progress={progress} onToggleWord={onToggleWord} />
        <div className="overlay-foot">
          {!isRead && (
            <button
              className="btn btn-good"
              onClick={() => {
                onMarkRead(card.id);
                onClose();
              }}
            >
              J’ai lu ✓ +5 XP
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            Retour
          </button>
        </div>
      </div>
    </div>
  );
}
