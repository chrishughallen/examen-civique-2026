import { THEMES, THEME_SHORT } from '../types';
import { formatClock, isCorrect, PASS_RATIO, type ExamResult } from '../lib/quiz';
import { Explanation, QuestionChips, TopBar } from '../components/ui';
import { Options } from '../components/Options';
import { Mascot } from '../components/Mascot';
import { Confetti } from '../components/Confetti';
import { RelireLink } from '../components/RelireLink';

interface Props {
  result: ExamResult;
  xp: number;
  onOpenReading: (id: string) => void;
  onReviewMistakes: () => void;
  onRetake: () => void;
  onExit: () => void;
}

export default function ExamResults({ result, xp, onOpenReading, onReviewMistakes, onRetake, onExit }: Props) {
  const { items, answers, correct, total, passMark, passed, elapsedMs, timedOut } = result;

  const byTheme = THEMES.map((theme) => {
    const idxs = items.map((it, i) => (it.q.theme === theme ? i : -1)).filter((i) => i >= 0);
    const ok = idxs.filter((i) => isCorrect(items[i], answers[i])).length;
    return { theme, total: idxs.length, ok };
  }).filter((t) => t.total > 0);

  const missed = items
    .map((it, i) => ({ it, chosen: answers[i] }))
    .filter(({ it, chosen }) => !isCorrect(it, chosen));

  return (
    <div className="screen">
      <TopBar onClose={onExit} center="Résultat" />
      <main className="content">
        {passed && <Confetti />}
        <section className={`result-hero ${passed ? 'good' : 'bad'}`}>
          <Mascot mood={passed ? 'happy' : 'sad'} size={104} className="bounce-in" />
          <p className="result-badge">{passed ? 'Admis !' : 'Non admis… cette fois'}</p>
          <p className="big-score">
            {correct}
            <span>/{total}</span>
          </p>
          <p className="muted">
            Seuil : {passMark}/{total} ({Math.round(PASS_RATIO * 100)} %) · Durée : {formatClock(elapsedMs)}
            {timedOut && ' · temps écoulé'}
          </p>
          <span className="xp-chip">⚡ +{xp} XP</span>
        </section>

        <h2 className="section-title">Par thème</h2>
        <ul className="theme-list">
          {byTheme.map((t) => {
            const pct = t.ok / t.total;
            return (
              <li key={t.theme}>
                <div className="theme-row">
                  <span>{THEME_SHORT[t.theme]}</span>
                  <span className={pct >= PASS_RATIO ? 'text-good' : 'text-bad'}>
                    {t.ok}/{t.total}
                  </span>
                </div>
                <div className="meter">
                  <div className={`meter-fill ${pct >= PASS_RATIO ? 'good' : 'bad'}`} style={{ width: `${pct * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>

        {missed.length > 0 && (
          <>
            <h2 className="section-title">À revoir ({missed.length})</h2>
            {missed.map(({ it, chosen }) => (
              <article key={it.q.id} className="review-card">
                <QuestionChips q={it.q} />
                <h3 className="review-q">{it.q.question_fr}</h3>
                {chosen === null && <p className="small text-bad">Sans réponse</p>}
                <Options item={it} selected={chosen} revealed />
                <Explanation q={it.q} />
                {it.q.readingId && <RelireLink id={it.q.readingId} onOpen={onOpenReading} />}
              </article>
            ))}
          </>
        )}
      </main>
      <footer className="bottom-bar">
        {missed.length > 0 ? (
          <button className="btn btn-primary" onClick={onReviewMistakes}>
            Réviser mes erreurs
          </button>
        ) : (
          <button className="btn btn-primary" onClick={onRetake}>
            Nouvel examen blanc
          </button>
        )}
        <button className="btn btn-ghost" onClick={onExit}>
          Accueil
        </button>
      </footer>
    </div>
  );
}
