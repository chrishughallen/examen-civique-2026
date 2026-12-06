import { useEffect, useRef, type ReactNode } from 'react';
import type { Question } from '../types';
import { THEME_SHORT } from '../types';
import { useShowEnglish } from '../lib/storage';

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className="progress-fill" style={{ transform: `scaleX(${Math.min(1, Math.max(0, value))})` }} />
    </div>
  );
}

export function TopBar({
  onClose,
  center,
  right,
  progress,
}: {
  onClose: () => void;
  center?: ReactNode;
  right?: ReactNode;
  progress?: number;
}) {
  return (
    <header className="topbar">
      <div className="topbar-row">
        <button className="icon-btn" onClick={onClose} aria-label="Fermer">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
        <div className="topbar-center">
          {center == null && progress !== undefined ? <ProgressBar value={progress} /> : center}
        </div>
        <div className="topbar-right">{right}</div>
      </div>
      {center != null && progress !== undefined && <ProgressBar value={progress} />}
    </header>
  );
}

export function QuestionChips({ q }: { q: Question }) {
  return (
    <div className="chips">
      <span className="chip">{THEME_SHORT[q.theme]}</span>
      {q.type === 'situation' && <span className="chip chip-alt">Mise en situation</span>}
    </div>
  );
}

export function Explanation({ q }: { q: Question }) {
  const [showEn, toggle] = useShowEnglish();
  return (
    <div className="explain">
      <p>{q.explanation_fr}</p>
      {showEn && (
        <p className="explain-en" lang="en">
          {q.explanation_en}
        </p>
      )}
      <button className="link-btn" onClick={toggle} aria-pressed={showEn}>
        {showEn ? 'Masquer l’anglais' : 'Show English'}
      </button>
    </div>
  );
}

/** Calls handler for global key presses, ignoring modified keys and form fields. */
export function useKeys(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Returns 0-based option index for keys "1"…"9", else null. */
export function digitIndex(e: KeyboardEvent, count: number): number | null {
  if (!/^[1-9]$/.test(e.key)) return null;
  const i = Number(e.key) - 1;
  return i < count ? i : null;
}
