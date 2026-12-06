import { useEffect, useRef, useState } from 'react';
import { TopBar } from '../components/ui';
import { Recorder } from '../components/Recorder';
import { formatClock } from '../lib/quiz';
import { sfx } from '../lib/sound';
import { useSpeech } from '../lib/speech';
import { EO_CHECKLIST, EO_SECONDS, EO_TASK_LABEL, levelFromNote, type SpeakingTask } from './types';
import { Checklist } from './Checklist';

interface Props {
  tasks: SpeakingTask[];
  mock: boolean;
  onMarked: (marks: number[], overall: number) => void;
  onExit: () => void;
}

/** Countdown matching the official time for each task. */
function Countdown({ seconds, onEnd }: { seconds: number; onEnd?: () => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);
  const left = startedAt ? Math.max(0, seconds * 1000 - (now - startedAt)) : seconds * 1000;

  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [startedAt]);

  useEffect(() => {
    if (startedAt && left === 0 && !ended.current) {
      ended.current = true;
      sfx.complete();
      onEnd?.();
    }
  }, [left, startedAt, onEnd]);

  return (
    <div className={`countdown-box ${left === 0 ? 'is-over' : left < 30_000 && startedAt ? 'is-low' : ''}`}>
      <span className="countdown-time">{formatClock(left)}</span>
      {!startedAt ? (
        <button className="btn btn-primary countdown-start" onClick={() => (setStartedAt(Date.now()), setNow(Date.now()))}>
          ⏱ Démarrer
        </button>
      ) : left === 0 ? (
        <span className="countdown-label">Temps écoulé</span>
      ) : (
        <span className="countdown-label">Parlez sans vous arrêter…</span>
      )}
    </div>
  );
}

function Prompt({ task, mock }: { task: SpeakingTask; mock: boolean }) {
  const { speak, speaking, stop, supported } = useSpeech();
  const [shown, setShown] = useState(mock ? 1 : 99);
  const say = (t: string) => (speaking ? stop() : speak([t]));

  if (task.task === 1) {
    const qs = task.questions.slice(0, shown);
    return (
      <section className="eo-prompt">
        <p className="eo-lead">L’examinateur vous pose des questions sur vous :</p>
        <ol className="eo-questions">
          {qs.map((q) => (
            <li key={q}>
              {q}
              {supported && (
                <button className="mini-listen" onClick={() => say(q)} aria-label="Écouter la question">
                  🔊
                </button>
              )}
            </li>
          ))}
        </ol>
        {shown < task.questions.length && (
          <button className="link-btn" onClick={() => setShown((s) => s + 1)}>
            Question suivante →
          </button>
        )}
      </section>
    );
  }
  if (task.task === 2) {
    return (
      <section className="eo-prompt">
        <p className="eo-lead">Jeu de rôle : vous posez les questions.</p>
        <p className="eo-situation">{task.situation}</p>
      </section>
    );
  }
  return (
    <section className="eo-prompt">
      <p className="eo-lead">Donnez votre point de vue et défendez-le :</p>
      <p className="eo-situation eo-big">
        {task.question}
        {supported && (
          <button className="mini-listen" onClick={() => say(task.question)} aria-label="Écouter la question">
            🔊
          </button>
        )}
      </p>
    </section>
  );
}

/** Expression orale: one task (practice) or the 3 tasks in a row (mock, 10 minutes). */
export default function Speaking({ tasks, mock, onMarked, onExit }: Props) {
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'speak' | 'review'>('speak');
  const [checks, setChecks] = useState<boolean[][]>(() => tasks.map(() => [false, false, false, false, false]));
  const [saved, setSaved] = useState(false);

  const t = tasks[idx];
  const marks = checks.map((row) => row.filter(Boolean).length * 4);
  const overall = Math.round(marks.reduce((a, b) => a + b, 0) / marks.length);

  const finishTask = () => {
    window.speechSynthesis?.cancel();
    if (idx < tasks.length - 1) setIdx((i) => i + 1);
    else setPhase('review');
    window.scrollTo(0, 0);
  };

  if (phase === 'review') {
    return (
      <div className="screen">
        <TopBar onClose={onExit} center={mock ? 'Expression orale · résultat' : 'Correction'} />
        <main className="content">
          {tasks.map((task, i) => (
            <section key={task.id} className="ee-review">
              <p className="eyebrow">
                Tâche {task.task} · {EO_TASK_LABEL[task.task]}
              </p>
              <p className="ee-prompt-small">{task.task === 2 ? task.situation : task.task === 3 ? task.question : task.title}</p>
              <section className="tips">
                <h2>💡 Conseils</h2>
                <ul>
                  {task.tips.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                {task.task === 2 && (
                  <>
                    <h2>❓ Questions possibles</h2>
                    <ul>
                      {task.questionsToAsk.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </>
                )}
                {task.task === 3 && (
                  <div className="ideas">
                    <div>
                      <h2>👍 Pour</h2>
                      <ul>
                        {task.ideas.pour.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h2>👎 Contre</h2>
                      <ul>
                        {task.ideas.contre.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
                <h2>🗨️ Exemple (niveau B2)</h2>
                <div className="sample">{task.model}</div>
              </section>
              <h3 className="section-title">Auto-évaluation (écoutez votre enregistrement)</h3>
              <Checklist
                items={EO_CHECKLIST[task.task]}
                checked={checks[i]}
                onToggle={(k) => !saved && setChecks((all) => all.map((row, r) => (r === i ? row.map((c, kk) => (kk === k ? !c : c)) : row)))}
              />
              <p className="ee-mark">
                Note estimée : <strong>{marks[i]}/20</strong> · {levelFromNote(marks[i])}
              </p>
            </section>
          ))}
          {mock && (
            <section className={`result-hero ${overall >= 10 ? 'good' : 'bad'}`}>
              <p className="result-badge">Niveau estimé : {levelFromNote(overall)}</p>
              <p className="big-score">
                {overall}
                <span>/20</span>
              </p>
              <p className="muted small">B2 au TCF = 10 à 13/20. Note indicative, basée sur votre auto-évaluation.</p>
            </section>
          )}
        </main>
        <footer className="bottom-bar">
          {!saved ? (
            <button
              className="btn btn-good"
              onClick={() => {
                onMarked(marks, overall);
                setSaved(true);
                sfx.complete();
              }}
            >
              Enregistrer ma note · +{15 * tasks.length} XP
            </button>
          ) : (
            <button className="btn btn-primary" onClick={onExit}>
              Terminé ✓ Retour
            </button>
          )}
        </footer>
      </div>
    );
  }

  return (
    <div className="screen">
      <TopBar
        onClose={() => (mock ? window.confirm('Abandonner cette épreuve ?') && onExit() : onExit())}
        center={mock ? `Tâche ${idx + 1} / 3` : `Tâche ${t.task}`}
        progress={mock ? (idx + 1) / 3 : undefined}
      />
      <main className="content" key={t.id}>
        <p className="eyebrow">
          Tâche {t.task} · {EO_TASK_LABEL[t.task]} · {Math.floor(EO_SECONDS[t.task] / 60)} min{EO_SECONDS[t.task] % 60 ? ' 30' : ''} ·
          sans préparation
        </p>
        <h1 className="interview-q">{t.title}</h1>
        <Prompt task={t} mock={mock} />
        <Countdown seconds={EO_SECONDS[t.task]} />
        <Recorder key={t.id} />
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-good" onClick={finishTask}>
          {idx < tasks.length - 1 ? 'Tâche suivante →' : 'Terminer · voir la correction'}
        </button>
      </footer>
    </div>
  );
}
