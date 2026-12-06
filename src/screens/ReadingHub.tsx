import { useState } from 'react';
import { READING_SECTIONS, SECTION_SHORT, type ReadingCard, type ReadingSection } from '../types';
import { minutesFor } from '../data/reading';
import type { Progress } from '../lib/storage';
import { TopBar, useKeys } from '../components/ui';

export type SectionFilter = ReadingSection | 'all';

interface Props {
  cards: ReadingCard[];
  progress: Progress;
  filter: SectionFilter;
  onFilter: (f: SectionFilter) => void;
  /** open a reading session over `queue`, starting at `start` */
  onOpen: (queue: ReadingCard[], start: number) => void;
  onUnarchive: (id: string) => void;
  savedCount: number;
  onWords: () => void;
  onExit: () => void;
}

export default function ReadingHub({ cards, progress, filter, onFilter, onOpen, onUnarchive, savedCount, onWords, onExit }: Props) {
  const [showArchived, setShowArchived] = useState(false);
  const read = new Set(progress.readIds);
  const archived = new Set(progress.archivedIds);

  const inFilter = cards.filter((c) => filter === 'all' || c.section === filter);
  const active = inFilter.filter((c) => !archived.has(c.id));
  const archivedHere = inFilter.filter((c) => archived.has(c.id));
  const unread = active.filter((c) => !read.has(c.id));
  const readCount = inFilter.filter((c) => read.has(c.id)).length;

  const continueReading = () => unread.length > 0 && onOpen(unread, 0);

  useKeys((e) => {
    if (e.key === 'Enter') continueReading();
  });

  const sectionStats = (s: SectionFilter) => {
    const list = cards.filter((c) => s === 'all' || c.section === s);
    return `${list.filter((c) => read.has(c.id)).length}/${list.length}`;
  };

  const list = showArchived ? archivedHere : active;

  return (
    <div className="screen">
      <TopBar
        onClose={onExit}
        center="Lecture"
        right={
          <button className="words-pill" onClick={onWords} aria-label={`Mes mots : ${savedCount}`}>
            ★ Mes mots{savedCount > 0 ? ` · ${savedCount}` : ''}
          </button>
        }
      />
      <main className="content">
        <section className="read-hero">
          <div className="goal-row">
            <span className="goal-title">📖 Livret du citoyen</span>
            <span className="goal-num">
              {readCount}/{inFilter.length} lues
            </span>
          </div>
          <div className="fat-bar">
            <div className="fat-bar-fill green" style={{ width: `${inFilter.length ? (readCount / inFilter.length) * 100 : 0}%` }} />
          </div>
          <p className="muted small read-hero-sub">
            De courtes pages tirées du livret officiel (édition mai 2026). Lisez, passez ou archivez à votre rythme.
          </p>
        </section>

        <div className="section-chips" role="radiogroup" aria-label="Partie">
          {(['all', ...READING_SECTIONS] as const).map((s) => (
            <button
              key={s}
              role="radio"
              aria-checked={filter === s}
              className={`sec-chip ${filter === s ? 'is-on' : ''}`}
              onClick={() => {
                onFilter(s);
                setShowArchived(false);
              }}
            >
              {s === 'all' ? 'Tout' : SECTION_SHORT[s]}
              <span className="sec-count">{sectionStats(s)}</span>
            </button>
          ))}
        </div>

        <div className="list-head">
          <h2 className="section-title">{showArchived ? `Archivées (${archivedHere.length})` : `Pages (${active.length})`}</h2>
          {(archivedHere.length > 0 || showArchived) && (
            <button className="link-btn" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? '← Retour aux pages' : `🗄 Archivées (${archivedHere.length})`}
            </button>
          )}
        </div>

        {list.length === 0 ? (
          <p className="muted empty">{showArchived ? 'Aucune page archivée.' : 'Toutes les pages de cette partie sont archivées.'}</p>
        ) : (
          <ul className="page-list">
            {list.map((c, i) => {
              const isRead = read.has(c.id);
              return (
                <li key={c.id}>
                  <button className="page-row" onClick={() => (showArchived ? onOpen([c], 0) : onOpen(active, i))}>
                    <span className={`page-dot ${isRead ? 'is-read' : ''}`} aria-label={isRead ? 'Lu' : 'Non lu'}>
                      {isRead ? '✓' : ''}
                    </span>
                    <span className="page-text">
                      <span className="page-title">{c.title}</span>
                      <span className="page-meta">
                        {filter === 'all' && `${SECTION_SHORT[c.section]} · `}p. {c.page} · {minutesFor(c)} min
                      </span>
                    </span>
                  </button>
                  {showArchived && (
                    <button className="unarchive" onClick={() => onUnarchive(c.id)}>
                      Restaurer
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
      {!showArchived && (
        <footer className="bottom-bar">
          <button className="btn btn-good" onClick={continueReading} disabled={unread.length === 0}>
            {unread.length > 0 ? `Continuer la lecture · ${unread.length}` : 'Tout est lu 🎉'}
          </button>
        </footer>
      )}
    </div>
  );
}
