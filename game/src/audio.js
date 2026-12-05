// Procedural sound: three small WebAudio bleeps, no audio files, muted until
// the player first interacts (browsers block sound before a gesture).
let context = null;
let muted = false;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    context = new AudioContext();
  } catch {
    context = null;
  }
  return context;
}

function blip(frequency, seconds, type, gain) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state === 'suspended') return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function playScan() {
  blip(880, 0.35, 'sine', 0.12);
  setTimeout(() => blip(1320, 0.3, 'sine', 0.08), 90);
}

export function playSurvey() {
  blip(523, 0.18, 'triangle', 0.14);
  setTimeout(() => blip(784, 0.25, 'triangle', 0.14), 120);
}

export function playAlarm() {
  blip(196, 0.3, 'square', 0.1);
}

export function playRefuel() {
  blip(392, 0.15, 'sine', 0.1);
  setTimeout(() => blip(587, 0.2, 'sine', 0.1), 100);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
