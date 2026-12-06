import { useState } from 'react';
import { THEMES, THEME_SHORT, TYPE_LABEL, type Question } from '../types';
import { filterQuestions, type DrillFilter } from '../lib/quiz';
import { TopBar, useKeys } from '../components/ui';

interface Props {
  questions: Question[];
  initial: DrillFilter;
  onStart: (f: DrillFilter) => void;
  onExit: () => void;
}

export default function DrillSetup({ questions, initial, onStart, onExit }: Props) {
  const [filter, setFilter] = useState<DrillFilter>(initial);
  const count = filterQuestions(questions, filter).length;

  useKeys((e) => {
    if (e.key === 'Enter' && count > 0) onStart(filter);
  });

  const themeCount = (theme: DrillFilter['theme']) => filterQuestions(questions, { ...filter, theme }).length;
  const typeCount = (type: DrillFilter['type']) => filterQuestions(questions, { ...filter, type }).length;
  const numbersCount = filterQuestions(questions, { ...filter, numbers: true }).length;

  return (
    <div className="screen">
      <TopBar onClose={onExit} center="Entraînement" />
      <main className="content">
        <h2 className="section-title">Thème</h2>
        <div className="choice-list" role="radiogroup" aria-label="Thème">
          {(['all', ...THEMES] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={filter.theme === t}
              className={`choice ${filter.theme === t ? 'is-on' : ''}`}
              onClick={() => setFilter((f) => ({ ...f, theme: t }))}
            >
              <span>{t === 'all' ? 'Tous les thèmes' : THEME_SHORT[t]}</span>
              <span className="muted small">{themeCount(t)}</span>
            </button>
          ))}
        </div>

        <h2 className="section-title">Type de question</h2>
        <div className="segmented" role="radiogroup" aria-label="Type">
          {(['all', 'knowledge', 'situation'] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={filter.type === t}
              className={filter.type === t ? 'is-on' : ''}
              onClick={() => setFilter((f) => ({ ...f, type: t }))}
            >
              {t === 'all' ? 'Tous' : TYPE_LABEL[t]}
              <span className="seg-count">{typeCount(t)}</span>
            </button>
          ))}
        </div>

        <h2 className="section-title">Raccourci</h2>
        <button
          className={`choice numbers-choice ${filter.numbers ? 'is-on' : ''}`}
          role="switch"
          aria-checked={!!filter.numbers}
          onClick={() => setFilter((f) => ({ ...f, numbers: !f.numbers }))}
        >
          <span>
            🔢 Dates et chiffres uniquement
            <span className="choice-sub">Années, nombres, durées : des points faciles à l’examen</span>
          </span>
          <span className="muted small">{numbersCount}</span>
        </button>
      </main>
      <footer className="bottom-bar">
        <button className="btn btn-primary" disabled={count === 0} onClick={() => onStart(filter)}>
          {count === 0 ? 'Aucune question' : `Commencer · ${count} question${count > 1 ? 's' : ''}`}
        </button>
      </footer>
    </div>
  );
}
