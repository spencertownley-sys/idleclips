/** A generative piece for one act. Notes are worked out bar by bar in `pattern.ts`. */
export interface ActScore {
  bpm: number;
  /** MIDI note of the key's root (48 = C3). */
  root: number;
  /** Semitone steps of the scale, from the root. */
  scale: number[];
  /** One chord per bar, as scale degrees; loops. */
  chords: number[];
  pad: OscillatorType;
  lead: OscillatorType;
  /** `walk` plays on every beat, `drone` holds the bar, `none` is silent. */
  bass: 'walk' | 'drone' | 'none';
  /** 0..1, the chance of a melody note on each half beat. */
  density: number;
  /** A clockwork tick on every beat. */
  tick?: boolean;
}

/** Keyed by act number. Acts without an entry play nothing. */
export type Score = Record<number, ActScore>;
