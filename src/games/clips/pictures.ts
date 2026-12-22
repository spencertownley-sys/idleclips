import steady from './assets/d_steady.webp';
import bulk from './assets/d_bulk.webp';
import early from './assets/d_early.webp';
import overclock from './assets/d_overclock.webp';
import deep from './assets/d_deep.webp';
import daydream from './assets/d_daydream.webp';
import storefront from './assets/d_storefront.webp';
import tolerances from './assets/d_tolerances.webp';
import insider from './assets/d_insider.webp';
import showman from './assets/d_showman.webp';
import tuned from './assets/d_tuned.webp';
import polymath from './assets/d_polymath.webp';
import colony from './assets/d_colony.webp';
import iron from './assets/d_iron.webp';
import warlike from './assets/d_warlike.webp';
import act2 from './assets/act2.webp';
import act3 from './assets/act3.webp';
import act4 from './assets/act4.webp';

/** A picture for each Directive, by option id. */
export const directiveArt: Record<string, string> = {
  d_steady: steady,
  d_bulk: bulk,
  d_early: early,
  d_overclock: overclock,
  d_deep: deep,
  d_daydream: daydream,
  d_storefront: storefront,
  d_tolerances: tolerances,
  d_insider: insider,
  d_showman: showman,
  d_tuned: tuned,
  d_polymath: polymath,
  d_colony: colony,
  d_iron: iron,
  d_warlike: warlike,
};

/** The picture that opens each act, by act number. */
export const actArt: Record<number, string> = { 2: act2, 3: act3, 4: act4 };
