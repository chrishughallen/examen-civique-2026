import { useCallback, useEffect, useState } from 'react';

/** Read French text aloud with the device's built-in voice (no network needed). */
export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function frenchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'fr-FR' && v.localService) ?? voices.find((v) => v.lang.startsWith('fr'));
}

export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!speechSupported()) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((parts: string[]) => {
    if (!speechSupported()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = frenchVoice();
    // One utterance per paragraph: long single utterances get cut off on Android.
    parts.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      if (voice) u.voice = voice;
      u.rate = 0.95;
      if (i === parts.length - 1) {
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
      }
      synth.speak(u);
    });
    setSpeaking(true);
  }, []);

  // Stop when the component using it goes away.
  useEffect(() => stop, [stop]);

  return { speaking, speak, stop, supported: speechSupported() };
}

/* ---------- dialogue player (listening practice) ---------- */

/** French voices on this device; the list loads asynchronously on some browsers. */
export function useFrenchVoices(): SpeechSynthesisVoice[] | null {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null);
  useEffect(() => {
    if (!speechSupported()) return setVoices([]);
    const read = () => {
      const all = window.speechSynthesis.getVoices();
      if (all.length) setVoices(all.filter((v) => v.lang.toLowerCase().startsWith('fr')));
    };
    read();
    window.speechSynthesis.addEventListener('voiceschanged', read);
    // Some browsers never fire voiceschanged when there are no voices at all.
    const t = window.setTimeout(() => setVoices((v) => v ?? window.speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().startsWith('fr'))), 1500);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', read);
      window.clearTimeout(t);
    };
  }, []);
  return voices;
}

export interface Line {
  speaker: 'A' | 'B' | 'N';
  text: string;
}

/**
 * Plays a script line by line. Speaker B uses a second French voice when the
 * device has one, otherwise the same voice at a lower pitch.
 */
export function useScriptPlayer() {
  const [playing, setPlaying] = useState(false);
  const voices = useFrenchVoices();

  const stop = useCallback(() => {
    if (speechSupported()) window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  const play = useCallback(
    (lines: Line[], rate = 1, onDone?: () => void) => {
      if (!speechSupported()) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const fr = voices ?? [];
      const local = fr.filter((v) => v.lang === 'fr-FR');
      const pool = local.length ? local : fr;
      const vA = pool[0];
      const vB = pool[1] ?? pool[0];
      lines.forEach((line, i) => {
        const u = new SpeechSynthesisUtterance(line.text);
        u.lang = 'fr-FR';
        const v = line.speaker === 'B' ? vB : vA;
        if (v) u.voice = v;
        u.pitch = line.speaker === 'B' && vB === vA ? 0.75 : line.speaker === 'A' ? 1.1 : 1;
        u.rate = rate;
        if (i === lines.length - 1) {
          u.onend = () => {
            setPlaying(false);
            onDone?.();
          };
          u.onerror = () => setPlaying(false);
        }
        synth.speak(u);
      });
      setPlaying(true);
    },
    [voices],
  );

  useEffect(() => stop, [stop]);

  return { play, stop, playing, voices, supported: speechSupported() };
}
