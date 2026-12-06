import { THEMES, THEME_SHORT } from '../types';
import { EXAM_SIZE, PASS_RATIO } from '../lib/quiz';
import { activeStreak, levelFor, soundPref, todayXp, usePref, type Progress } from '../lib/storage';
import { Mascot, type Mood } from '../components/Mascot';

interface Props {
  progress: Progress;
  bankSize: number;
  mistakesAvailable: number;
  onExam: () => void;
  onDrill: () => void;
  onMistakes: () => void;
  onReset: () => void;
  onCycleGoal: () => void;
  readingTotal: number;
  onReading: () => void;
}

function greeting(p: Progress, streak: number, today: number, mistakes: number): { text: string; mood: Mood } {
  if (p.totalAnswered === 0) return { text: 'Salut, moi c’est Coco ! On prépare ton examen civique ensemble ?', mood: 'happy' };
  if (today >= p.dailyGoal) return { text: 'Objectif du jour atteint ! Tu es en feu 🔥', mood: 'happy' };
  if (streak > 0 && today === 0)
    return { text: `Ta série de ${streak} jour${streak > 1 ? 's' : ''} t’attend. Une petite session ?`, mood: 'neutral' };
  if (mistakes >= 5) return { text: `${mistakes} erreurs à revoir… On s’y met ensemble ?`, mood: 'neutral' };
  return { text: `Plus que ${p.dailyGoal - today} XP pour ton objectif du jour. Allez !`, mood: 'happy' };
}

export default function Home({
  progress,
  bankSize,
  mistakesAvailable,
  onExam,
  onDrill,
  onMistakes,
  onReset,
  onCycleGoal,
  readingTotal,
  onReading,
}: Props) {
  const readCount = progress.readIds.length;
  const [soundOn, toggleSound] = usePref(soundPref);
  const accuracy = progress.totalAnswered ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100) : null;
  const streak = activeStreak(progress);
  const today = todayXp(progress);
  const goalPct = Math.min(1, today / progress.dailyGoal);
  const lvl = levelFor(progress.xp);
  const examSize = Math.min(EXAM_SIZE, bankSize);
  const lastExams = progress.exams.slice(-5).reverse();
  const hello = greeting(progress, streak, today, mistakesAvailable);

  return (
    <div className="screen">
      <main className="content home">
        <header className="home-top">
          <span className={`pill pill-streak ${streak === 0 ? 'is-off' : ''}`} title="Série de jours">
            🔥 {streak}
          </span>
          <span className="pill pill-xp" title="XP total">
            ⚡ {progress.xp}
          </span>
          <span className="pill pill-level" title={`${lvl.into}/${lvl.span} XP vers le niveau ${lvl.level + 1}`}>
            Niv. {lvl.level}
          </span>
        </header>

        <section className="hero">
          <Mascot mood={hello.mood} size={92} className="bob" />
          <p className="bubble">{hello.text}</p>
        </section>

        <button className="goal-card" onClick={onCycleGoal} aria-label="Changer l’objectif du jour">
          <div className="goal-row">
            <span className="goal-title">{goalPct >= 1 ? '🏆 Objectif atteint' : '🎯 Objectif du jour'}</span>
            <span className="goal-num">
              {today}/{progress.dailyGoal} XP
            </span>
          </div>
          <div className="fat-bar">
            <div className="fat-bar-fill gold" style={{ width: `${goalPct * 100}%` }} />
          </div>
          <span className="goal-hint">Touchez pour changer l’objectif</span>
        </button>

        <nav className="modes" aria-label="Modes">
          <button className="mode-card mode-blue" onClick={onExam} disabled={bankSize === 0}>
            <span className="mode-icon" aria-hidden="true">
              📝
            </span>
            <span className="mode-text">
              <span className="mode-title">Examen blanc</span>
              <span className="mode-sub">
                {examSize} questions · 45 min · {Math.ceil(examSize * PASS_RATIO)} pour réussir
              </span>
            </span>
          </button>
          <button className="mode-card mode-green" onClick={onDrill} disabled={bankSize === 0}>
            <span className="mode-icon" aria-hidden="true">
              🎯
            </span>
            <span className="mode-text">
              <span className="mode-title">Entraînement</span>
              <span className="mode-sub">Par thème · +10 XP par bonne réponse</span>
            </span>
          </button>
          <button className="mode-card mode-purple" onClick={onReading} disabled={readingTotal === 0}>
            <span className="mode-icon" aria-hidden="true">
              📖
            </span>
            <span className="mode-text">
              <span className="mode-title">Lecture</span>
              <span className="mode-sub">
                Livret du citoyen · {Math.min(readCount, readingTotal)}/{readingTotal} pages lues
              </span>
            </span>
          </button>
          <button className="mode-card mode-orange" onClick={onMistakes} disabled={mistakesAvailable === 0}>
            <span className="mode-icon" aria-hidden="true">
              🔁
            </span>
            <span className="mode-text">
              <span className="mode-title">
                Mes erreurs {mistakesAvailable > 0 && <span className="badge">{mistakesAvailable}</span>}
              </span>
              <span className="mode-sub">
                {mistakesAvailable > 0 ? 'Transforme tes erreurs en points forts' : 'Aucune erreur à revoir 🎉'}
              </span>
            </span>
          </button>
        </nav>

        <section className="stats" aria-label="Statistiques">
          <div className="stat">
            <span className="stat-value">{accuracy === null ? '–' : `${accuracy} %`}</span>
            <span className="stat-label">Réussite</span>
          </div>
          <div className="stat">
            <span className="stat-value">{progress.totalAnswered}</span>
            <span className="stat-label">Réponses</span>
          </div>
          <div className="stat">
            <span className="stat-value">{progress.streak.best} j</span>
            <span className="stat-label">Record série</span>
          </div>
        </section>

        <div className="level-card">
          <div className="goal-row">
            <span className="goal-title">Niveau {lvl.level}</span>
            <span className="goal-num">
              {lvl.into}/{lvl.span} XP
            </span>
          </div>
          <div className="fat-bar thin">
            <div className="fat-bar-fill blue" style={{ width: `${(lvl.into / lvl.span) * 100}%` }} />
          </div>
        </div>

        <h2 className="section-title">Réussite par thème</h2>
        <ul className="theme-list">
          {THEMES.map((t) => {
            const s = progress.byTheme[t];
            const pct = s && s.answered ? s.correct / s.answered : null;
            return (
              <li key={t}>
                <div className="theme-row">
                  <span>{THEME_SHORT[t]}</span>
                  <span className="muted small">
                    {pct === null ? 'pas encore' : `${Math.round(pct * 100)} % · ${s!.answered}`}
                  </span>
                </div>
                <div className="meter">
                  <div
                    className={`meter-fill ${pct === null ? '' : pct >= PASS_RATIO ? 'good' : 'bad'}`}
                    style={{ width: `${(pct ?? 0) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        {lastExams.length > 0 && (
          <>
            <h2 className="section-title">Derniers examens blancs</h2>
            <ul className="exam-history">
              {lastExams.map((e) => (
                <li key={e.date}>
                  <span className="muted small">
                    {new Date(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                  </span>
                  <span>
                    {e.correct}/{e.total}
                  </span>
                  <span className={e.passed ? 'text-good' : 'text-bad'}>{e.passed ? 'Admis ✓' : 'Non admis'}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <footer className="home-footer">
          <button className="link-btn" onClick={toggleSound} aria-pressed={soundOn}>
            {soundOn ? '🔊 Sons activés' : '🔇 Sons désactivés'}
          </button>
          <p className="muted small">{bankSize} questions dans la banque</p>
          <button className="link-btn danger" onClick={onReset}>
            Réinitialiser la progression
          </button>
        </footer>
      </main>
    </div>
  );
}
