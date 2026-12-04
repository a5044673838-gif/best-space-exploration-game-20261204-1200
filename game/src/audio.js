// Starfall Salvage: tiny synthesised sounds. No audio files, no network:
// every sound is an oscillator through a gain envelope, built on first use
// (a user gesture), and every call is guarded so a silent environment
// (headless screenshots, no audio device) never breaks the game.
let ctx = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const ac = ensure();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

function tone(freq, seconds, type, gainValue, when = 0) {
  const ac = ensure();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Sound is garnish: never let it take the game down.
  }
}

export function playScan() {
  tone(880, 0.35, 'sine', 0.12);
  tone(1320, 0.3, 'sine', 0.07, 0.08);
}

export function playHarvest() {
  tone(520, 0.18, 'triangle', 0.12);
  tone(780, 0.25, 'triangle', 0.1, 0.1);
}

export function playReveal() {
  tone(660, 0.2, 'sine', 0.1);
  tone(990, 0.3, 'sine', 0.1, 0.12);
}

export function playAlarm() {
  tone(220, 0.25, 'square', 0.05);
  tone(220, 0.25, 'square', 0.05, 0.3);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.12));
}

export function playLose() {
  tone(330, 0.5, 'sawtooth', 0.06);
  tone(220, 0.7, 'sawtooth', 0.06, 0.2);
}
