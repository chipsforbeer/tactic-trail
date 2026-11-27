// Every sound is synthesised with Web Audio: nothing to download, zero latency.

let ctx: AudioContext | null = null;
let out: GainNode;
let wet: GainNode;
let noiseBuf: AudioBuffer;
let enabled = true;

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

function init(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  comp.connect(ctx.destination);

  out = ctx.createGain();
  out.gain.value = 0.6;
  out.connect(comp);

  // Small synthetic room so chimes shimmer instead of sounding dry.
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.4);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  verb.buffer = ir;
  wet = ctx.createGain();
  wet.gain.value = 0.3;
  wet.connect(verb);
  verb.connect(out);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const n = noiseBuf.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Call from a user gesture: browsers keep audio suspended until then. */
export function unlockAudio() {
  const c = init();
  if (c && c.state === 'suspended') void c.resume();
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function play(fn: (c: AudioContext) => void) {
  if (!enabled) return;
  const c = init();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  fn(c);
}

interface ToneOpts {
  f: number;
  /** Glide target frequency. */
  f2?: number;
  type?: OscillatorType;
  t?: number;
  dur: number;
  vol: number;
  attack?: number;
  send?: number;
  /** Optional lowpass cutoff. */
  lp?: number;
  vibrato?: number;
}

function tone(c: AudioContext, o: ToneOpts) {
  const start = c.currentTime + (o.t ?? 0);
  const end = start + o.dur;
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, start);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, end);
  if (o.vibrato) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = o.vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(end + 0.05);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(o.vol, start + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  let node: AudioNode = osc;
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    node = node.connect(f);
  }
  node.connect(g).connect(out);
  if (o.send) {
    const s = c.createGain();
    s.gain.value = o.send;
    g.connect(s).connect(wet);
  }
  osc.start(start);
  osc.stop(end + 0.05);
}

interface NoiseOpts {
  t?: number;
  dur: number;
  vol: number;
  type: BiquadFilterType;
  f: number;
  f2?: number;
  q?: number;
  attack?: number;
}

function noise(c: AudioContext, o: NoiseOpts) {
  const start = c.currentTime + (o.t ?? 0);
  const end = start + o.dur;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filter = c.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.f, start);
  if (o.f2) filter.frequency.exponentialRampToValueAtTime(o.f2, end);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(o.vol, start + (o.attack ?? 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(filter).connect(g).connect(out);
  src.start(start, Math.random() * 0.5);
  src.stop(end + 0.05);
}

/** Struck-bell: a fundamental plus fast-decaying inharmonic partials. */
function bell(c: AudioContext, f: number, t: number, vol: number, len = 0.8) {
  tone(c, { f, t, dur: len, vol, send: 0.5 });
  tone(c, { f: f * 2.76, t, dur: len * 0.4, vol: vol * 0.3, send: 0.5 });
  tone(c, { f: f * 5.4, t, dur: len * 0.18, vol: vol * 0.12, send: 0.5 });
}

function sparkle(c: AudioContext, t: number, f: number, count = 4) {
  for (let i = 0; i < count; i++) {
    tone(c, { f: f * (1 + i * 0.26), t: t + i * 0.035, dur: 0.14, vol: 0.045, send: 0.8 });
  }
}

// Major pentatonic ladder: each correct move in a row climbs one step.
const LADDER = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];

export const sfx = {
  /** Wooden knock of a piece landing. */
  move: () =>
    play((c) => {
      noise(c, { dur: 0.045, vol: 0.55, type: 'bandpass', f: 1700, q: 1.6 });
      tone(c, { f: 240, f2: 130, dur: 0.09, vol: 0.45 });
    }),
  capture: () =>
    play((c) => {
      noise(c, { dur: 0.08, vol: 0.7, type: 'bandpass', f: 1200, q: 1.1 });
      noise(c, { t: 0.01, dur: 0.05, vol: 0.3, type: 'highpass', f: 4000 });
      tone(c, { f: 190, f2: 70, dur: 0.16, vol: 0.55 });
    }),
  check: () =>
    play((c) => {
      tone(c, { f: mtof(88), dur: 0.16, vol: 0.12, type: 'triangle', send: 0.3 });
      tone(c, { f: mtof(93), t: 0.06, dur: 0.2, vol: 0.1, type: 'triangle', send: 0.3 });
    }),
  /** Rising chime; `step` climbs the ladder with consecutive correct moves. */
  correct: (step = 0) =>
    play((c) => {
      const m = LADDER[Math.min(step, LADDER.length - 1)];
      bell(c, mtof(m), 0, 0.2);
      bell(c, mtof(m + 7), 0.07, 0.11);
      sparkle(c, 0.1, mtof(m + 24), 3);
    }),
  /** Gentle "bwomp" for a wrong move: noticeable, not punishing. */
  wrong: () =>
    play((c) => {
      tone(c, { f: 320, f2: 150, dur: 0.24, vol: 0.28, type: 'triangle' });
      tone(c, { f: 160, f2: 95, dur: 0.26, vol: 0.14, type: 'square', lp: 700 });
      noise(c, { dur: 0.09, vol: 0.2, type: 'lowpass', f: 500 });
    }),
  solved: () =>
    play((c) => {
      [72, 76, 79, 84, 88].forEach((m, i) => bell(c, mtof(m), i * 0.075, 0.16, 1));
      sparkle(c, 0.4, 2400, 6);
      noise(c, { t: 0.05, dur: 0.5, vol: 0.05, type: 'bandpass', f: 2000, f2: 9000, q: 0.7, attack: 0.2 });
    }),
  star: (i: number) =>
    play((c) => {
      const m = [84, 88, 91][i] ?? 91;
      bell(c, mtof(m), 0, 0.2, 1.1);
      bell(c, mtof(m + 12), 0.03, 0.07, 0.6);
      noise(c, { dur: 0.12, vol: 0.06, type: 'highpass', f: 5000, attack: 0.03 });
    }),
  /** Sad trombone. */
  fail: () =>
    play((c) => {
      const notes: [number, number][] = [[55, 0.26], [54, 0.26], [53, 0.26], [52, 0.75]];
      let t = 0;
      notes.forEach(([m, d], i) => {
        const last = i === notes.length - 1;
        tone(c, { f: mtof(m), t, dur: d, vol: 0.13, type: 'sawtooth', lp: 1100, attack: 0.03, vibrato: last ? 5 : 0 });
        t += d * 0.95;
      });
    }),
  click: () => play((c) => tone(c, { f: 540, f2: 900, dur: 0.07, vol: 0.12 })),
  unlock: () =>
    play((c) => {
      [84, 88, 91, 96, 100].forEach((m, i) => tone(c, { f: mtof(m), t: i * 0.05, dur: 0.3, vol: 0.08, send: 0.7 }));
    }),
  hint: () =>
    play((c) => {
      tone(c, { f: 380, f2: 900, dur: 0.18, vol: 0.14 });
      bell(c, mtof(88), 0.12, 0.08, 0.6);
    }),
  /** Soft pop when the coach speaks. */
  coach: () =>
    play((c) => {
      tone(c, { f: 620, f2: 940, dur: 0.08, vol: 0.1 });
      tone(c, { f: 940, t: 0.05, dur: 0.1, vol: 0.06 });
    }),
  start: () =>
    play((c) => {
      bell(c, mtof(79), 0, 0.09, 0.5);
      bell(c, mtof(84), 0.09, 0.1, 0.6);
    }),
  whoosh: () => play((c) => noise(c, { dur: 0.25, vol: 0.08, type: 'bandpass', f: 500, f2: 3500, q: 0.9, attack: 0.08 })),
};
