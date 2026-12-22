import type { Score } from '../../ui/audio/types';

/** Verdant Protocol: still in the vault, opening out as the world thaws and is sown. */
export const verdantScore: Score = {
  1: {
    bpm: 68,
    root: 50,
    scale: [0, 2, 4, 7, 9],
    chords: [0, 3, 1, 4],
    pad: 'sine',
    lead: 'sine',
    bass: 'drone',
    density: 0.2,
  },
  2: {
    bpm: 80,
    root: 52,
    scale: [0, 2, 4, 6, 7, 9, 11],
    chords: [0, 4, 1, 4],
    pad: 'triangle',
    lead: 'triangle',
    bass: 'walk',
    density: 0.3,
  },
  3: {
    bpm: 72,
    root: 48,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [0, 5, 3, 4],
    pad: 'sawtooth',
    lead: 'sine',
    bass: 'drone',
    density: 0.22,
  },
  4: {
    bpm: 60,
    root: 55,
    scale: [0, 2, 4, 7, 9],
    chords: [0, 3, 0, 4],
    pad: 'triangle',
    lead: 'triangle',
    bass: 'drone',
    density: 0.18,
  },
};
