import type { GameBundle } from '../../ui/bundle';
import { clipsArt } from './art';
import { clipsIcons } from './icons';
import { clipsPack } from './pack';
import { planetScene } from './scenes/planet';
import { shopScene } from './scenes/shop';

/** Everything the UI shell needs to run IdleClips. Lazy-loaded by the `/#/clips` route. */
export const clipsBundle: GameBundle = {
  pack: clipsPack,
  icons: clipsIcons,
  art: clipsArt,
  scenes: { shop: shopScene, planet: planetScene },
  debugJumps: [{ label: 'Jump to Act 2', op: 'act2' }],
};
