import { useEffect, useRef, useState } from 'react';
import { EXAM_DURATION_MS, formatClock, type SessionItem } from '../lib/quiz';
import { QuestionChips, TopBar, digitIndex, useKeys } from '../components/ui';
import { Options } from '../components/Options';
import { sfx } from '../lib/sound';

interface Props {
  items: SessionItem[];
  onFinish: (answers: (number | null)[], elapsedMs: number, timedOut: boolean) => void;
  onExit: () => void;
}

/** Mock exam: no feedback until the end, 45-minute countdown. */
export default function Exam({ items, onFinish, onExit }: Props) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null));
  const finished = useRef(false);

  const remaining = Math.max(0, startedAt + EXAM_DURATION_MS - now);
  const item = items[idx];
  const isLast = idx === items.length - 1;
  const answeredCount = answers.filter((a) => a !== null).length;

  const finish = (timedOut: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onFinish(answers, Math.min(Date.now() - startedAt, EXAM_DURATION_MS), timedOut);
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (remaining === 0) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  const choose = (i: number) => {
    sfx.tap();
    setAnswers((a) => a.map((v, n) => (n === idx ? i : v)));
  };

  const go = (n: number) => {
    setIdx(Math.min(items.length - 1, Math.max(0, n)));
    window.scrollTo(0, 0);
  };

  const submit = () => {
    const missing = items.length - answeredCount;
    const msg = missing
      ? `${missing} question${missing > 1 ? 's' : ''} sans réponse. Terminer quand même ?`
      : 'Terminer l’examen et voir le résultat ?';
    if (window.confirm(msg)) finish(false);
  };

  const next = () => (isLast ? submit() : go(idx + 1));

  const quit = () => {
    if (window.confirm('Abandonner l’examen ? Vos réponses ne seront pas enregistrées.')) onExit();
  };

  useKeys((e) => {
    const d = digitIndex(e, item.order.length);
    if (d !== null) return choose(d);
    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') go(idx - 1);
  });

  const low = remaining < 5 * 60 * 1000;

  return (
    <div className="screen">
      <TopBar
        onClose={quit}
        center={`${idx + 1} / ${items.length}`}
        right={
          <span className={`timer ${low ? 'timer-low' : ''}`} aria-label="Temps restant">
            {formatClock(remaining)}
          </span>
        }
        progress={answeredCount / items.length}
      />
      <main className="content">
        <QuestionChips q={item.q} />
        <h1 className="question">{item.q.question_fr}</h1>
        <Options item={item} selected={answers[idx]} revealed={false} onSelect={choose} />
        <p className="muted small exam-hint">
          {answeredCount} / {items.length} répondues · vous pouvez changer de réponse jusqu’à la fin
        </p>
      </main>
      <footer className="bottom-bar bottom-bar-split">
        <button className="btn btn-ghost" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Question précédente">
          ←
        </button>
        <button className="btn btn-primary" onClick={next}>
          {isLast ? 'Terminer l’examen' : answers[idx] === null ? 'Passer' : 'Suivant'}
        </button>
      </footer>
    </div>
  );
}
