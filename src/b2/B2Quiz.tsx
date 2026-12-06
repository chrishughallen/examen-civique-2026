import { useCallback, useEffect, useRef, useState } from 'react';
import { Options } from '../components/Options';
import { TopBar, digitIndex, useKeys } from '../components/ui';
import { TappableText, WordPopup, targetFromClick, type WordTarget } from '../components/Vocab';
import { Mascot } from '../components/Mascot';
import { Confetti } from '../components/Confetti';
import { formatClock, isCorrect } from '../lib/quiz';
import { sfx } from '../lib/sound';
import { useScriptPlayer } from '../lib/speech';
import { useShowEnglish, type Progress } from '../lib/storage';
import {
  LEVELS,
  TCF,
  emptyLevelStats,
  estimateFromLevels,
  reachesB2,
  type B2Item,
  type GrammarItem,
  type Level,
  type ListeningItem,
  type QuizKind,
  type ReadingItem,
} from './types';

type Item = { q: B2Item; order: number[] };

const levelOf = (q: B2Item): Level | null => ('level' in q && (LEVELS as string[]).includes(q.level) ? (q.level as Level) : null);

const TITLE: Record<QuizKind, string> = { co: 'Compréhension orale', ce: 'Compréhension écrite', gr: 'Grammaire B2' };

/* ---------- stimulus: sentence, document or recording ---------- */

function Sentence({ item }: { item: GrammarItem }) {
  const [before, after] = item.sentence.split('___');
  return (
    <p className="gr-sentence">
      {before}
      <span className="gr-blank">…</span>
      {after}
    </p>
  );
}

function Document({ item, vocab }: { item: ReadingItem; vocab: boolean }) {
  const seen = new Set<string>();
  return (
    <div className="doc">
      <span className="doc-type">{item.docType}</span>
      <div className="doc-text">
        {item.text.split('\n').map((line, i) => (
          <p key={i}>{vocab ? <TappableText text={line} seen={seen} /> : line}</p>
        ))}
      </div>
    </div>
  );
}

function Transcript({ item }: { item: ListeningItem }) {
  return (
    <div className="transcript">
      {item.script.map((l, i) => (
        <p key={i}>
          {l.speaker !== 'N' && <strong>{l.speaker === 'A' ? 'Personne 1' : 'Personne 2'} : </strong>}
          {l.text}
        </p>
      ))}
    </div>
  );
}

function Listen({
  item,
  once,
  heard,
  onHeard,
}: {
  item: ListeningItem;
  /** exam conditions: a single listening */
  once: boolean;
  heard: boolean;
  onHeard: () => void;
}) {
  const { play, stop, playing, voices, supported } = useScriptPlayer();
  const [slow, setSlow] = useState(false);
  const noFrench = voices !== null && voices.length === 0;

  if (!supported) return <p className="voice-warn">La lecture audio n’est pas disponible dans ce navigateur.</p>;

  // Exam conditions: the recording counts as heard as soon as it starts, and can't be stopped and restarted.
  const locked = once && heard;
  return (
    <div className="listen">
      <span className="doc-type">{item.kind}</span>
      <button
        type="button"
        className={`listen-play ${playing ? 'is-playing' : ''}`}
        disabled={locked}
        onClick={() => {
          if (playing) return stop();
          if (once) onHeard();
          play(item.script, slow ? 0.8 : 1, once ? undefined : onHeard);
        }}
      >
        {playing ? (once ? '🔊 Écoute en cours…' : '⏹ Arrêter') : locked ? '✓ Écouté' : heard ? '🔁 Réécouter' : '▶ Écouter'}
      </button>
      {once ? (
        <p className="listen-note">Une seule écoute, comme à l’examen.</p>
      ) : (
        <label className="listen-slow">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> Plus lent
        </label>
      )}
      {noFrench && (
        <p className="voice-warn">
          Aucune voix française trouvée sur cet appareil. Sur Android : Paramètres → Synthèse vocale → installez la langue
          française.
        </p>
      )}
    </div>
  );
}

function Stimulus({ kind, item, vocab, once, heard, onHeard }: { kind: QuizKind; item: B2Item; vocab: boolean; once: boolean; heard: boolean; onHeard: () => void }) {
  if (kind === 'gr') return <Sentence item={item as GrammarItem} />;
  if (kind === 'ce') return <Document item={item as ReadingItem} vocab={vocab} />;
  return <Listen key={item.id} item={item as ListeningItem} once={once} heard={heard} onHeard={onHeard} />;
}

const questionText = (kind: QuizKind, q: B2Item) => (kind === 'gr' ? 'Complétez la phrase.' : (q as ReadingItem).question);

function Explain({ q }: { q: B2Item }) {
  const [showEn, toggle] = useShowEnglish();
  return (
    <div className="explain">
      <p>{q.explanation_fr}</p>
      {showEn && (
        <p className="explain-en" lang="en">
          {q.explanation_en}
        </p>
      )}
      <button className="link-btn" onClick={toggle}>
        {showEn ? 'Masquer l’anglais' : 'Show English'}
      </button>
    </div>
  );
}

/* ---------- component ---------- */

interface Props {
  kind: QuizKind;
  mode: 'practice' | 'mock';
  items: Item[];
  progress: Progress;
  onToggleWord: (key: string) => void;
  /** practice: called after each answer */
  onAnswer: (q: B2Item, correct: boolean) => void;
  /** mock: called once at the end with every answer */
  onMockDone: (results: { q: B2Item; correct: boolean }[], level: string | null) => void;
  onRestart: () => void;
  onExit: () => void;
}

export default function B2Quiz(props: Props) {
  return props.mode === 'mock' ? <Mock {...props} /> : <PracticeQuiz {...props} />;
}

function useWordPopup(progress: Progress, onToggleWord: (k: string) => void) {
  const [target, setTarget] = useState<WordTarget | null>(null);
  const close = useCallback(() => setTarget(null), []);
  const onClick = (e: React.MouseEvent) => {
    const t = targetFromClick(e);
    if (t) setTarget(t);
  };
  const popup = target && (
    <WordPopup
      target={target}
      saved={progress.savedWords.includes(target.entry?.fr ?? target.word.toLowerCase())}
      onToggleSave={onToggleWord}
      onClose={close}
    />
  );
  return { onClick, popup, close };
}

/* ---------- practice ---------- */

function PracticeQuiz({ kind, items, progress, onToggleWord, onAnswer, onRestart, onExit }: Props) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [heard, setHeard] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [results, setResults] = useState<{ q: B2Item; correct: boolean }[]>([]);
  const [done, setDone] = useState(false);
  const words = useWordPopup(progress, onToggleWord);

  const item = items[idx];
  const ok = checked && isCorrect(item, selected);

  const check = () => {
    if (selected === null || checked) return;
    const right = isCorrect(item, selected);
    setChecked(true);
    setResults((r) => [...r, { q: item.q, correct: right }]);
    if (right) sfx.correct();
    else sfx.wrong();
    onAnswer(item.q, right);
  };

  const next = () => {
    if (!checked) return;
    words.close();
    if (idx === items.length - 1) return setDone(true);
    setIdx((n) => n + 1);
    setSelected(null);
    setChecked(false);
    setHeard(false);
    setShowScript(false);
    window.scrollTo(0, 0);
  };

  useKeys((e) => {
    if (done) return;
    const d = digitIndex(e, item.order.length);
    if (d !== null && !checked) return setSelected(d);
    if (e.key === 'Enter') {
      e.preventDefault();
      checked ? next() : check();
    }
  });

  if (done) return <Results kind={kind} results={results} practice onRestart={onRestart} onExit={onExit} />;

  return (
    <div className="screen">
      <TopBar
        onClose={onExit}
        center={null}
        right={
          <span className="muted small tabular">
            {idx + 1}/{items.length}
          </span>
        }
        progress={(idx + (checked ? 1 : 0)) / items.length}
      />
      <main className={`content b2-q ${checked ? 'with-sheet' : ''} gloss-on`} onClick={kind === 'ce' ? words.onClick : undefined}>
        <div className="chips">
          <span className="chip chip-red">{TITLE[kind]}</span>
          {'level' in item.q && <span className="chip chip-alt">{item.q.level}</span>}
          {'topic' in item.q && <span className="chip chip-alt">{item.q.topic}</span>}
        </div>
        <Stimulus kind={kind} item={item.q} vocab once={false} heard={heard} onHeard={() => setHeard(true)} />
        <h1 className="question b2-question">{questionText(kind, item.q)}</h1>
        <Options item={item} selected={selected} revealed={checked} onSelect={(i) => !checked && (setSelected(i), sfx.tap())} />
      </main>
      {words.popup}
      {checked ? (
        <section className={`sheet ${ok ? 'good' : 'bad'}`} aria-live="polite">
          <div className="sheet-inner">
            <div className="sheet-head">
              <span className="sheet-icon">{ok ? '✓' : '✕'}</span>
              <p className="sheet-title">{ok ? 'Bonne réponse !' : 'Pas tout à fait…'}</p>
              {ok && <span className="xp-float">+10 XP</span>}
            </div>
            {!ok && (
              <p className="sheet-answer">
                <strong>Bonne réponse :</strong> {item.q.options_fr[item.q.correctIndex]}
              </p>
            )}
            <Explain q={item.q} />
            {kind === 'co' && (
              <>
                <button className="link-btn" onClick={() => setShowScript((v) => !v)}>
                  {showScript ? 'Masquer la transcription' : '📝 Voir la transcription'}
                </button>
                {showScript && <Transcript item={item.q as ListeningItem} />}
              </>
            )}
            <button className={`btn ${ok ? 'btn-good' : 'btn-bad'}`} onClick={next}>
              {idx === items.length - 1 ? 'Terminer' : 'Continuer'}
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

/* ---------- mock exam section ---------- */

function Mock({ kind, items, onMockDone, onExit }: Props) {
  const minutes = kind === 'co' ? TCF.co.minutes : TCF.ce.minutes;
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null));
  const [heard, setHeard] = useState<boolean[]>(() => items.map(() => false));
  const [finished, setFinished] = useState<{ q: B2Item; correct: boolean; chosen: number | null; item: Item }[] | null>(null);
  const finishing = useRef(false);

  const remaining = Math.max(0, startedAt + minutes * 60_000 - now);
  const item = items[idx];

  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    window.speechSynthesis?.cancel();
    const res = items.map((it, i) => ({ q: it.q, correct: isCorrect(it, answers[i]), chosen: answers[i], item: it }));
    const stats = emptyLevelStats();
    for (const r of res) {
      const L = levelOf(r.q);
      if (L) stats[L] = { n: stats[L].n + 1, ok: stats[L].ok + (r.correct ? 1 : 0) };
    }
    const est = estimateFromLevels(stats, 1).level;
    onMockDone(
      res.map(({ q, correct }) => ({ q, correct })),
      est,
    );
    if (reachesB2(est)) sfx.complete();
    else sfx.fail();
    setFinished(res);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (remaining === 0 && !finished) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  const next = () => {
    if (idx === items.length - 1) {
      const missing = answers.filter((a) => a === null).length;
      if (window.confirm(missing ? `${missing} question(s) sans réponse. Terminer cette épreuve ?` : 'Terminer cette épreuve ?')) finish();
      return;
    }
    window.speechSynthesis?.cancel();
    setIdx((n) => n + 1);
    window.scrollTo(0, 0);
  };

  useKeys((e) => {
    if (finished) return;
    const d = digitIndex(e, item.order.length);
    if (d !== null) setAnswers((a) => a.map((v, n) => (n === idx ? d : v)));
    else if (e.key === 'Enter') {
      e.preventDefault();
      next();
    }
  });

  if (finished) return <MockResults kind={kind} res={finished} onExit={onExit} />;

  return (
    <div className="screen">
      <TopBar
        onClose={() => window.confirm('Abandonner cette épreuve ? Vos réponses ne seront pas enregistrées.') && onExit()}
        center={`${idx + 1} / ${items.length}`}
        right={<span className={`timer ${remaining < 3 * 60_000 ? 'timer-low' : ''}`}>{formatClock(remaining)}</span>}
        progress={(idx + 1) / items.length}
      />
      <main className="content b2-q" key={item.q.id}>
        <div className="chips">
          <span className="chip chip-red">Examen blanc · {TITLE[kind]}</span>
        </div>
        <Stimulus
          kind={kind}
          item={item.q}
          vocab={false}
          once
          heard={heard[idx]}
          onHeard={() => setHeard((h) => h.map((v, n) => (n === idx ? true : v)))}
        />
        <h1 className="question b2-question">{questionText(kind, item.q)}</h1>
        <Options
          item={item}
          selected={answers[idx]}
          revealed={false}
          onSelect={(i) => {
            sfx.tap();
            setAnswers((a) => a.map((v, n) => (n === idx ? i : v)));
          }}
        />
        <p className="muted small exam-hint">Pas de retour en arrière : comme à l’examen, on avance question par question.</p>
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" onClick={next}>
          {idx === items.length - 1 ? 'Terminer l’épreuve' : answers[idx] === null ? 'Passer' : 'Suivant'}
        </button>
      </footer>
    </div>
  );
}

/* ---------- results ---------- */

function LevelTable({ results }: { results: { q: B2Item; correct: boolean }[] }) {
  const rows = LEVELS.map((L) => {
    const r = results.filter((x) => levelOf(x.q) === L);
    return { L, n: r.length, ok: r.filter((x) => x.correct).length };
  }).filter((r) => r.n > 0);
  if (!rows.length) return null;
  return (
    <ul className="theme-list">
      {rows.map(({ L, n, ok }) => (
        <li key={L}>
          <div className="theme-row">
            <span>Questions de niveau {L}</span>
            <span className={ok / n >= 0.6 ? 'text-good' : 'text-bad'}>
              {ok}/{n}
            </span>
          </div>
          <div className="meter">
            <div className={`meter-fill ${ok / n >= 0.6 ? 'good' : 'bad'}`} style={{ width: `${(ok / n) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Results({
  kind,
  results,
  onRestart,
  onExit,
}: {
  kind: QuizKind;
  results: { q: B2Item; correct: boolean }[];
  practice?: boolean;
  onRestart: () => void;
  onExit: () => void;
}) {
  const score = results.filter((r) => r.correct).length;
  const pct = Math.round((score / Math.max(1, results.length)) * 100);
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (pct >= 60) sfx.complete();
  }, [pct]);
  return (
    <div className="screen">
      {pct >= 60 && <Confetti />}
      <main className="content center-col summary">
        <Mascot mood={pct >= 60 ? 'happy' : 'sad'} size={120} className="bounce-in" />
        <p className="eyebrow">{TITLE[kind]}</p>
        <h1 className="summary-title">{pct >= 80 ? 'Excellent !' : pct >= 60 ? 'Bien joué !' : 'On continue !'}</h1>
        <p className="muted">
          {score}/{results.length} bonnes réponses · ⚡ +{score * 10} XP
        </p>
        <div className="b2-table">
          <LevelTable results={results} />
        </div>
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" onClick={onRestart}>
          Encore une série
        </button>
        <button className="btn btn-ghost" onClick={onExit}>
          Retour
        </button>
      </footer>
    </div>
  );
}

function MockResults({ kind, res, onExit }: { kind: QuizKind; res: { q: B2Item; correct: boolean; chosen: number | null; item: Item }[]; onExit: () => void }) {
  const stats = emptyLevelStats();
  for (const r of res) {
    const L = levelOf(r.q);
    if (L) stats[L] = { n: stats[L].n + 1, ok: stats[L].ok + (r.correct ? 1 : 0) };
  }
  const level = estimateFromLevels(stats, 1).level;
  const pass = reachesB2(level);
  const score = res.filter((r) => r.correct).length;
  const missed = res.filter((r) => !r.correct);
  return (
    <div className="screen">
      {pass && <Confetti />}
      <TopBar onClose={onExit} center="Résultat" />
      <main className="content">
        <section className={`result-hero ${pass ? 'good' : 'bad'}`}>
          <Mascot mood={pass ? 'happy' : 'sad'} size={96} className="bounce-in" />
          <p className="result-badge">Niveau estimé : {level ?? '–'}</p>
          <p className="big-score">
            {score}
            <span>/{res.length}</span>
          </p>
          <p className="muted">
            {TITLE[kind]} · {pass ? 'B2 atteint ✓' : 'objectif : B2 (400 à 499 points au TCF)'}
          </p>
          <p className="muted small">
            Estimation indicative : niveau le plus haut où vous réussissez au moins 60 % des questions. Ce n’est pas un score
            officiel.
          </p>
        </section>
        <h2 className="section-title">Par niveau de difficulté</h2>
        <LevelTable results={res} />
        {missed.length > 0 && (
          <>
            <h2 className="section-title">À revoir ({missed.length})</h2>
            {missed.map(({ q, chosen, item }) => (
              <article key={q.id} className="review-card">
                <div className="chips">{'level' in q && <span className="chip chip-alt">{q.level}</span>}</div>
                {kind === 'ce' && <Document item={q as ReadingItem} vocab={false} />}
                {kind === 'co' && <Transcript item={q as ListeningItem} />}
                {kind === 'gr' && <Sentence item={q as GrammarItem} />}
                <h3 className="review-q">{questionText(kind, q)}</h3>
                {chosen === null && <p className="small text-bad">Sans réponse</p>}
                <Options item={item} selected={chosen} revealed />
                <p className="small muted">Bonne réponse : {q.options_fr[q.correctIndex]}</p>
                <Explain q={q} />
              </article>
            ))}
          </>
        )}
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" onClick={onExit}>
          Retour au B2
        </button>
      </footer>
    </div>
  );
}

