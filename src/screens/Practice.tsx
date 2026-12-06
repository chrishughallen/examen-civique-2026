import { useEffect, useRef, useState } from 'react';
import type { Question } from '../types';
import { correctDisplayIndex, isCorrect, type SessionItem } from '../lib/quiz';
import { sfx } from '../lib/sound';
import { Explanation, QuestionChips, TopBar, digitIndex, useKeys } from '../components/ui';
import { Options } from '../components/Options';
import { Mascot } from '../components/Mascot';
import { Confetti } from '../components/Confetti';
import { RelireLink } from '../components/RelireLink';

export const XP_CORRECT = 10;
export const XP_COMBO_BONUS = 5; // extra per answer once you're on a 3+ combo

const PRAISE = ['Excellent !', 'Bravo !', 'Parfait !', 'Très bien !', 'Super !', 'Impeccable !', 'Chapeau !', 'Magnifique !'];
const OOPS = ['Pas tout à fait…', 'Presque !', 'Oups !', 'Pas grave, on apprend !'];
const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

interface Props {
  title: string;
  items: SessionItem[];
  onAnswer: (q: Question, correct: boolean, xp: number) => void;
  onRestart: () => void;
  onExit: () => void;
  restartLabel?: string;
  /** opens a Lecture page on top of the session */
  onOpenReading?: (id: string) => void;
  /** called once when the session's summary appears */
  onComplete?: () => void;
  /** optional line under the feedback, e.g. mastery progress for mistakes */
  feedbackNote?: (q: Question, correct: boolean) => string | null;
}

/** Theme drill and mistakes review: pick → Vérifier → feedback sheet → Continuer. */
export default function Practice({
  title,
  items,
  onAnswer,
  onRestart,
  onExit,
  restartLabel = 'Rejouer',
  onOpenReading,
  onComplete,
  feedbackNote,
}: Props) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xp, setXp] = useState(0);
  const [lastXp, setLastXp] = useState(0);
  const [done, setDone] = useState(false);

  const item = items[idx];
  const isLast = idx === items.length - 1;
  const ok = checked && isCorrect(item, selected);

  const choose = (i: number) => {
    if (checked || done) return;
    setSelected(i);
    sfx.tap();
  };

  const check = () => {
    if (selected === null || checked) return;
    const right = isCorrect(item, selected);
    const newCombo = right ? combo + 1 : 0;
    const gained = right ? XP_CORRECT + (newCombo >= 3 ? XP_COMBO_BONUS : 0) : 0;
    setChecked(true);
    setCombo(newCombo);
    setBestCombo((b) => Math.max(b, newCombo));
    setLastXp(gained);
    setXp((x) => x + gained);
    if (right) setScore((s) => s + 1);
    setMessage(right ? (newCombo >= 3 ? `${newCombo} d’affilée !` : pick(PRAISE)) : pick(OOPS));
    if (right && [3, 5, 10, 15, 20].includes(newCombo)) sfx.combo();
    else if (right) sfx.correct();
    else sfx.wrong();
    onAnswer(item.q, right, gained);
  };

  const next = () => {
    if (!checked) return;
    if (isLast) {
      setDone(true);
      return;
    }
    setIdx((n) => n + 1);
    setSelected(null);
    setChecked(false);
    window.scrollTo(0, 0);
  };

  useKeys((e) => {
    if (done) {
      if (e.key === 'Enter') onRestart();
      return;
    }
    const d = digitIndex(e, item.order.length);
    if (d !== null) return choose(d);
    if (e.key === 'Enter') {
      e.preventDefault();
      checked ? next() : check();
    }
  });

  if (done) return <Summary {...{ title, score, total: items.length, xp, bestCombo, onRestart, onExit, restartLabel, onComplete }} />;
  const note = checked && feedbackNote ? feedbackNote(item.q, ok) : null;

  return (
    <div className="screen">
      <TopBar
        onClose={onExit}
        center={null}
        right={
          combo >= 2 ? (
            <span className="combo-pill" key={combo}>
              🔥 {combo}
            </span>
          ) : (
            <span className="muted small tabular">
              {idx + 1}/{items.length}
            </span>
          )
        }
        progress={(idx + (checked ? 1 : 0)) / items.length}
      />
      <main className={`content ${checked ? 'with-sheet' : ''}`}>
        <QuestionChips q={item.q} />
        <h1 className="question">{item.q.question_fr}</h1>
        <Options item={item} selected={selected} revealed={checked} onSelect={choose} />
      </main>

      {checked ? (
        <section className={`sheet ${ok ? 'good' : 'bad'}`} aria-live="polite">
          <div className="sheet-inner">
            <div className="sheet-head">
              <span className="sheet-icon" aria-hidden="true">
                {ok ? '✓' : '✕'}
              </span>
              <p className="sheet-title">{message}</p>
              {lastXp > 0 && <span className="xp-float">+{lastXp} XP</span>}
            </div>
            {!ok && (
              <p className="sheet-answer">
                <strong>Bonne réponse :</strong> {item.q.options_fr[item.order[correctDisplayIndex(item)]]}
              </p>
            )}
            <Explanation q={item.q} />
            {note && <p className="sheet-note">{note}</p>}
            {item.q.readingId && onOpenReading && <RelireLink id={item.q.readingId} onOpen={onOpenReading} />}
            <button className={`btn ${ok ? 'btn-good' : 'btn-bad'}`} onClick={next}>
              {isLast ? 'Terminer' : 'Continuer'}
            </button>
          </div>
        </section>
      ) : (
        <footer className="bottom-bar">
          <button className="btn btn-good" onClick={check} disabled={selected === null}>
            Vérifier
          </button>
        </footer>
      )}
    </div>
  );
}

function Summary({
  title,
  score,
  total,
  xp,
  bestCombo,
  onRestart,
  onExit,
  restartLabel,
  onComplete,
}: {
  title: string;
  score: number;
  total: number;
  xp: number;
  bestCombo: number;
  onRestart: () => void;
  onExit: () => void;
  restartLabel: string;
  onComplete?: () => void;
}) {
  const pct = Math.round((score / total) * 100);
  const great = pct >= 80;
  const okish = pct >= 50;

  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    onComplete?.();
    if (okish) sfx.complete();
    else sfx.fail();
  }, [okish]);

  return (
    <div className="screen">
      {okish && <Confetti />}
      <main className="content center-col summary">
        <Mascot mood={okish ? 'happy' : 'sad'} size={132} className="bounce-in" />
        <p className="eyebrow">{title}</p>
        <h1 className="summary-title">
          {pct === 100 ? 'Session parfaite !' : great ? 'Excellent travail !' : okish ? 'Bien joué !' : 'On continue à s’entraîner !'}
        </h1>
        <p className="muted">
          {score} bonne{score > 1 ? 's' : ''} réponse{score > 1 ? 's' : ''} sur {total}
        </p>
        <div className="tiles">
          <div className="tile tile-gold">
            <span className="tile-label">XP gagnés</span>
            <span className="tile-value">⚡ {xp}</span>
          </div>
          <div className="tile tile-green">
            <span className="tile-label">Précision</span>
            <span className="tile-value">🎯 {pct} %</span>
          </div>
          <div className="tile tile-orange">
            <span className="tile-label">Combo max</span>
            <span className="tile-value">🔥 {bestCombo}</span>
          </div>
        </div>
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" onClick={onRestart}>
          {restartLabel}
        </button>
        <button className="btn btn-ghost" onClick={onExit}>
          Accueil
        </button>
      </footer>
    </div>
  );
}
