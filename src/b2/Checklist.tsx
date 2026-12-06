/** Self-assessment checklist: each ticked line is worth 4 points out of 20. */
export function Checklist({
  items,
  checked,
  locked = [],
  onToggle,
}: {
  items: string[];
  checked: boolean[];
  /** indexes set automatically (not clickable) */
  locked?: number[];
  onToggle: (i: number) => void;
}) {
  return (
    <ul className="checklist">
      {items.map((label, i) => {
        const isLocked = locked.includes(i);
        return (
          <li key={label}>
            <button
              type="button"
              role="checkbox"
              aria-checked={checked[i]}
              className={`check-row ${checked[i] ? 'is-on' : ''} ${isLocked ? 'is-locked' : ''}`}
              onClick={() => !isLocked && onToggle(i)}
            >
              <span className="check-box" aria-hidden="true">
                {checked[i] ? '✓' : ''}
              </span>
              <span>
                {label}
                {isLocked && <span className="check-auto"> (vérifié automatiquement)</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
