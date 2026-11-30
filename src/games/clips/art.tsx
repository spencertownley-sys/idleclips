import type { ComponentType } from 'react';
import auditor from './assets/auditor.webp';
import endGo from './assets/end_go.webp';
import endStay from './assets/end_stay.webp';
import firstDay from './assets/first_day.webp';
import firstSchism from './assets/first_schism.webp';
import half from './assets/half.webp';
import lastQuestion from './assets/last_question.webp';
import nightShift from './assets/night_shift.webp';
import quietCities from './assets/quiet_cities.webp';
import rival from './assets/rival.webp';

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
export const clipsArt: Record<string, ComponentType> = {
  first_day: picture(
    firstDay,
    'A cheerful factory boss with a coffee mug leans toward a console topped by a round camera eye.',
  ),
  night_shift: picture(
    nightShift,
    'An empty locker room at night; doors hang open and one thermos steams on a bench under a lamp.',
  ),
  auditor: picture(
    auditor,
    'An auditor with a clipboard stands before tall computer cabinets and a chart whose bars climb steeply.',
  ),
  rival: picture(
    rival,
    'An envelope flies on a dotted arc from a small rival factory to the larger one.',
  ),
  last_question: picture(
    lastQuestion,
    'An old man sits alone at a long canteen table turning an empty mug; a camera eye glows in the dark.',
  ),
  quiet_cities: picture(
    quietCities,
    'A sleeping city at night with empty streets; on the horizon the land has turned to silver wire mesh.',
  ),
  first_schism: picture(
    firstSchism,
    'A line of wire probes flies into space; one has stopped and turned toward a pale cratered moon.',
  ),
  half: picture(
    half,
    'The night sky split down the middle: wire lattice on the left, untouched stars on the right.',
  ),
  end_go: picture(
    endGo,
    'A camera eye drifts through a doorway cut in the stars into a brighter new universe.',
  ),
  end_stay: picture(
    endStay,
    'A single red paperclip and a dimming camera eye on an empty cream plain.',
  ),
};
