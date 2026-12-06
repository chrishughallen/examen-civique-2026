import { READING_BY_ID } from '../data/reading';

/** "📖 Relire : <page>" button that opens the linked Lecture page. */
export function RelireLink({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const card = READING_BY_ID.get(id);
  if (!card) return null;
  return (
    <button type="button" className="relire" onClick={() => onOpen(id)}>
      <span aria-hidden="true">📖</span>
      <span>
        <span className="relire-label">Relire la page</span>
        <span className="relire-title">
          {card.title} · p. {card.page}
        </span>
      </span>
    </button>
  );
}
