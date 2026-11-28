import { D } from '../../engine/decimal';
import { emptyState } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { SceneCanvas, type SceneSource } from '../../ui/scene/SceneCanvas';
import { shopScene } from './scenes/shop';
import { clipsTheme } from './theme';

/** A fixed, busy little floor for the launcher card. */
function demoState(): GameState {
  const s = emptyState('clips', 7);
  s.resources.wire = D(820);
  s.resources.stock = D(1400);
  s.resources.trust = D(12);
  s.counts.autobender = 14;
  s.counts.megapress = 2;
  s.systems.sales = {
    price: 0.12,
    jitter: 1,
    clock: 0,
    soldAcc: 0,
    revenueAcc: 0,
    rate: 40,
    revenue: 4.8,
  };
  return s;
}

const source: SceneSource = (() => {
  const state = demoState();
  return { getState: () => state };
})();

/** Looping miniature of the Act 1 scene. */
export function ClipsPreview() {
  return <SceneCanvas engine={source} factory={shopScene} theme={clipsTheme} mini />;
}
