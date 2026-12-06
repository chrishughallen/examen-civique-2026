import { GLOSSARY_BY_FR, wordReferenceUrl } from '../data/glossary';
import { TopBar } from '../components/ui';

interface Props {
  savedWords: string[];
  onRemove: (key: string) => void;
  onBack: () => void;
}

/** The words saved from the reading pages, newest first. */
export default function Words({ savedWords, onRemove, onBack }: Props) {
  const list = [...savedWords].reverse();

  return (
    <div className="screen">
      <TopBar onClose={onBack} center="Mes mots" />
      <main className="content">
        {list.length === 0 ? (
          <div className="center-col words-empty">
            <p className="words-empty-icon" aria-hidden="true">
              ☆
            </p>
            <p className="summary-title">Aucun mot enregistré</p>
            <p className="muted">
              Dans Lecture, touchez un mot pour voir sa traduction, puis « ☆ Mes mots » pour le garder ici.
            </p>
          </div>
        ) : (
          <>
            <p className="muted small words-count">
              {list.length} mot{list.length > 1 ? 's' : ''} enregistré{list.length > 1 ? 's' : ''}
            </p>
            <ul className="word-list">
              {list.map((key) => {
                const entry = GLOSSARY_BY_FR.get(key);
                return (
                  <li key={key} className="word-card">
                    <div className="word-main">
                      <p className="wp-fr">{entry?.fr ?? key}</p>
                      {entry ? (
                        <p className="wp-en">{entry.en}</p>
                      ) : (
                        <p className="wp-note">Pas dans le glossaire : cherchez-le sur WordReference.</p>
                      )}
                      {entry?.note && <p className="wp-note">{entry.note}</p>}
                    </div>
                    <div className="word-actions">
                      <a className="wp-btn wp-link" href={wordReferenceUrl(entry?.forms[0] ?? key)} target="_blank" rel="noopener noreferrer">
                        WordReference ↗
                      </a>
                      <button type="button" className="wp-btn" onClick={() => onRemove(key)}>
                        Retirer
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
