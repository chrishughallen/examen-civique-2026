import { useEffect, useRef, useState } from 'react';
import { TopBar } from '../components/ui';
import { formatClock } from '../lib/quiz';
import { sfx } from '../lib/sound';
import { loadDraft, saveDraft } from '../lib/storage';
import { EE_CHECKLIST, EE_TASK_LABEL, TCF, countWords, levelFromNote, type WritingPrompt } from './types';
import { Checklist } from './Checklist';

interface Props {
  prompts: WritingPrompt[];
  mock: boolean;
  /** marks out of 20, one per prompt, and the overall mark */
  onMarked: (marks: number[], overall: number) => void;
  onExit: () => void;
}

/** Expression écrite: one task (practice) or the 3 tasks in 30 minutes (mock). */
export default function Writing({ prompts, mock, onMarked, onExit }: Props) {
  const [texts, setTexts] = useState<string[]>(() => prompts.map((p) => (mock ? '' : loadDraft(p.id))));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'write' | 'review'>('write');
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [showPhrases, setShowPhrases] = useState(false);
  const [checks, setChecks] = useState<boolean[][]>(() => prompts.map(() => [false, false, false, false, false]));
  const [saved, setSaved] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const limit = TCF.ee.minutes * 60_000;
  const elapsed = now - startedAt;
  const remaining = Math.max(0, limit - elapsed);
  const p = prompts[idx];

  useEffect(() => {
    if (phase !== 'write') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Mock: time's up → straight to review.
  useEffect(() => {
    if (mock && phase === 'write' && remaining === 0) setPhase('review');
  }, [mock, phase, remaining]);

  // Practice: keep a draft so nothing is lost if you leave.
  useEffect(() => {
    if (!mock) prompts.forEach((pr, i) => saveDraft(pr.id, texts[i]));
  }, [mock, prompts, texts]);

  // The word-count criterion is ticked automatically.
  const inRange = (i: number) => {
    const n = countWords(texts[i]);
    return n >= prompts[i].minWords && n <= prompts[i].maxWords;
  };

  const marks = prompts.map((_, i) => checks[i].reduce((a, c, k) => a + ((k === 1 ? inRange(i) : c) ? 4 : 0), 0));
  const overall = Math.round(marks.reduce((a, b) => a + b, 0) / marks.length);

  if (phase === 'review') {
    return (
      <div className="screen">
        <TopBar onClose={onExit} center={mock ? 'Expression écrite · résultat' : 'Correction'} />
        <main className="content">
          {prompts.map((pr, i) => {
            const n = countWords(texts[i]);
            return (
              <section key={pr.id} className="ee-review">
                <p className="eyebrow">
                  Tâche {pr.task} · {EE_TASK_LABEL[pr.task]}
                </p>
                <p className="ee-prompt-small">{pr.prompt}</p>
                <h3 className="section-title">Votre texte</h3>
                <div className={`ee-mine ${texts[i].trim() ? '' : 'is-empty'}`}>{texts[i].trim() || '(rien écrit)'}</div>
                <p className={`ee-count ${inRange(i) ? 'text-good' : 'text-bad'}`}>
                  {n} mots · demandé : {pr.minWords} à {pr.maxWords}
                  {!inRange(i) && ' · à l’examen, une copie hors limites peut être notée « A1 non atteint »'}
                </p>
                <h3 className="section-title">Exemple de réponse (niveau B2)</h3>
                <div className="sample">{pr.model}</div>
                {pr.keyPhrases.length > 0 && (
                  <ul className="phrases">
                    {pr.keyPhrases.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                )}
                <h3 className="section-title">Auto-évaluation</h3>
                <Checklist
                  items={EE_CHECKLIST[pr.task]}
                  checked={checks[i].map((c, k) => (k === 1 ? inRange(i) : c))}
                  locked={[1]}
                  onToggle={(k) => !saved && setChecks((all) => all.map((row, r) => (r === i ? row.map((c, kk) => (kk === k ? !c : c)) : row)))}
                />
                <p className="ee-mark">
                  Note estimée : <strong>{marks[i]}/20</strong> · {levelFromNote(marks[i])}
                </p>
              </section>
            );
          })}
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
                prompts.forEach((pr) => saveDraft(pr.id, ''));
                setSaved(true);
                sfx.complete();
              }}
            >
              Enregistrer ma note · +{15 * prompts.length} XP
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

  const n = countWords(texts[idx]);
  const isLast = idx === prompts.length - 1;

  return (
    <div className="screen">
      <TopBar
        onClose={() => (mock ? window.confirm('Abandonner cette épreuve ?') && onExit() : onExit())}
        center={mock ? `Tâche ${idx + 1} / 3` : `Tâche ${p.task}`}
        right={
          <span className={`timer ${mock && remaining < 5 * 60_000 ? 'timer-low' : ''}`}>
            {mock ? formatClock(remaining) : formatClock(elapsed)}
          </span>
        }
      />
      <main className="content">
        {mock && (
          <div className="segmented ee-tabs">
            {prompts.map((pr, i) => (
              <button key={pr.id} className={i === idx ? 'is-on' : ''} onClick={() => setIdx(i)}>
                Tâche {i + 1}
                <span className="seg-count">{countWords(texts[i])} mots</span>
              </button>
            ))}
          </div>
        )}
        <section className="ee-prompt">
          <p className="eyebrow">
            Tâche {p.task} · {EE_TASK_LABEL[p.task]} · {p.minWords} à {p.maxWords} mots
          </p>
          <p>{p.prompt}</p>
        </section>
        <textarea
          ref={area}
          className="ee-area"
          value={texts[idx]}
          placeholder="Écrivez votre texte ici…"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="sentences"
          onChange={(e) => {
            const v = e.target.value;
            setTexts((t) => t.map((x, i) => (i === idx ? v : x)));
          }}
        />
        <div className="ee-meta">
          <span className={`ee-words ${n === 0 ? '' : n < p.minWords || n > p.maxWords ? 'bad' : 'good'}`}>
            {n} mot{n > 1 ? 's' : ''} / {p.minWords}–{p.maxWords}
          </span>
          {!mock && <span className="muted small">Brouillon enregistré automatiquement</span>}
        </div>
        {!mock && p.keyPhrases.length > 0 && (
          <>
            <button className="link-btn" onClick={() => setShowPhrases((v) => !v)}>
              {showPhrases ? 'Masquer les expressions utiles' : '💡 Expressions utiles'}
            </button>
            {showPhrases && (
              <ul className="phrases">
                {p.keyPhrases.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            )}
          </>
        )}
        <p className="muted small exam-hint">
          {mock
            ? 'Au TCF, vous avez 30 minutes pour les trois tâches. Le correcteur automatique est désactivé.'
            : 'Le correcteur automatique est désactivé : à l’examen, vous n’en aurez pas.'}
        </p>
      </main>
      <footer className="bottom-bar">
        {mock && !isLast ? (
          <button className="btn btn-primary" onClick={() => setIdx((i) => i + 1)}>
            Tâche suivante
          </button>
        ) : (
          <button
            className="btn btn-good"
            onClick={() => {
              if (mock && !window.confirm('Terminer l’épreuve et voir la correction ?')) return;
              setPhase('review');
              window.scrollTo(0, 0);
            }}
            disabled={!mock && n === 0}
          >
            {mock ? 'Terminer l’épreuve' : 'J’ai terminé · voir la correction'}
          </button>
        )}
      </footer>
    </div>
  );
}
