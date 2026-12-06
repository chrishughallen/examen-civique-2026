import { useRef, useState } from 'react';
import {
  DAILY_GOALS,
  applyBackup,
  dayKey,
  exportBackup,
  glossaryUnderlinePref,
  readBackup,
  showEnglishPref,
  soundPref,
  usePref,
  type Progress,
} from '../lib/storage';
import { TopBar } from '../components/ui';

interface Props {
  progress: Progress;
  onExamDate: (date: string | null) => void;
  onGoal: (goal: number) => void;
  onReset: () => void;
  onBack: () => void;
}

function Toggle({ label, sub, on, onToggle }: { label: string; sub?: string; on: boolean; onToggle: () => void }) {
  return (
    <button className="setting-row" role="switch" aria-checked={on} onClick={onToggle}>
      <span className="setting-text">
        <span className="setting-label">{label}</span>
        {sub && <span className="setting-sub">{sub}</span>}
      </span>
      <span className={`switch ${on ? 'is-on' : ''}`} aria-hidden="true">
        <span />
      </span>
    </button>
  );
}

export default function Settings({ progress, onExamDate, onGoal, onReset, onBack }: Props) {
  const [sound, toggleSound] = usePref(soundPref);
  const [english, toggleEnglish] = usePref(showEnglishPref);
  const [underline, toggleUnderline] = usePref(glossaryUnderlinePref);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    const json = exportBackup(progress);
    const name = `examen-civique-sauvegarde-${dayKey(new Date())}.json`;
    const file = new File([json], name, { type: 'application/json' });
    // On phones, the share sheet lets you save straight to Google Drive, email, etc.
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sauvegarde Examen civique' });
        setMsg({ ok: true, text: 'Sauvegarde partagée. Gardez ce fichier en lieu sûr.' });
        return;
      }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return; // user closed the share sheet
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg({ ok: true, text: `Fichier « ${name} » téléchargé.` });
  };

  const doImport = async (file: File) => {
    const result = readBackup(await file.text());
    if ('error' in result) return setMsg({ ok: false, text: result.error });
    const p = result.progress;
    const sum = (x: Progress) =>
      `${x.totalAnswered} réponse${x.totalAnswered > 1 ? 's' : ''}, ${x.xp} XP, ${x.readIds.length} page${x.readIds.length > 1 ? 's' : ''} lue${x.readIds.length > 1 ? 's' : ''}`;
    const ok = window.confirm(
      `Remplacer votre progression actuelle par cette sauvegarde ?\n\nSauvegarde : ${sum(p)}.\nActuelle : ${sum(progress)}.`,
    );
    if (!ok) return;
    applyBackup(p, result.prefs);
    window.location.reload();
  };

  return (
    <div className="screen">
      <TopBar onClose={onBack} center="Réglages" />
      <main className="content settings">
        <h2 className="section-title">📅 Mon examen</h2>
        <div className="setting-card">
          <label className="setting-label" htmlFor="exam-date">
            Date de l’examen civique
          </label>
          <span className="setting-sub">Affiche un compte à rebours et votre niveau de préparation sur l’accueil.</span>
          <div className="date-row">
            <input
              id="exam-date"
              type="date"
              className="date-input"
              value={progress.examDate ?? ''}
              min={dayKey(new Date())}
              onChange={(e) => onExamDate(e.target.value || null)}
            />
            {progress.examDate && (
              <button className="link-btn danger" onClick={() => onExamDate(null)}>
                Effacer
              </button>
            )}
          </div>
        </div>

        <h2 className="section-title">🎯 Objectif du jour</h2>
        <div className="segmented goal-seg" role="radiogroup" aria-label="Objectif du jour">
          {DAILY_GOALS.map((g) => (
            <button key={g} role="radio" aria-checked={progress.dailyGoal === g} className={progress.dailyGoal === g ? 'is-on' : ''} onClick={() => onGoal(g)}>
              {g}
              <span className="seg-count">XP</span>
            </button>
          ))}
        </div>

        <h2 className="section-title">⚙️ Préférences</h2>
        <div className="setting-group">
          <Toggle label="Sons" sub="Petits sons et vibrations après chaque réponse" on={sound} onToggle={toggleSound} />
          <Toggle label="Explications en anglais" sub="Affichées par défaut après chaque réponse" on={english} onToggle={toggleEnglish} />
          <Toggle label="Souligner le vocabulaire" sub="Dans Lecture, les mots du glossaire sont soulignés" on={underline} onToggle={toggleUnderline} />
        </div>

        <h2 className="section-title">💾 Sauvegarde</h2>
        <div className="setting-card">
          <span className="setting-sub">
            Votre progression n’est enregistrée que sur cet appareil. Exportez-la de temps en temps (par exemple vers Google Drive)
            pour ne rien perdre si vous changez de téléphone ou effacez les données du navigateur.
          </span>
          <div className="backup-row">
            <button className="btn btn-primary" onClick={doExport}>
              Exporter
            </button>
            <button className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
              Importer
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void doImport(f);
              }}
            />
          </div>
          {msg && <p className={`backup-msg ${msg.ok ? 'text-good' : 'text-bad'}`}>{msg.text}</p>}
        </div>

        <h2 className="section-title">⚠️ Zone sensible</h2>
        <button className="btn btn-bad reset-btn" onClick={onReset}>
          Réinitialiser toute la progression
        </button>
        <p className="muted small reset-note">Pensez à exporter une sauvegarde avant. Cette action est irréversible.</p>
      </main>
    </div>
  );
}
