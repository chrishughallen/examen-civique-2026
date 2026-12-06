import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { activeStreak, levelFor, studiedToday, todayXp, type Progress } from '../lib/storage';

type Tip = 'streak' | 'xp' | 'level';

/** Streak / XP / level pills. Tapping one shows a short explanation. */
export function StatPills({ progress }: { progress: Progress }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const ref = useRef<HTMLElement>(null);

  const streak = activeStreak(progress);
  const best = progress.streak.best;
  const doneToday = studiedToday(progress);
  const today = todayXp(progress);
  const lvl = levelFor(progress.xp);

  // Close on outside tap or Escape.
  useEffect(() => {
    if (!tip) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setTip(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTip(null);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tip]);

  const [arrowX, setArrowX] = useState(24);
  const toggle = (t: Tip, e: MouseEvent<HTMLButtonElement>) => {
    const b = e.currentTarget;
    setArrowX(b.offsetLeft + b.offsetWidth / 2);
    setTip((cur) => (cur === t ? null : t));
  };
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

  return (
    <header className="home-top" ref={ref}>
      <button
        className={`pill pill-streak ${streak === 0 ? 'is-off' : ''} ${tip === 'streak' ? 'is-open' : ''}`}
        onClick={(e) => toggle('streak', e)}
        aria-expanded={tip === 'streak'}
        aria-controls="stat-tip"
        aria-label={`Série : ${plural(streak, 'jour')}`}
      >
        🔥 {streak}
      </button>
      <button
        className={`pill pill-xp ${tip === 'xp' ? 'is-open' : ''}`}
        onClick={(e) => toggle('xp', e)}
        aria-expanded={tip === 'xp'}
        aria-controls="stat-tip"
        aria-label={`${progress.xp} points d’expérience`}
      >
        ⚡ {progress.xp}
      </button>
      <button
        className={`pill pill-level ${tip === 'level' ? 'is-open' : ''}`}
        onClick={(e) => toggle('level', e)}
        aria-expanded={tip === 'level'}
        aria-controls="stat-tip"
      >
        Niv. {lvl.level}
      </button>

      {tip && (
        <div id="stat-tip" className="stat-tip" role="status" style={{ '--arrow-x': `${arrowX}px` } as CSSProperties}>
          {tip === 'streak' && (
            <>
              <p className="tip-title">🔥 Série de jours</p>
              <p>
                {streak > 0
                  ? `Vous avez étudié ${plural(streak, 'jour')} d’affilée.`
                  : 'Aucune série en cours pour l’instant.'}{' '}
                Répondez à une question, lisez une page ou pratiquez l’entretien chaque jour pour la prolonger. Un jour sans étudier, et elle repart à zéro.
              </p>
              <p className={`tip-status ${doneToday ? 'ok' : 'todo'}`}>
                {doneToday ? '✓ Déjà étudié aujourd’hui' : '⏳ Pas encore étudié aujourd’hui'}
              </p>
              {best > 0 && <p className="tip-foot">Record : {plural(best, 'jour')}</p>}
            </>
          )}
          {tip === 'xp' && (
            <>
              <p className="tip-title">⚡ Points d’expérience (XP)</p>
              <p>Le total de points gagnés depuis le début. Ils font monter votre niveau et remplissent l’objectif du jour.</p>
              <ul className="tip-list">
                <li>+10 par bonne réponse à l’entraînement (+5 en combo de 3 ou plus)</li>
                <li>+5 par page lue dans Lecture</li>
                <li>+5 par question d’entretien pratiquée</li>
                <li>Français B2 : +10 par bonne réponse, +15 par tâche d’expression</li>
                <li>Examen blanc : +2 par bonne réponse, +25 si réussi</li>
              </ul>
              <p className="tip-foot">
                Aujourd’hui : {today}/{progress.dailyGoal} XP
              </p>
            </>
          )}
          {tip === 'level' && (
            <>
              <p className="tip-title">⭐ Niveau {lvl.level}</p>
              <p>Votre niveau monte avec vos XP. Chaque niveau demande un peu plus de points que le précédent.</p>
              <div className="fat-bar thin">
                <div className="fat-bar-fill blue" style={{ width: `${(lvl.into / lvl.span) * 100}%` }} />
              </div>
              <p className="tip-foot">
                Encore {lvl.span - lvl.into} XP pour le niveau {lvl.level + 1}
              </p>
            </>
          )}
        </div>
      )}
    </header>
  );
}
