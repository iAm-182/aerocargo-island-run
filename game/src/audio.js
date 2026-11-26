// Sound, synthesized live with WebAudio: no audio files, no network. The
// engine is a low sawtooth whose pitch follows throttle, wind is filtered
// noise whose loudness follows airspeed, and events play short chimes.

let context = null;
let engineOsc = null;
let engineOsc2 = null;
let engineGain = null;
let windSource = null;
let windGain = null;
let windFilter = null;
let started = false;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    return null;
  }
  return context;
}

/** Start the engine and wind loops. Call from a user gesture. */
export function startAudio() {
  const ctx = ensureContext();
  if (!ctx || started) return;
  started = true;
  try {
    if (ctx.state === 'suspended') void ctx.resume();

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineGain.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineOsc.connect(engineGain);
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 110;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.35;
    engineOsc2.connect(osc2Gain);
    osc2Gain.connect(engineGain);
    engineOsc.start();
    engineOsc2.start();

    // Wind: a looping noise buffer through a low-pass filter.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSource.start();
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

/** Per-frame engine and wind levels from throttle and airspeed. */
export function updateAudio(throttle, speedKnots, airborne) {
  if (!context || !started) return;
  try {
    const t = context.currentTime;
    engineGain.gain.setTargetAtTime(airborne ? 0.045 + throttle * 0.05 : 0.02, t, 0.1);
    engineOsc.frequency.setTargetAtTime(52 + throttle * 48, t, 0.1);
    engineOsc2.frequency.setTargetAtTime(104 + throttle * 96, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.09, speedKnots / 1600), t, 0.15);
    windFilter.frequency.setTargetAtTime(300 + speedKnots * 4, t, 0.15);
  } catch {
    // Ignore audio errors mid-flight.
  }
}

function blip(frequency, startAt, duration, type = 'sine', volume = 0.16) {
  if (!context || !started) return;
  try {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, context.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(volume, context.currentTime + startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + startAt + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(context.currentTime + startAt);
    osc.stop(context.currentTime + startAt + duration + 0.05);
  } catch {
    // Ignore audio errors.
  }
}

/** Two-note chime for a ring, crate or fuel pickup. */
export function playChime() {
  blip(660, 0, 0.22);
  blip(990, 0.09, 0.3);
}

/** Low thud for a landing. */
export function playThud() {
  blip(90, 0, 0.25, 'triangle', 0.22);
  blip(55, 0.05, 0.35, 'sine', 0.2);
}

/** Noise burst for a crash. */
export function playCrash() {
  if (!context || !started) return;
  try {
    const length = context.sampleRate * 0.5;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 0.3;
    source.connect(gain);
    gain.connect(context.destination);
    source.start();
  } catch {
    // Ignore audio errors.
  }
}
