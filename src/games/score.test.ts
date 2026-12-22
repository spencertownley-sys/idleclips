import { describe, expect, it } from 'vitest';
import { clipsScore } from './clips/score';
import { verdantScore } from './verdant/score';
import { barNotes, BEATS, degreeNote } from '../ui/audio/pattern';

const all = [...Object.values(clipsScore), ...Object.values(verdantScore)];

describe('music pattern', () => {
  it('wraps scale degrees into higher and lower octaves', () => {
    const score = clipsScore[1];
    expect(degreeNote(score, 0)).toBe(score.root);
    expect(degreeNote(score, score.scale.length)).toBe(score.root + 12);
    expect(degreeNote(score, -1)).toBe(score.root - 12 + score.scale.at(-1)!);
  });

  it('gives the same bar for the same index', () => {
    for (const score of all) expect(barNotes(score, 5)).toEqual(barNotes(score, 5));
  });

  it('keeps every note inside its bar and at a gentle level', () => {
    for (const score of all) {
      for (let i = 0; i < 64; i++) {
        for (const n of barNotes(score, i)) {
          expect(n.at).toBeGreaterThanOrEqual(0);
          expect(n.at).toBeLessThan(BEATS);
          expect(n.gain).toBeGreaterThan(0);
          expect(n.gain).toBeLessThanOrEqual(0.15);
        }
      }
    }
  });

  it('has a score for all three acts and the ending in both games', () => {
    for (const set of [clipsScore, verdantScore]) {
      expect(Object.keys(set)).toEqual(['1', '2', '3', '4']);
    }
  });
});
