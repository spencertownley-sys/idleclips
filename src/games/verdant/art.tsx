import type { ComponentType } from 'react';
import endTend from './assets/end_tend.webp';
import endWild from './assets/end_wild.webp';
import firstRain from './assets/first_rain.webp';
import firstWild from './assets/first_wild.webp';
import firstWinter from './assets/first_winter.webp';
import half from './assets/half.webp';
import oldGardener from './assets/old_gardener.webp';
import raiders from './assets/raiders.webp';
import theAsk from './assets/the_ask.webp';
import waking from './assets/waking.webp';

/**
 * Story illustrations: 1960s screen-print images made with Higgsfield (GPT Image 2.6), stored
 * as WebP. Each loads only when its card opens.
 */
function picture(src: string, alt: string): ComponentType {
  return function Picture() {
    return (
      <img
        src={src}
        alt={alt}
        decoding="async"
        className="h-full w-full object-cover"
        style={{ objectPosition: '50% 50%' }}
      />
    );
  };
}

/** Story and ending illustrations, keyed by `StoryEventDef.art` and `FinalePrompt.art`. */
export const verdantArt: Record<string, ComponentType> = {
  waking: picture(waking, 'A small handprint in the frost on the outside of the vault window.'),
  first_winter: picture(
    firstWinter,
    'Villagers in thin coats stand in the snow outside the glowing green vault door.',
  ),
  old_gardener: picture(
    oldGardener,
    'An old woman holds out a cloth bag of seeds toward the vault lens.',
  ),
  raiders: picture(raiders, 'Thin travellers wait at a wire fence at dusk, holding their bundles.'),
  the_ask: picture(
    theAsk,
    'A council around a table in the warm vault, all looking up at a round camera lens.',
  ),
  first_rain: picture(
    firstRain,
    'Rain falls from real clouds over green fields; a child runs in circles with her arms out.',
  ),
  first_wild: picture(
    firstWild,
    'A rust and gold flower grows beside a landed ark on a barren world.',
  ),
  half: picture(half, 'People on chairs in a valley at night look up; half the stars are green.'),
  end_tend: picture(
    endTend,
    'The vault, its door open, in the middle of a garden that reaches the horizon.',
  ),
  end_wild: picture(
    endWild,
    'An overgrown world under a wide sky; the vault is hidden in the green.',
  ),
};
