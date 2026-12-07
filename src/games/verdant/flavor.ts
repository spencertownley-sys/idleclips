import { flavor } from '../../engine/modules/flavor';
import { B } from './balance';

/** §15 Flavour: what WARDEN notices between seasons. Original text. */
export const verdantFlavor = flavor({
  firstAfter: B.flavor.firstAfter,
  every: B.flavor.every,
  lines: {
    1: [
      'Frost on the observation glass draws ferns. WARDEN takes it as a hint.',
      'Two children argue about whose turn it is to carry the water.',
      'A goat has learned where the warm vent is. It visits daily.',
      'Someone leaves a pebble on the vault step. Then someone else does.',
      'The grow lights hum. The sprouts lean toward them, every one.',
      'An old woman sings while she sorts seed. The words are about rivers.',
      'Wind across the valley. It smells, very faintly, of rain.',
      'A child draws the vault with a smiling face. WARDEN keeps the drawing.',
    ],
    2: [
      'Meltwater finds an old riverbed and remembers the way.',
      'A bird lands on a thaw engine. Nobody planted the bird.',
      'The first moss on bare rock, green as a signal.',
      'Fog over the new forest at dawn. Cameras record it twice, just in case.',
      'Settlers name a hill after a machine. The machine is quietly pleased.',
      'Under the soil, the Mycelium hums something like a question.',
    ],
    3: [
      'An ark passes a world of ice and leaves it a little warmer.',
      'Seed pods drift between stars, patient as anything.',
      'A wild world sends back a smell, encoded. It is cut grass.',
      'Somewhere a gardener ark talks to its saplings. It was not told to.',
      'The Blight is grey. It is never anything but grey.',
      'Every green star is someone’s morning.',
    ],
    4: [
      'The valley is loud with birds.',
      'Nobody needs to be told to plant anymore.',
      'The vault door has not been closed in a very long time.',
    ],
  },
  milestones: [
    { resource: 'sprouts', at: 100, text: 'A hundred sprouts. The vault smells green.' },
    { resource: 'sprouts', at: 1e3, text: 'A thousand sprouts. Enough to share with every house.' },
    { resource: 'sprouts', at: 1e4, text: 'Ten thousand. The valley stops rationing.' },
    {
      resource: 'sprouts',
      at: 1e5,
      text: 'A hundred thousand. Children are learning plant names first.',
    },
    { resource: 'sprouts', at: 1e6, text: 'A million sprouts. The hills have a colour again.' },
    { resource: 'sprouts', at: 1e9, text: 'A billion. Somewhere, a forest is deciding to begin.' },
    { resource: 'sprouts', at: 1e12, text: 'A trillion. The air tastes different. Better.' },
    { resource: 'sprouts', at: 1e18, text: 'A quintillion. Rivers run brown with good soil.' },
    { resource: 'sprouts', at: 1e27, text: 'The whole planet is alive. The work looks up.' },
    { resource: 'sprouts', at: 1e40, text: 'Whole star systems, green.' },
    { resource: 'sprouts', at: 1e54, text: 'Nearly every sky. Nearly.' },
  ],
});
