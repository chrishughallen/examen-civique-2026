import { useEffect, useRef, useState } from 'react';
import { INTERVIEW_THEMES, INTERVIEW_THEME_SHORT, type InterviewItem, type InterviewTheme } from '../types';
import { shuffle } from '../lib/quiz';
import { sfx } from '../lib/sound';
import { useShowEnglish, type Progress } from '../lib/storage';
import { TopBar, useKeys } from '../components/ui';
import { Recorder } from '../components/Recorder';
import { RelireLink } from '../components/RelireLink';
import { Mascot } from '../components/Mascot';
import { Confetti } from '../components/Confetti';

export const PRACTISE_XP = 5;

/* ---------- hub ---------- */

export function InterviewHub({
  items,
  progress,
  onStart,
  onExit,
}: {
  items: InterviewItem[];
  progress: Progress;
  onStart: (queue: InterviewItem[], start: number) => void;
  onExit: () => void;
}) {
  const [theme, setTheme] = useState<InterviewTheme | 'all'>('all');
  const done = new Set(progress.practisedIds);
  const list = items.filter((i) => theme === 'all' || i.theme === theme);
  const todo = list.filter((i) => !done.has(i.id));
  const practised = items.filter((i) => done.has(i.id)).length;

  const startRandom = () => onStart([...shuffle(todo), ...shuffle(list.filter((i) => done.has(i.id)))], 0);

  return (
    <div className="screen">
      <TopBar onClose={onExit} center="Entretien" />
      <main className="content">
        <section className="read-hero">
          <div className="goal-row">
            <span className="goal-title">🗣️ Entretien d’assimilation</span>
            <span className="goal-num">
              {practised}/{items.length}
            </span>
          </div>
          <div className="fat-bar">
            <div className="fat-bar-fill teal" style={{ width: `${(practised / Math.max(1, items.length)) * 100}%` }} />
          </div>
          <p className="muted small read-hero-sub">
            Après l’examen, un agent vous pose des questions à l’oral. Entraînez-vous à répondre à voix haute, enregistrez-vous,
            puis comparez avec les conseils.
          </p>
        </section>

        <div className="section-chips" role="radiogroup" aria-label="Thème">
          {(['all', ...INTERVIEW_THEMES] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={theme === t}
              className={`sec-chip ${theme === t ? 'is-on' : ''}`}
              onClick={() => setTheme(t)}
            >
              {t === 'all' ? 'Tout' : INTERVIEW_THEME_SHORT[t]}
            </button>
          ))}
        </div>

        <ul className="page-list">
          {list.map((item, i) => (
            <li key={item.id}>
              <button className="page-row" onClick={() => onStart(list, i)}>
                <span className={`page-dot ${done.has(item.id) ? 'is-read' : ''}`}>{done.has(item.id) ? '✓' : ''}</span>
                <span className="page-text">
                  <span className="page-title">{item.question}</span>
                  {theme === 'all' && <span className="page-meta">{INTERVIEW_THEME_SHORT[item.theme]}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-good" onClick={startRandom} disabled={list.length === 0}>
          {todo.length ? `S’entraîner · ${todo.length} à pratiquer` : 'Tout revoir au hasard'}
        </button>
      </footer>
    </div>
  );
}

/* ---------- session ---------- */

export function InterviewSession({
  queue,
  start,
  progress,
  onPractised,
  onOpenReading,
  onBack,
}: {
  queue: InterviewItem[];
  start: number;
  progress: Progress;
  onPractised: (id: string, firstTime: boolean) => void;
  onOpenReading: (id: string) => void;
  onBack: () => void;
}) {
  const [idx, setIdx] = useState(start);
  const [showTips, setShowTips] = useState(false);
  const [newly, setNewly] = useState(0);
  const [done, setDone] = useState(false);
  const [showEn, toggleEn] = useShowEnglish();

  const item = queue[idx];
  const isPractised = item ? progress.practisedIds.includes(item.id) : false;

  const next = () => {
    setShowTips(false);
    if (idx >= queue.length - 1) setDone(true);
    else setIdx((n) => n + 1);
    window.scrollTo(0, 0);
  };

  const practised = () => {
    if (!isPractised) {
      setNewly((n) => n + 1);
      sfx.correct();
    } else sfx.tap();
    onPractised(item.id, !isPractised);
    next();
  };

  useKeys((e) => {
    if (done) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      practised();
    } else if (e.key === 'ArrowRight') next();
    else if (e.key.toLowerCase() === 't') setShowTips((v) => !v);
  });

  if (done || !item) return <InterviewDone newly={newly} onBack={onBack} />;

  return (
    <div className="screen">
      <TopBar
        onClose={onBack}
        center={null}
        right={
          <span className="muted small tabular">
            {idx + 1}/{queue.length}
          </span>
        }
        progress={(idx + 1) / queue.length}
      />
      <main className="content" key={item.id}>
        <div className="chips">
          <span className="chip chip-teal">{INTERVIEW_THEME_SHORT[item.theme]}</span>
          {isPractised && <span className="chip chip-good">✓ Pratiquée</span>}
        </div>
        <p className="eyebrow interview-eyebrow">L’agent vous demande :</p>
        <h1 className="interview-q">« {item.question} »</h1>
        {showEn && (
          <p className="interview-en" lang="en">
            {item.question_en}
          </p>
        )}
        <button className="link-btn" onClick={toggleEn} aria-pressed={showEn}>
          {showEn ? 'Masquer l’anglais' : 'Show English'}
        </button>

        <p className="interview-howto">Prenez quelques secondes pour réfléchir, puis répondez à voix haute (1 à 2 minutes).</p>
        <Recorder key={item.id} />

        {!showTips ? (
          <button className="btn btn-ghost tips-btn" onClick={() => setShowTips(true)}>
            💡 Voir les conseils et un exemple
          </button>
        ) : (
          <section className="tips">
            <h2>💡 Une bonne réponse mentionne…</h2>
            <ul>
              {item.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            <h2>🗨️ Exemple de réponse</h2>
            <p className="sample">{item.sample}</p>
            {/\[/.test(item.sample) && <p className="muted small">Remplacez les passages entre crochets par votre propre situation.</p>}
            {item.readingIds.map((id) => (
              <RelireLink key={id} id={id} onOpen={onOpenReading} />
            ))}
          </section>
        )}
      </main>
      <footer className="bottom-bar reader-bar">
        <div className="reader-secondary single">
          <button className="btn btn-ghost" onClick={next}>
            Passer →
          </button>
        </div>
        <button className="btn btn-good" onClick={practised}>
          {isPractised ? 'Suivante' : `Pratiquée ✓  +${PRACTISE_XP} XP`}
        </button>
      </footer>
    </div>
  );
}

function InterviewDone({ newly, onBack }: { newly: number; onBack: () => void }) {
  const played = useRef(false);
  useEffect(() => {
    if (played.current || newly === 0) return;
    played.current = true;
    sfx.complete();
  }, [newly]);
  return (
    <div className="screen">
      {newly > 0 && <Confetti />}
      <main className="content center-col summary">
        <Mascot mood={newly > 0 ? 'happy' : 'neutral'} size={124} className="bounce-in" />
        <p className="eyebrow">Entretien</p>
        <h1 className="summary-title">{newly > 0 ? 'Bien parlé !' : 'Fin de la série'}</h1>
        <p className="muted">
          {newly > 0 ? `${newly} nouvelle${newly > 1 ? 's' : ''} question${newly > 1 ? 's' : ''} pratiquée${newly > 1 ? 's' : ''}` : 'Revenez quand vous voulez.'}
        </p>
        {newly > 0 && <span className="xp-chip">⚡ +{newly * PRACTISE_XP} XP</span>}
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" onClick={onBack}>
          Retour aux questions
        </button>
      </footer>
    </div>
  );
}
