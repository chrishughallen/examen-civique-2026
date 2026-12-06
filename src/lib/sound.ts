import { soundPref } from './storage';

/** Tiny synthesised sound effects (no audio files, works offline). */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function note(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.16) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const play = (fn: () => void) => {
  if (!soundPref.get()) return;
  try {
    fn();
  } catch {
    /* audio unavailable */
  }
};

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};

export const sfx = {
  tap: () => play(() => note(600, 0, 0.05, 'sine', 0.06)),
  correct: () => {
    play(() => {
      note(784, 0, 0.12);
      note(1175, 0.09, 0.25);
    });
    buzz(15);
  },
  wrong: () => {
    play(() => {
      note(233, 0, 0.16, 'square', 0.05);
      note(175, 0.13, 0.28, 'square', 0.05);
    });
    buzz(120);
  },
  combo: () => play(() => [988, 1319, 1568].forEach((f, i) => note(f, i * 0.06, 0.15, 'triangle', 0.1))),
  complete: () => play(() => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.1, 0.35, 'triangle', 0.13))),
  fail: () => play(() => [392, 330, 262].forEach((f, i) => note(f, i * 0.15, 0.35, 'triangle', 0.12))),
};
