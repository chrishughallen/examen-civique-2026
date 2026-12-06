import { useCallback, useEffect, useRef, useState } from 'react';
import { SECTION_SHORT, THEMES, type ReadingCard, type Theme } from '../types';
import { minutesFor } from '../data/reading';
import type { Progress } from '../lib/storage';
import { sfx } from '../lib/sound';
import { glossaryUnderlinePref, usePref, useShowEnglish } from '../lib/storage';
import { TopBar, useKeys } from '../components/ui';
import { TappableText, WordPopup, targetFromClick, type WordTarget } from '../components/Vocab';
import { Mascot } from '../components/Mascot';
import { Confetti } from '../components/Confetti';

export const READ_XP = 5;

interface Props {
  queue: ReadingCard[];
  start: number;
  progress: Progress;
  onRead: (id: string, firstTime: boolean) => void;
  onArchive: (id: string, archived: boolean) => void;
  onToggleWord: (key: string) => void;
  onPractice: (theme: Theme) => void;
  onBack: () => void;
  onExit: () => void;
}

/** One short page at a time: J'ai lu / Passer / Archiver. */
export default function Reader({ queue, start, progress, onRead, onArchive, onToggleWord, onPractice, onBack, onExit }: Props) {
  const [wordTarget, setWordTarget] = useState<WordTarget | null>(null);
  const [underline, toggleUnderline] = usePref(glossaryUnderlinePref);
  const closeWord = useCallback(() => setWordTarget(null), []);
  const [idx, setIdx] = useState(start);
  const [readNow, setReadNow] = useState(0);
  const [xp, setXp] = useState(0);
  const [done, setDone] = useState(false);
  const [showEn, toggleEn] = useShowEnglish();
  const topRef = useRef<HTMLDivElement>(null);

  const card = queue[idx];
  const isRead = card ? progress.readIds.includes(card.id) : false;
  const isArchived = card ? progress.archivedIds.includes(card.id) : false;

  const advance = () => {
    setWordTarget(null);
    if (idx >= queue.length - 1) setDone(true);
    else setIdx((n) => n + 1);
    window.scrollTo(0, 0);
  };

  const markRead = () => {
    if (!isRead) {
      setReadNow((n) => n + 1);
      setXp((x) => x + READ_XP);
      sfx.correct();
    } else sfx.tap();
    onRead(card.id, !isRead);
    advance();
  };

  const skip = () => {
    sfx.tap();
    advance();
  };

  const archive = () => {
    onArchive(card.id, !isArchived);
    sfx.tap();
    if (!isArchived) advance();
  };

  const back = () => {
    if (idx > 0) {
      setWordTarget(null);
      setIdx((n) => n - 1);
      window.scrollTo(0, 0);
    }
  };

  useKeys((e) => {
    if (done) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      markRead();
    } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 's') skip();
    else if (e.key === 'ArrowLeft') back();
    else if (e.key.toLowerCase() === 'a') archive();
    else if (e.key.toLowerCase() === 'e') toggleEn();
  });

  const seen = new Set<string>(); // first-occurrence underline, rebuilt each render

  if (done || !card) {
    return <Finished {...{ queue, readNow, xp, onPractice, onBack, onExit }} />;
  }

  return (
    <div className="screen" ref={topRef}>
      <TopBar
        onClose={onExit}
        center={null}
        right={
          <span className="muted small tabular">
            {idx + 1}/{queue.length}
          </span>
        }
        progress={(idx + 1) / queue.length}
      />
      <main
        className={`content reading ${underline ? 'gloss-on' : ''}`}
        key={card.id}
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
        <p className="reading-meta">
          Livret p. {card.page} · {minutesFor(card)} min de lecture
        </p>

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
        <div className="reading-tools">
          <button className="link-btn" onClick={toggleEn} aria-pressed={showEn}>
            {showEn ? 'Masquer l’anglais' : 'Show English summary'}
          </button>
          <button className="link-btn" onClick={toggleUnderline} aria-pressed={underline}>
            {underline ? 'Masquer le soulignage' : 'Souligner le vocabulaire'}
          </button>
          {idx > 0 && (
            <button className="link-btn" onClick={back}>
              ← Page précédente
            </button>
          )}
        </div>
        <p className="vocab-hint">💡 Touchez un mot pour sa traduction</p>
      </main>
      {wordTarget && (
        <WordPopup
          target={wordTarget}
          saved={progress.savedWords.includes(wordTarget.entry?.fr ?? wordTarget.word.toLowerCase())}
          onToggleSave={onToggleWord}
          onClose={closeWord}
        />
      )}

      <footer className="bottom-bar reader-bar">
        <div className="reader-secondary">
          <button className="btn btn-ghost" onClick={archive}>
            {isArchived ? 'Restaurer' : '🗄 Archiver'}
          </button>
          <button className="btn btn-ghost" onClick={skip}>
            Passer →
          </button>
        </div>
        <button className="btn btn-good" onClick={markRead}>
          {isRead ? 'Suivant' : `J’ai lu ✓  +${READ_XP} XP`}
        </button>
      </footer>
    </div>
  );
}

function Finished({
  queue,
  readNow,
  xp,
  onPractice,
  onBack,
  onExit,
}: {
  queue: ReadingCard[];
  readNow: number;
  xp: number;
  onPractice: (theme: Theme) => void;
  onBack: () => void;
  onExit: () => void;
}) {
  const sections = new Set(queue.map((c) => c.section));
  const theme = sections.size === 1 ? ([...sections][0] as string) : null;
  const practiceTheme = theme && (THEMES as readonly string[]).includes(theme) ? (theme as Theme) : null;
  const played = useRef(false);

  useEffect(() => {
    if (played.current || readNow === 0) return;
    played.current = true;
    sfx.complete();
  }, [readNow]);

  return (
    <div className="screen">
      {readNow > 0 && <Confetti />}
      <main className="content center-col summary">
        <Mascot mood={readNow > 0 ? 'happy' : 'neutral'} size={124} className="bounce-in" />
        <p className="eyebrow">Lecture</p>
        <h1 className="summary-title">{readNow > 0 ? 'Bien lu !' : 'Fin de la sélection'}</h1>
        <p className="muted">
          {readNow > 0
            ? `${readNow} nouvelle${readNow > 1 ? 's' : ''} page${readNow > 1 ? 's' : ''} lue${readNow > 1 ? 's' : ''}`
            : 'Aucune nouvelle page lue cette fois.'}
        </p>
        {xp > 0 && <span className="xp-chip">⚡ +{xp} XP</span>}
        {practiceTheme && <p className="muted small">Envie de vérifier ce que vous avez retenu ?</p>}
      </main>
      <footer className="bottom-bar">
        {practiceTheme && (
          <button className="btn btn-primary" onClick={() => onPractice(practiceTheme)}>
            🎯 S’entraîner sur ce thème
          </button>
        )}
        <button className={`btn ${practiceTheme ? 'btn-ghost' : 'btn-primary'}`} onClick={onBack}>
          Retour à la lecture
        </button>
        <button className="link-btn" onClick={onExit}>
          Accueil
        </button>
      </footer>
    </div>
  );
}
