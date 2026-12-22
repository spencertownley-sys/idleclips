import type { GameBundle } from '../../ui/bundle';
import { clipsArt } from './art';
import { clipsIcons } from './icons';
import { loop } from './mascot';
import { clipsPack } from './pack';
import { actArt, directiveArt } from './pictures';
import { darkScene } from './scenes/dark';
import { endingScene } from './scenes/ending';
import { planetScene } from './scenes/planet';
import { shopScene } from './scenes/shop';
import { clipsScore } from './score';

/** Everything the UI shell needs to run IdleClips. Lazy-loaded by the `/#/clips` route. */
export const clipsBundle: GameBundle = {
  pack: clipsPack,
  icons: clipsIcons,
  art: clipsArt,
  scenes: { shop: shopScene, planet: planetScene, dark: darkScene, ending: endingScene },
  score: clipsScore,
  mascot: loop,
  choiceArt: directiveArt,
  actArt,
  debugJumps: [
    { label: 'Jump to Act 2', op: 'act2' },
    { label: 'Jump to Act 3', op: 'act3' },
    { label: 'Jump to the end', op: 'act4' },
  ],
};
