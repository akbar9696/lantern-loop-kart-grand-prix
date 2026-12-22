// audio.js — tiny WebAudio synth: engine hum, pickups, boost, spin, fanfare.
// No audio files; everything is oscillators started on the first gesture.
let ctx = null, engine = null, engineGain = null;

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator();
    engineGain = ctx.createGain();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 700;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engine) return;
  engine.frequency.setTargetAtTime(55 + speedRatio * 190, ctx.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.03 : 0, ctx.currentTime, 0.1);
}

function blip(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  pickup: () => { blip(880, 0.12); blip(1320, 0.16, 'square', 0.07, null, 0.07); },
  boost: () => blip(300, 0.45, 'sawtooth', 0.09, 980),
  spin: () => blip(700, 0.6, 'triangle', 0.1, 140),
  shieldPop: () => blip(520, 0.25, 'sine', 0.12, 1040),
  count: (go) => blip(go ? 1046 : 523, go ? 0.5 : 0.2, 'square', 0.1),
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.35, 'square', 0.09, null, i * 0.14)),
};
