import type { Note } from './pattern';
import type { ActScore } from './types';

/** Sound built from oscillators and noise, so the site ships no audio files. */

export const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Tone {
  midi: number;
  at: number;
  len: number;
  gain: number;
  type?: OscillatorType;
  /** Seconds to reach full level. */
  attack?: number;
  /** Glide to this note over the length. */
  to?: number;
  /** Low-pass cutoff in Hz. */
  cutoff?: number;
}

export function tone(ctx: BaseAudioContext, out: AudioNode, t: Tone): void {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const attack = t.attack ?? 0.005;
  osc.type = t.type ?? 'sine';
  osc.frequency.setValueAtTime(freq(t.midi), t.at);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(freq(t.to), t.at + t.len);
  amp.gain.setValueAtTime(0.0001, t.at);
  amp.gain.exponentialRampToValueAtTime(t.gain, t.at + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t.at + Math.max(t.len, attack + 0.02));
  let tail: AudioNode = amp;
  if (t.cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = t.cutoff;
    amp.connect(filter);
    tail = filter;
  }
  osc.connect(amp);
  tail.connect(out);
  osc.start(t.at);
  osc.stop(t.at + Math.max(t.len, attack + 0.02) + 0.05);
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** A short burst of filtered noise: clicks, ticks and whooshes. */
export function noise(
  ctx: BaseAudioContext,
  out: AudioNode,
  n: { at: number; len: number; gain: number; hz: number; to?: number },
): void {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // A fixed linear congruential sequence: noise needs no real randomness.
    let x = 1;
    for (let i = 0; i < data.length; i++) {
      x = (x * 48271) % 2147483647;
      data[i] = (x / 2147483647) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(n.hz, n.at);
  if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, n.at + n.len);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(n.gain, n.at);
  amp.gain.exponentialRampToValueAtTime(0.0001, n.at + n.len);
  src.connect(filter).connect(amp).connect(out);
  src.start(n.at);
  src.stop(n.at + n.len + 0.02);
}

export function playNote(
  ctx: BaseAudioContext,
  out: AudioNode,
  score: ActScore,
  note: Note,
  barStart: number,
): void {
  const beat = 60 / score.bpm;
  const at = barStart + note.at * beat;
  const len = note.len * beat;
  if (note.voice === 'tick') {
    noise(ctx, out, { at, len: 0.03, gain: note.gain * 6, hz: 5200 });
    return;
  }
  const pad = note.voice === 'pad';
  tone(ctx, out, {
    midi: note.midi,
    at,
    len: pad ? len * 1.15 : len,
    gain: note.gain,
    type: pad ? score.pad : note.voice === 'bass' ? 'triangle' : score.lead,
    attack: pad ? len * 0.3 : 0.015,
    cutoff: pad ? 900 : note.voice === 'lead' ? 2600 : 600,
  });
}

export type SfxName =
  | 'click'
  | 'buy'
  | 'research'
  | 'choose'
  | 'deny'
  | 'achievement'
  | 'unlock'
  | 'offer'
  | 'won'
  | 'missed'
  | 'story'
  | 'act'
  | 'finale';

/** Plays one effect at `at`. `n` counts clicks, so repeats are not identical. */
export function playSfx(
  ctx: BaseAudioContext,
  out: AudioNode,
  name: SfxName,
  at: number,
  n = 0,
): void {
  const notes = (list: number[], step: number, len: number, gain: number, type?: OscillatorType) =>
    list.forEach((midi, i) => tone(ctx, out, { midi, at: at + i * step, len, gain, type }));
  switch (name) {
    case 'click':
      noise(ctx, out, { at, len: 0.04, gain: 0.5, hz: 2400 + (n % 5) * 180 });
      tone(ctx, out, {
        midi: 57 + [0, 2, 4, 2, 5][n % 5],
        at,
        len: 0.07,
        gain: 0.16,
        type: 'triangle',
      });
      break;
    case 'buy':
      notes([76, 83], 0.06, 0.14, 0.16, 'triangle');
      noise(ctx, out, { at, len: 0.05, gain: 0.25, hz: 3600 });
      break;
    case 'research':
      notes([69, 73, 76, 81], 0.055, 0.22, 0.12, 'triangle');
      break;
    case 'choose':
      notes([72], 0, 0.1, 0.14, 'triangle');
      break;
    case 'deny':
      tone(ctx, out, { midi: 45, to: 40, at, len: 0.14, gain: 0.14, type: 'square', cutoff: 500 });
      break;
    case 'achievement':
      notes([72, 76, 79, 84], 0.09, 0.45, 0.14);
      break;
    case 'unlock':
      noise(ctx, out, { at, len: 0.35, gain: 0.18, hz: 500, to: 3200 });
      notes([67, 74], 0.12, 0.35, 0.12);
      break;
    case 'offer':
      notes([81, 86, 81, 86], 0.11, 0.2, 0.12);
      break;
    case 'won':
      notes([72, 79, 84, 88], 0.06, 0.3, 0.14, 'triangle');
      break;
    case 'missed':
      notes([64, 57], 0.14, 0.3, 0.12, 'triangle');
      break;
    case 'story':
      notes([60, 67], 0.18, 0.9, 0.14);
      break;
    case 'act':
      [48, 55, 60, 64, 67].forEach((midi, i) =>
        tone(ctx, out, {
          midi,
          at: at + i * 0.12,
          len: 2.2,
          gain: 0.1,
          type: 'sawtooth',
          attack: 0.3,
          cutoff: 1400,
        }),
      );
      noise(ctx, out, { at, len: 1.2, gain: 0.14, hz: 200, to: 4000 });
      break;
    case 'finale':
      [60, 64, 67, 72, 76, 79].forEach((midi, i) =>
        tone(ctx, out, {
          midi,
          at: at + i * 0.22,
          len: 3,
          gain: 0.1,
          type: 'triangle',
          attack: 0.1,
        }),
      );
      break;
  }
}
