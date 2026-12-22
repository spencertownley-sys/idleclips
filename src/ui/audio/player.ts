import { barNotes, BEATS } from './pattern';
import { playNote, playSfx, type SfxName } from './synth';
import type { ActScore } from './types';

/**
 * One AudioContext for the page. Browsers only let it start after a click or key press, so
 * `installAudio` waits for one. Every call is a no-op where Web Audio is missing.
 */

export interface Mix {
  sound: boolean;
  music: boolean;
  muted: boolean;
}

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let mix: Mix = { sound: true, music: true, muted: false };
let score: ActScore | null = null;
let bar = 0;
let nextBar = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let clicks = 0;
const lastPlayed: Partial<Record<SfxName, number>> = {};

/** The least time between two of the same effect, so fast play does not become a buzz. */
const MIN_GAP = 0.05;

function musicOn(): boolean {
  return mix.music && !mix.muted && score !== null;
}

function fadeTo(bus: GainNode, value: number, seconds: number): void {
  if (!ctx) return;
  bus.gain.cancelScheduledValues(ctx.currentTime);
  bus.gain.setTargetAtTime(value, ctx.currentTime, seconds);
}

/** Schedules the bars that start within the next second. */
function schedule(): void {
  if (!ctx || !musicBus || !score || !musicOn() || ctx.state !== 'running') return;
  if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.1;
  while (nextBar < ctx.currentTime + 1) {
    for (const note of barNotes(score, bar)) playNote(ctx, musicBus, score, note, nextBar);
    bar += 1;
    nextBar += (BEATS * 60) / score.bpm;
  }
}

/** A fresh music bus, so bars already scheduled for the last piece fade out on their own. */
function newMusicBus(): void {
  if (!ctx) return;
  const old = musicBus;
  if (old) {
    fadeTo(old, 0, 0.15);
    setTimeout(() => old.disconnect(), 1500);
  }
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(ctx.destination);
  nextBar = 0;
  if (musicOn()) fadeTo(musicBus, 1, 0.6);
}

function start(): void {
  if (!ctx) {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    try {
      ctx = new window.AudioContext();
    } catch {
      return;
    }
    sfxBus = ctx.createGain();
    sfxBus.connect(ctx.destination);
    newMusicBus();
    timer ??= setInterval(schedule, 200);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().then(schedule);
}

/** Starts audio on the first click or key press, and pauses it while the tab is hidden. */
export function installAudio(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('pointerdown', start, { capture: true });
  window.addEventListener('keydown', start, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}

export function setMix(next: Mix): void {
  const wasOn = musicOn();
  mix = { sound: next.sound, music: next.music, muted: next.muted };
  if (musicBus && wasOn !== musicOn()) {
    if (musicOn()) newMusicBus();
    else fadeTo(musicBus, 0, 0.1);
  }
}

/** Changes the piece being played; `null` stops the music. */
export function setScore(next: ActScore | null): void {
  if (next === score) return;
  score = next;
  bar = 0;
  newMusicBus();
}

export function sfx(name: SfxName): void {
  if (!ctx || !sfxBus || ctx.state !== 'running' || !mix.sound || mix.muted) return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -1) < MIN_GAP) return;
  lastPlayed[name] = now;
  playSfx(ctx, sfxBus, name, now, name === 'click' ? clicks++ : 0);
}
