import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../../engine/types';
import { events } from './events';
import { loop } from './mascot';

const snap = (act: number, offer = '') =>
  ({ act, texts: { 'opportunities.key': offer } }) as unknown as Snapshot;

describe('LOOP moods', () => {
  it('rests by act, and is busy while an opportunity runs', () => {
    expect([1, 2, 3].map((a) => loop.resting(snap(a)))).toEqual(['curious', 'busy', 'cold']);
    expect(loop.resting(snap(1, 'rush@1'))).toBe('busy');
  });

  it('reacts to every option of every story event with a mood it has', () => {
    for (const event of events) {
      for (const option of event.options) {
        const mood = loop.reaction(event.id, option.id);
        expect(Object.keys(loop.moods)).toContain(mood);
      }
    }
  });

  it('gets to work on a Directive and ignores other choices', () => {
    expect(loop.reaction('dir_3', 'x')).toBe('busy');
    expect(loop.reaction('finale', 'again')).toBeUndefined();
  });
});
