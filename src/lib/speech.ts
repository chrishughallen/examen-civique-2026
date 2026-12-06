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
