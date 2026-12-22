import { createSeededRng } from '../../engine/rng';
import type { ActScore } from './types';

export interface Note {
  voice: 'pad' | 'bass' | 'lead' | 'tick';
  midi: number;
  /** Beats from the start of the bar. */
  at: number;
  /** Length in beats. */
  len: number;
  gain: number;
}

export const BEATS = 4;

/** The MIDI note `degree` steps up the scale, wrapping into higher octaves. */
export function degreeNote(score: ActScore, degree: number): number {
  const n = score.scale.length;
  const octave = Math.floor(degree / n);
  return score.root + octave * 12 + score.scale[((degree % n) + n) % n];
}

/** Every note of bar `index`. The same score and index always give the same bar. */
export function barNotes(score: ActScore, index: number): Note[] {
  const rng = createSeededRng(index * 7919 + score.root);
  const chord = score.chords[index % score.chords.length];
  const tones = [chord, chord + 2, chord + 4];
  const notes: Note[] = tones.map((d) => ({
    voice: 'pad',
    midi: degreeNote(score, d),
    at: 0,
    len: BEATS,
    gain: 0.05,
  }));
  if (score.bass === 'drone') {
    notes.push({
      voice: 'bass',
      midi: degreeNote(score, chord) - 12,
      at: 0,
      len: BEATS,
      gain: 0.1,
    });
  } else if (score.bass === 'walk') {
    for (let beat = 0; beat < BEATS; beat++) {
      const d = beat === 2 ? chord + 4 : chord;
      notes.push({
        voice: 'bass',
        midi: degreeNote(score, d) - 12,
        at: beat,
        len: 0.6,
        gain: 0.12,
      });
    }
  }
  for (let half = 0; half < BEATS * 2; half++) {
    if (!rng.chance(score.density)) continue;
    // Chord tones on the beat, any scale step off it.
    const degree = half % 2 === 0 ? tones[rng.int(0, 2)] : chord + rng.int(0, 5);
    notes.push({
      voice: 'lead',
      midi: degreeNote(score, degree) + 12,
      at: half / 2,
      len: rng.chance(0.3) ? 1 : 0.5,
      gain: 0.07,
    });
  }
  if (score.tick) {
    for (let beat = 0; beat < BEATS; beat++) {
      notes.push({ voice: 'tick', midi: 0, at: beat, len: 0.05, gain: beat === 0 ? 0.03 : 0.018 });
    }
  }
  return notes;
}
