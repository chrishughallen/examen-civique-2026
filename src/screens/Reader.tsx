import { useEffect, useRef, useState } from 'react';
import { THEMES, type ReadingCard, type Theme } from '../types';
import type { Progress } from '../lib/storage';
import { sfx } from '../lib/sound';
import { useShowEnglish } from '../lib/storage';
import { TopBar, useKeys } from '../components/ui';
import { ReadingArticle } from '../components/ReadingArticle';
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
  const [idx, setIdx] = useState(start);
  const [readNow, setReadNow] = useState(0);
  const [xp, setXp] = useState(0);
  const [done, setDone] = useState(false);
  const [, toggleEn] = useShowEnglish();

  const card = queue[idx];
  const isRead = card ? progress.readIds.includes(card.id) : false;
  const isArchived = card ? progress.archivedIds.includes(card.id) : false;

  const advance = () => {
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

  if (done || !card) {
    return <Finished {...{ queue, readNow, xp, onPractice, onBack, onExit }} />;
  }

  return (
    <div className="screen">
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
      <main className="content" key={card.id}>
        <ReadingArticle
          card={card}
          progress={progress}
          onToggleWord={onToggleWord}
          extraTools={
            idx > 0 && (
              <button className="link-btn" onClick={back}>
                ← Page précédente
              </button>
            )
          }
        />
      </main>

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
