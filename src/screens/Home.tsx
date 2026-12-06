import { THEMES, THEME_SHORT } from '../types';
import { EXAM_SIZE, PASS_RATIO, REVIEW_SIZE } from '../lib/quiz';
import { activeStreak, daysUntil, levelFor, readiness, reviewDoneToday, todayXp, type Progress } from '../lib/storage';
import { Mascot, type Mood } from '../components/Mascot';
import { StatPills } from '../components/StatPills';

interface Props {
  progress: Progress;
  bankSize: number;
  mistakesAvailable: number;
  onExam: () => void;
  onDrill: () => void;
  onMistakes: () => void;
  onCycleGoal: () => void;
  readingTotal: number;
  onReading: () => void;
  onReview: () => void;
  interviewTotal: number;
  onInterview: () => void;
  onSettings: () => void;
  onB2: () => void;
}

function ExamCountdown({ progress, onSettings }: { progress: Progress; onSettings: () => void }) {
  if (!progress.examDate) {
    return (
      <button className="add-date" onClick={onSettings}>
        📅 Ajouter la date de mon examen
      </button>
    );
  }
  const days = daysUntil(progress.examDate);
  const r = readiness(progress);
  const pct = Math.round(r.value * 100);
  const [y, m, d] = progress.examDate.split('-').map(Number);
  const when = new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const title =
    days < 0 ? 'Examen passé : mettez la date à jour' : days === 0 ? 'C’est aujourd’hui ! Bonne chance 🍀' : `Examen dans ${days} jour${days > 1 ? 's' : ''}`;

  return (
    <button className="countdown" onClick={onSettings} aria-label="Modifier la date de l’examen">
      <div className="goal-row">
        <span className="goal-title">📅 {title}</span>
        {days > 0 && <span className="goal-num">{when}</span>}
      </div>
      {r.basis === 'none' ? (
        <p className="countdown-sub">Faites un examen blanc pour mesurer votre préparation.</p>
      ) : (
        <>
          <div className="ready-bar" aria-label={`Préparation ${pct} %`}>
            <div className={`ready-fill ${r.value >= PASS_RATIO ? 'ok' : ''}`} style={{ width: `${pct}%` }} />
            <span className="ready-mark" style={{ left: `${PASS_RATIO * 100}%` }} />
          </div>
          <p className="countdown-sub">
            <strong>Préparation : {pct} %</strong>{' '}
            {r.basis === 'exams'
              ? `· ${r.count > 1 ? `moyenne de vos ${r.count} derniers examens blancs` : 'votre dernier examen blanc'} (objectif 80 %)`
              : '· réussite à l’entraînement ; faites un examen blanc pour une mesure plus fiable'}
          </p>
        </>
      )}
    </button>
  );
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
  onCycleGoal,
  readingTotal,
  onReading,
  onReview,
  interviewTotal,
  onInterview,
  onSettings,
  onB2,
}: Props) {
  const readCount = progress.readIds.length;
  const reviewDone = reviewDoneToday(progress);
  const practised = progress.practisedIds.length;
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
        <StatPills progress={progress} />

        <section className="hero">
          <Mascot mood={hello.mood} size={92} className="bob" />
          <p className="bubble">{hello.text}</p>
        </section>

        <ExamCountdown progress={progress} onSettings={onSettings} />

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
          <button className={`mode-card mode-gold ${reviewDone ? 'is-done' : ''}`} onClick={onReview} disabled={bankSize === 0}>
            <span className="mode-icon" aria-hidden="true">
              {reviewDone ? '✅' : '⚡'}
            </span>
            <span className="mode-text">
              <span className="mode-title">Révision du jour</span>
              <span className="mode-sub">
                {reviewDone ? 'Faite aujourd’hui · en refaire une ?' : `${REVIEW_SIZE} questions choisies selon vos points faibles`}
              </span>
            </span>
          </button>
          <button className="mode-card mode-blue" onClick={onExam} disabled={bankSize === 0}>
            <span className="mode-icon" aria-hidden="true">
              📝
            </span>
            <span className="mode-text">
              <span className="mode-title">Examen blanc</span>
              <span className="mode-sub">
                {examSize} questions · 45 min · {Math.ceil(examSize * PASS_RATIO)} pour réussir · format officiel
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
          <button className="mode-card mode-teal" onClick={onInterview} disabled={interviewTotal === 0}>
            <span className="mode-icon" aria-hidden="true">
              🗣️
            </span>
            <span className="mode-text">
              <span className="mode-title">Entretien</span>
              <span className="mode-sub">
                Questions orales · {Math.min(practised, interviewTotal)}/{interviewTotal} pratiquées
              </span>
            </span>
          </button>
          <button className="mode-card mode-red" onClick={onB2}>
            <span className="mode-icon" aria-hidden="true">
              🇫🇷
            </span>
            <span className="mode-text">
              <span className="mode-title">Français B2</span>
              <span className="mode-sub">TCF IRN · oral, écrit, grammaire, examens blancs</span>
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
                {mistakesAvailable > 0 ? '2 bonnes réponses de suite pour effacer une erreur' : 'Aucune erreur à revoir 🎉'}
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
          <button className="btn btn-ghost settings-btn" onClick={onSettings}>
            ⚙️ Réglages et sauvegarde
          </button>
          <p className="muted small">{bankSize} questions dans la banque</p>
        </footer>
      </main>
    </div>
  );
}
