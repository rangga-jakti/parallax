// Procedural WebAudio foley for PARALLAX: no audio assets, every sound is
// synthesized from oscillators and filtered noise. The find chime climbs a
// pentatonic ladder with the combo streak, so a hot run literally sounds
// higher than a cold one.

let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, cutoff) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

const LADDER = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

export function playFind(comboStreak) {
  const base = LADDER[Math.min(comboStreak, LADDER.length - 1)];
  tone(base, 0.35, 'sine', 0.32);
  tone(base * 2, 0.22, 'triangle', 0.12);
  noiseBurst(0.05, 0.05, 6000);
}

export function playMiss() {
  tone(140, 0.22, 'sine', 0.3, 82);
  noiseBurst(0.12, 0.1, 500);
}

export function playHint() {
  tone(987.77, 0.4, 'sine', 0.16, 1318.51);
}

export function playTick() {
  tone(1567.98, 0.06, 'square', 0.05);
}

export function playLevelClear() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    setTimeout(() => tone(f, 0.5, 'triangle', 0.22), i * 110);
  });
}

export function playGameOver() {
  [392, 329.63, 261.63].forEach((f, i) => {
    setTimeout(() => tone(f, 0.55, 'sine', 0.22), i * 160);
  });
}

export function playClick() {
  tone(740, 0.07, 'triangle', 0.12);
  noiseBurst(0.03, 0.04, 4000);
}
