import type { GameBundle } from '../../ui/bundle';
import { verdantArt } from './art';
import { verdantIcons } from './icons';
import { verdantPack } from './pack';
import { endingScene } from './scenes/ending';
import { sowingScene } from './scenes/sowing';
import { thawScene } from './scenes/thaw';
import { vaultScene } from './scenes/vault';
import { LibraryGrid, LibraryText, SeasonRing, SeasonText } from './widgets';
import { verdantScore } from './score';

/** Everything the UI shell needs to run Verdant Protocol. Lazy-loaded by `/#/verdant`. */
export const verdantBundle: GameBundle = {
  pack: verdantPack,
  icons: verdantIcons,
  art: verdantArt,
  scenes: { vault: vaultScene, thaw: thawScene, sowing: sowingScene, ending: endingScene },
  custom: { library: LibraryGrid, topbar: SeasonRing },
  classic: { library: LibraryText, topbar: SeasonText },
  score: verdantScore,
  debugJumps: [
    { label: 'Jump to Act 2', op: 'act2' },
    { label: 'Jump to Act 3', op: 'act3' },
    { label: 'Jump to the end', op: 'act4' },
  ],
};
