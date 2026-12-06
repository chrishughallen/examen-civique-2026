import { useEffect, useRef, useState } from 'react';
import { formatClock } from '../lib/quiz';

const MAX_MS = 3 * 60 * 1000;

const supported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined';

/**
 * Record yourself answering, then play it back. Audio stays in memory on the
 * device and is discarded when you move on; nothing is uploaded or saved.
 */
export function Recorder() {
  const [state, setState] = useState<'idle' | 'recording' | 'done' | 'error'>('idle');
  const [url, setUrl] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);

  const cleanupStream = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
  };

  // Release the microphone and the audio when leaving.
  useEffect(
    () => () => {
      if (rec.current?.state === 'recording') rec.current.stop();
      cleanupStream();
    },
    [],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const start = async () => {
    setError('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const r = new MediaRecorder(s);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        cleanupStream();
        setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType || 'audio/webm' })));
        setState('done');
      };
      rec.current = r;
      r.start();
      const t0 = Date.now();
      setElapsed(0);
      timer.current = window.setInterval(() => {
        const ms = Date.now() - t0;
        setElapsed(ms);
        if (ms >= MAX_MS && r.state === 'recording') r.stop();
      }, 250);
      setState('recording');
    } catch (e) {
      cleanupStream();
      setState('error');
      setError(
        (e as DOMException)?.name === 'NotAllowedError'
          ? 'Accès au micro refusé. Autorisez le micro dans les réglages du navigateur pour vous enregistrer.'
          : 'Impossible d’accéder au micro sur cet appareil.',
      );
    }
  };

  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  const redo = () => {
    setUrl(null);
    setState('idle');
  };

  if (!supported()) {
    return <p className="rec-note">L’enregistrement n’est pas disponible ici : répondez simplement à voix haute.</p>;
  }

  return (
    <div className="recorder">
      {state === 'recording' ? (
        <button type="button" className="rec-btn is-recording" onClick={stop}>
          <span className="rec-dot" aria-hidden="true" /> Arrêter · {formatClock(elapsed)}
        </button>
      ) : state === 'done' && url ? (
        <>
          <audio className="rec-audio" src={url} controls />
          <button type="button" className="link-btn" onClick={redo}>
            🎙️ Recommencer l’enregistrement
          </button>
        </>
      ) : (
        <button type="button" className="rec-btn" onClick={start}>
          🎙️ M’enregistrer
        </button>
      )}
      {error && <p className="rec-note">{error}</p>}
      {state !== 'done' && <p className="rec-note">Écoutez-vous ensuite : l’audio reste sur votre téléphone et n’est pas conservé.</p>}
    </div>
  );
}
