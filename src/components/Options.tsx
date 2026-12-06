import type { ChoiceSession } from '../lib/quiz';
import { correctDisplayIndex } from '../lib/quiz';

interface Props {
  item: ChoiceSession;
  selected: number | null;
  /** when true, colour the correct/incorrect answers and lock the choices */
  revealed: boolean;
  onSelect?: (displayIndex: number) => void;
}

export function Options({ item, selected, revealed, onSelect }: Props) {
  const correct = correctDisplayIndex(item);
  return (
    <ol className="options" role="list">
      {item.order.map((orig, i) => {
        let state = '';
        if (revealed) {
          if (i === correct) state = 'is-correct';
          else if (i === selected) state = 'is-wrong';
          else state = 'is-dim';
        } else if (i === selected) state = 'is-selected';
        return (
          <li key={orig}>
            <button
              type="button"
              className={`option ${state}`}
              onClick={() => onSelect?.(i)}
              disabled={revealed || !onSelect}
              aria-pressed={i === selected}
            >
              <span className="option-key" aria-hidden="true">
                {revealed && i === correct ? '✓' : revealed && i === selected ? '✕' : i + 1}
              </span>
              <span className="option-text">{item.q.options_fr[orig]}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
