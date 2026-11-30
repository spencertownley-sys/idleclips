import { afterEach, describe, expect, it } from 'vitest';
import { createEngine } from '../engine';
import { clipsBundle } from './clips';
import { bindEngine, useUi } from '../ui/store';

// The binding listens for page visibility; a minimal stand-in is enough under Node.
const g = globalThis as Record<string, unknown>;
const noop = () => undefined;
g.document ??= { hidden: true, addEventListener: noop, removeEventListener: noop };
g.window ??= { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout };

describe('store binding', () => {
  let unbind: (() => void) | null = null;
  afterEach(() => unbind?.());

  it('an act change starts a transition and shakes the screen once', () => {
    const engine = createEngine(clipsBundle.pack, { seed: 1, debug: true });
    const s = engine.getState();
    for (const e of clipsBundle.pack.events) s.eventsSeen[e.id] = 'none';
    unbind = bindEngine(engine, clipsBundle);
    engine.stop();
    const before = useUi.getState().shake;
    engine.dispatch({ type: 'debug', op: 'act2' });
    expect(useUi.getState().shake).toBe(before + 1);
    expect(useUi.getState().transition?.title).toBe('The Planet');
  });
});
