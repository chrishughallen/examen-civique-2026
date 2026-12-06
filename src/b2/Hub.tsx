import { useState } from 'react';
import { TopBar } from '../components/ui';
import { shuffle } from '../lib/quiz';
import { useFrenchVoices } from '../lib/speech';
import type { Progress } from '../lib/storage';
import { GRAMMAR, GRAMMAR_TOPICS, LISTENING, READING_B2, SPEAKING, WRITING } from './data';
import {
  EE_TASK_LABEL,
  EO_TASK_LABEL,
  LEVELS,
  SKILL_ICON,
  SKILL_LABEL,
  TCF,
  estimateFromLevels,
  levelFromNote,
  reachesB2,
  type B2Item,
  type Level,
  type QuizKind,
  type Skill,
  type SpeakingTask,
  type WritingPrompt,
} from './types';

export type B2Start =
  | { kind: 'quiz'; quiz: QuizKind; mode: 'practice' | 'mock'; items: B2Item[]; again?: () => B2Item[] }
  | { kind: 'writing'; prompts: WritingPrompt[]; mock: boolean }
  | { kind: 'speaking'; tasks: SpeakingTask[]; mock: boolean };

const SET_SIZE = 10;

/** Unseen items first, then least recently / least often answered. */
function pickFresh<T extends { id: string }>(pool: T[], progress: Progress, n: number): T[] {
  const score = (x: T) => {
    const s = progress.qStats[x.id];
    return s ? s.n * 10 + (s.run > 0 ? 5 : 0) + Math.random() * 5 : Math.random();
  };
  return [...pool].sort((a, b) => score(a) - score(b)).slice(0, n);
}

/** 25 items rising in difficulty, like the real test. */
const MOCK_MIX: Record<Level, number> = { A2: 4, B1: 7, B2: 8, C1: 6 };
function mockSet<T extends { id: string; level: Level }>(pool: T[], total = 25): T[] {
  const out: T[] = [];
  for (const L of LEVELS) out.push(...shuffle(pool.filter((x) => x.level === L)).slice(0, MOCK_MIX[L]));
  const extra = shuffle(pool.filter((x) => !out.includes(x))).slice(0, Math.max(0, total - out.length));
  return [...out, ...extra].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)).slice(0, total);
}

const avg = (xs: number[]) => (xs.length ? xs.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, xs.length) : null);

function SkillRow({ skill, level, detail }: { skill: Skill; level: string | null; detail: string }) {
  const ok = reachesB2(level);
  return (
    <li className="skill-row">
      <span className="skill-icon" aria-hidden="true">
        {SKILL_ICON[skill]}
      </span>
      <span className="skill-text">
        <span className="skill-name">{SKILL_LABEL[skill]}</span>
        <span className="skill-detail">{detail}</span>
      </span>
      <span className={`level-badge ${level === null ? 'is-none' : ok ? 'is-ok' : 'is-low'}`}>{level ?? '?'}</span>
    </li>
  );
}

export default function B2Hub({ progress, onStart, onExit }: { progress: Progress; onStart: (s: B2Start) => void; onExit: () => void }) {
  const b2 = progress.b2;
  const voices = useFrenchVoices();
  const [ceLevel, setCeLevel] = useState<Level | 'all'>('all');
  const [coLevel, setCoLevel] = useState<Level | 'all'>('all');
  const [topic, setTopic] = useState<string>('all');
  const [eeTask, setEeTask] = useState<1 | 2 | 3>(1);
  const [eoTask, setEoTask] = useState<1 | 2 | 3>(1);

  const co = estimateFromLevels(b2.co);
  const ce = estimateFromLevels(b2.ce);
  const ee = avg(b2.ee);
  const eo = avg(b2.eo);
  const lastMock = (s: Skill) => [...b2.mocks].reverse().find((m) => m.section === s);
  const levelDetail = (s: 'co' | 'ce', est: { level: string | null; enough: boolean }) => {
    const m = lastMock(s);
    const n = LEVELS.reduce((a, L) => a + b2[s][L].n, 0);
    if (m) return `Dernier examen blanc : ${m.score}/${m.total} · ${m.level ?? '–'}`;
    return n === 0 ? 'Pas encore évalué' : est.enough ? `${n} réponses` : `${n} réponses · continuez pour une estimation`;
  };

  const startQuiz = (quiz: QuizKind, level: Level | 'all') => {
    const pool = quiz === 'gr' ? GRAMMAR.filter((g) => topic === 'all' || g.topic === topic) : (quiz === 'ce' ? READING_B2 : LISTENING).filter((x) => level === 'all' || x.level === level);
    const make = () => pickFresh<B2Item>(pool, progress, SET_SIZE);
    onStart({ kind: 'quiz', quiz, mode: 'practice', items: make(), again: make });
  };

  const levelChips = (value: Level | 'all', set: (l: Level | 'all') => void, pool: { level: Level }[]) => (
    <div className="mini-chips">
      {(['all', ...LEVELS] as const).map((L) => (
        <button key={L} className={`mini-chip ${value === L ? 'is-on' : ''}`} onClick={() => set(L)}>
          {L === 'all' ? 'Tous' : L}
          <span>{L === 'all' ? pool.length : pool.filter((x) => x.level === L).length}</span>
        </button>
      ))}
    </div>
  );

  const taskChips = (value: 1 | 2 | 3, set: (t: 1 | 2 | 3) => void, labels: Record<1 | 2 | 3, string>, pool: { task: number }[]) => (
    <div className="mini-chips">
      {([1, 2, 3] as const).map((t) => (
        <button key={t} className={`mini-chip ${value === t ? 'is-on' : ''}`} onClick={() => set(t)}>
          {t}. {labels[t]}
          <span>{pool.filter((x) => x.task === t).length}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="screen">
      <TopBar onClose={onExit} center="Français B2" />
      <main className="content">
        <section className="read-hero">
          <div className="goal-row">
            <span className="goal-title">🇫🇷 TCF IRN · objectif B2</span>
          </div>
          <ul className="skills">
            <SkillRow skill="co" level={co.enough ? co.level : null} detail={levelDetail('co', co)} />
            <SkillRow skill="ce" level={ce.enough ? ce.level : null} detail={levelDetail('ce', ce)} />
            <SkillRow skill="ee" level={ee === null ? null : levelFromNote(ee)} detail={ee === null ? 'Pas encore évalué' : `Moyenne auto-évaluée : ${ee.toFixed(1)}/20`} />
            <SkillRow skill="eo" level={eo === null ? null : levelFromNote(eo)} detail={eo === null ? 'Pas encore évalué' : `Moyenne auto-évaluée : ${eo.toFixed(1)}/20`} />
          </ul>
          <p className="muted small read-hero-sub">
            Pour la naturalisation, il faut B2 dans chaque compétence : 400 à 499 points en compréhension, 10/20 en expression.
            Les niveaux affichés ici sont des estimations.
          </p>
        </section>

        {voices !== null && voices.length === 0 && (
          <p className="voice-warn">
            🔇 Aucune voix française sur cet appareil : la compréhension orale ne pourra pas être lue. Sur Android : Paramètres →
            Synthèse vocale → installez le français.
          </p>
        )}

        <h2 className="section-title">⏱ Examen blanc TCF IRN</h2>
        <div className="mock-grid">
          <button className="mock-card" onClick={() => onStart({ kind: 'quiz', quiz: 'co', mode: 'mock', items: mockSet(LISTENING) })} disabled={LISTENING.length < 10}>
            <span className="mock-icon">{SKILL_ICON.co}</span>
            <span className="mock-name">Compréhension orale</span>
            <span className="mock-meta">
              {TCF.co.questions} questions · {TCF.co.minutes} min
            </span>
          </button>
          <button className="mock-card" onClick={() => onStart({ kind: 'quiz', quiz: 'ce', mode: 'mock', items: mockSet(READING_B2) })} disabled={READING_B2.length < 10}>
            <span className="mock-icon">{SKILL_ICON.ce}</span>
            <span className="mock-name">Compréhension écrite</span>
            <span className="mock-meta">
              {TCF.ce.questions} questions · {TCF.ce.minutes} min
            </span>
          </button>
          <button
            className="mock-card"
            onClick={() => onStart({ kind: 'writing', mock: true, prompts: ([1, 2, 3] as const).map((t) => shuffle(WRITING.filter((w) => w.task === t))[0]).filter(Boolean) })}
            disabled={WRITING.length < 3}
          >
            <span className="mock-icon">{SKILL_ICON.ee}</span>
            <span className="mock-name">Expression écrite</span>
            <span className="mock-meta">3 tâches · {TCF.ee.minutes} min</span>
          </button>
          <button
            className="mock-card"
            onClick={() => onStart({ kind: 'speaking', mock: true, tasks: ([1, 2, 3] as const).map((t) => shuffle(SPEAKING.filter((s) => s.task === t))[0]).filter(Boolean) })}
            disabled={SPEAKING.length < 3}
          >
            <span className="mock-icon">{SKILL_ICON.eo}</span>
            <span className="mock-name">Expression orale</span>
            <span className="mock-meta">3 tâches · {TCF.eo.minutes} min</span>
          </button>
        </div>

        <h2 className="section-title">🎯 S’entraîner</h2>
        <div className="b2-cards">
          <section className="b2-card">
            <h3>
              {SKILL_ICON.co} Compréhension orale
            </h3>
            <p className="muted small">Dialogues et annonces lus par la voix française du téléphone. Réécoute, vitesse lente et transcription.</p>
            {levelChips(coLevel, setCoLevel, LISTENING)}
            <button className="btn btn-primary" onClick={() => startQuiz('co', coLevel)} disabled={!LISTENING.length}>
              Commencer · {SET_SIZE} questions
            </button>
          </section>

          <section className="b2-card">
            <h3>
              {SKILL_ICON.ce} Compréhension écrite
            </h3>
            <p className="muted small">Affiches, courriels, articles… Touchez un mot pour le traduire.</p>
            {levelChips(ceLevel, setCeLevel, READING_B2)}
            <button className="btn btn-primary" onClick={() => startQuiz('ce', ceLevel)} disabled={!READING_B2.length}>
              Commencer · {SET_SIZE} questions
            </button>
          </section>

          <section className="b2-card">
            <h3>
              {SKILL_ICON.ee} Expression écrite
            </h3>
            <p className="muted small">Une tâche du TCF, compteur de mots, puis un modèle et votre auto-évaluation.</p>
            {taskChips(eeTask, setEeTask, EE_TASK_LABEL, WRITING)}
            <button
              className="btn btn-primary"
              onClick={() => onStart({ kind: 'writing', mock: false, prompts: pickFresh(WRITING.filter((w) => w.task === eeTask), progress, 1) })}
              disabled={!WRITING.some((w) => w.task === eeTask)}
            >
              Écrire
            </button>
          </section>

          <section className="b2-card">
            <h3>
              {SKILL_ICON.eo} Expression orale
            </h3>
            <p className="muted small">Sans préparation, chronomètre officiel, enregistrement, puis modèle et auto-évaluation.</p>
            {taskChips(eoTask, setEoTask, EO_TASK_LABEL, SPEAKING)}
            <button
              className="btn btn-primary"
              onClick={() => onStart({ kind: 'speaking', mock: false, tasks: pickFresh(SPEAKING.filter((s) => s.task === eoTask), progress, 1) })}
              disabled={!SPEAKING.some((s) => s.task === eoTask)}
            >
              Parler
            </button>
          </section>

          <section className="b2-card">
            <h3>
              {SKILL_ICON.gr} Grammaire B2
            </h3>
            <p className="muted small">
              Subjonctif, relatifs, concordance des temps, connecteurs…
              {b2.gr.n > 0 && ` Réussite : ${Math.round((b2.gr.ok / b2.gr.n) * 100)} %.`}
            </p>
            <div className="mini-chips">
              {['all', ...GRAMMAR_TOPICS].map((t) => (
                <button key={t} className={`mini-chip ${topic === t ? 'is-on' : ''}`} onClick={() => setTopic(t)}>
                  {t === 'all' ? 'Tout' : t}
                </button>
              ))}
            </div>
            <button className="btn btn-primary" onClick={() => startQuiz('gr', 'all')} disabled={!GRAMMAR.length}>
              Commencer · {SET_SIZE} questions
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
