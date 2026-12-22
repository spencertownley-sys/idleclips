import type { Score } from '../../ui/audio/types';

/** IdleClips: clockwork in the shop, heavier on the planet, sparse in the dark. */
export const clipsScore: Score = {
  1: {
    bpm: 92,
    root: 53,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [0, 5, 3, 4],
    pad: 'triangle',
    lead: 'square',
    bass: 'walk',
    density: 0.28,
    tick: true,
  },
  2: {
    bpm: 104,
    root: 50,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [0, 5, 6, 4],
    pad: 'sawtooth',
    lead: 'square',
    bass: 'walk',
    density: 0.34,
    tick: true,
  },
  3: {
    bpm: 64,
    root: 45,
    scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [0, 3, 0, 6],
    pad: 'sawtooth',
    lead: 'sine',
    bass: 'drone',
    density: 0.14,
  },
  4: {
    bpm: 56,
    root: 53,
    scale: [0, 2, 4, 7, 9],
    chords: [0, 3, 1, 0],
    pad: 'triangle',
    lead: 'sine',
    bass: 'drone',
    density: 0.12,
  },
};
