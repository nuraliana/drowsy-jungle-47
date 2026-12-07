// Jungle Copa — all sound is synthesised with WebAudio, no audio files.
// A short thump for kicks, a blip for passes, a whistle, and a crowd
// cheer built from filtered noise. Everything is guarded so the game
// still runs in a headless browser with no audio device.

let ctx = null;
let master = null;
let crowdGain = null;
let crowdOn = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

// Call once from the first user gesture (or the first kickoff).
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureContext();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; never break the game for it.
  }
}

function noiseBurst(dur, vol, filterFreq) {
  const c = ensureContext();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  } catch {
    // ignore
  }
}

export function playKick(power = 1) {
  tone(150 + power * 40, 0.09, 'sine', 0.5, 60);
  noiseBurst(0.06, 0.18 * power, 900);
}

export function playPass() {
  tone(620, 0.07, 'triangle', 0.28, 880);
}

export function playBounce() {
  tone(220, 0.05, 'sine', 0.18, 140);
}

export function playWhistle(times = 1) {
  const c = ensureContext();
  if (!c) return;
  for (let i = 0; i < times; i++) {
    const delay = i * 0.28;
    setTimeout(() => tone(2350, 0.22, 'square', 0.12, 2100), delay * 1000);
  }
}

export function playGoalCheer() {
  // Crowd roar + a little golden-hour fanfare.
  noiseBurst(1.6, 0.5, 700);
  noiseBurst(1.2, 0.3, 1400);
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.35, 'triangle', 0.3), i * 110));
}

export function playSave() {
  tone(880, 0.12, 'triangle', 0.25, 440);
  noiseBurst(0.15, 0.2, 1200);
}

// A soft looping jungle crowd: filtered noise at low volume, started
// once after the first gesture so browsers allow it.
export function startCrowd() {
  const c = ensureContext();
  if (!c || crowdOn) return;
  try {
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = c.createGain();
    crowdGain.gain.value = 0.035;
    src.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    src.start();
    crowdOn = true;
  } catch {
    // ignore
  }
}

export function setCrowdExcitement(level) {
  if (crowdGain && ctx) {
    crowdGain.gain.setTargetAtTime(0.035 + level * 0.05, ctx.currentTime, 0.4);
  }
}
