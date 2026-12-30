let sfxEnabled = true;
let audioCtx: AudioContext | null = null;

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

export function unlockAudio(): void {
  if (!sfxEnabled) return;
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function beep(
  freq: number,
  dur = 0.08,
  type: OscillatorType = 'square',
  vol = 0.09,
  slide: number | null = null,
  delay = 0
): void {
  if (!sfxEnabled) return;
  unlockAudio();
  if (!audioCtx) return;

  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const SFX = {
  start: () => {
    beep(440, 0.07, 'square', 0.08, null, 0);
    beep(660, 0.07, 'square', 0.08, null, 0.07);
    beep(880, 0.14, 'square', 0.09, null, 0.14);
  },
  eat: (combo: number) => {
    const f = 340 + Math.min(combo, 8) * 55;
    beep(f, 0.07, 'triangle', 0.13, f * 1.45);
  },
  coin: () => {
    beep(988, 0.06, 'square', 0.07, null, 0);
    beep(1318, 0.14, 'square', 0.08, null, 0.06);
  },
  power: () => {
    beep(523, 0.07, 'triangle', 0.1, 784, 0);
    beep(784, 0.12, 'triangle', 0.1, 1175, 0.07);
  },
  portal: () => {
    beep(700, 0.14, 'sine', 0.12, 260, 0);
    beep(320, 0.14, 'sine', 0.12, 880, 0.08);
  },
  fever: () => {
    [523, 659, 784, 1046].forEach((n, i) => beep(n, 0.09, 'sawtooth', 0.07, null, i * 0.06));
  },
  smash: () => {
    beep(180, 0.12, 'sawtooth', 0.11, 70);
  },
  stageClear: () => {
    [523, 659, 784, 659, 1046].forEach((n, i) => beep(n, 0.1, 'square', 0.08, null, i * 0.08));
  },
  over: () => {
    beep(320, 0.13, 'sawtooth', 0.1, 180, 0);
    beep(210, 0.16, 'sawtooth', 0.1, 120, 0.13);
    beep(140, 0.28, 'sawtooth', 0.09, 65, 0.28);
  },
};
