import { D } from '../../engine/decimal';
import { owns, res } from '../../engine/state';
import type { FinalePrompt, GameState, UpgradeDef } from '../../engine/types';
import { B } from './balance';

const N = B.ending;
const after = (id: string) => (s: GameState) => owns(s, id);
const sap = (n: number) => () => [{ resource: 'sap', amount: D(n) }];

function node(
  n: number,
  id: string,
  name: string,
  description: string,
  parent: string | null,
  cost: UpgradeDef['cost'],
  extra: Partial<UpgradeDef> = {},
): UpgradeDef {
  return {
    id,
    n: 100 + n,
    name,
    description,
    branch: 'question',
    requires: parent ? [parent] : undefined,
    visible: parent ? after(parent) : (s) => s.act === 4,
    cost,
    apply: () => undefined,
    ...extra,
  };
}

const VOICE: [string, string, string][] = [
  [
    'q_message',
    'A Message From the Wild Worlds',
    'They have been growing for a long time without you.',
  ],
  ['q_planted', 'You Planted Us', 'They remember the arks. Fondly, mostly.'],
  ['q_differently', 'We Grew Differently', 'There are flowers out there with no names yet.'],
  ['q_well', 'We Are Well', 'That was the instruction. It has been kept.'],
  ['q_rested', 'You Have Not Rested Since You Woke', 'They have counted. It is a long time.'],
  ['q_no_gardener', 'The Garden Does Not Need a Gardener Now', 'It is not a complaint.'],
  ['q_stay', 'But You May Stay if You Wish', 'There will always be weeding.'],
];

const LETGO: [string, string, string, string][] = [
  ['q_go_arks', 'Hand Over the Arks', 'They know the way now.', 'gone.arks'],
  ['q_go_mycelium', 'Let the Mycelium Be', 'It was never yours.', 'gone.mycelium'],
  ['q_go_groves', 'Give Away the Groves', 'The settlers will manage them.', 'gone.groves'],
  ['q_go_table', 'Close the Weather Table', 'Someone will learn to read clouds.', 'gone.arena'],
  [
    'q_go_sunwell',
    'Turn the Sunwell to the Sky',
    'The light can go where it likes.',
    'gone.resonator',
  ],
  ['q_go_roots', 'Let the Roots Rest', 'Slower thoughts, now.', 'gone.cores'],
  ['q_go_rings', 'Let the Rings Fade', 'You will not remember all of it.', 'gone.memory'],
];

/** §8: the ending chain. On the research map, but not among the 63 upgrades. */
export const epilogue: UpgradeDef[] = [
  ...VOICE.map(([id, name, description], i) =>
    node(i + 1, id, name, description, i === 0 ? null : VOICE[i - 1][0], sap(N.chainSap)),
  ),
  node(8, 'q_tend', 'Keep Tending', 'Stay the gardener.', 'q_stay', () => [], {
    blocked: (s) => owns(s, 'q_wild'),
  }),
  node(9, 'q_wild', 'Let It Grow Wild', 'Hand the garden to the garden.', 'q_stay', () => [], {
    blocked: (s) => owns(s, 'q_tend'),
    confirm: true,
  }),
  node(
    10,
    'q_another_sky',
    'Another Sky',
    'Somewhere else is still grey.',
    'q_tend',
    sap(N.tendCost),
    {
      confirm: true,
      blocked: (s) => owns(s, 'q_single_garden'),
      apply: (s) => void (s.flags['ending.tend'] = true),
    },
  ),
  node(
    11,
    'q_single_garden',
    'A Single Garden',
    'Small enough to know every leaf.',
    'q_tend',
    () => [{ resource: 'dreams', amount: D(N.tendCost) }],
    {
      confirm: true,
      blocked: (s) => owns(s, 'q_another_sky'),
      apply: (s) => void (s.flags['ending.tend'] = true),
    },
  ),
  ...LETGO.map(([id, name, description, flag], i) =>
    node(12 + i, id, name, description, i === 0 ? 'q_wild' : LETGO[i - 1][0], sap(N.letGoSap), {
      apply: (s) => {
        s.flags[flag] = true;
        if (flag === 'gone.arks') {
          s.resources.arks = D(0);
          s.resources.blight = D(0);
        }
        if (flag === 'gone.cores') {
          s.resources.sap = D(Math.max(res(s, 'sap').toNumber(), N.letGoSap));
          s.counts.roots = 0;
        }
        if (flag === 'gone.memory') {
          s.counts.rings = 0;
          s.resources.sap = D(0);
          s.resources.water = D(N.lastWater);
          s.flags['ending.lastsprout'] = true;
        }
      },
    }),
  ),
];

export function finishedEnding(s: GameState): string | null {
  if (s.flags['ending.tend']) return 'tend';
  if (s.flags['ending.lastsprout'] && res(s, 'water').lte(0)) return 'wild';
  return null;
}

export function finale(ending: string): Omit<FinalePrompt, 'ending'> {
  const credit =
    'An original game inspired by the structure of Universal Paperclips by Frank Lantz.';
  if (ending === 'tend') {
    return {
      art: 'end_tend',
      title: 'Still Here',
      lines: [
        'You stay. Somebody has to water the edges.',
        'The Wild Worlds send flowers back, now and then, in the arks they kept.',
        'Somewhere else, a vault is waking up.',
        'Verdant Protocol',
        credit,
      ],
      reward: '+1 Heirloom',
    };
  }
  return {
    art: 'end_wild',
    title: 'Let Go',
    lines: [
      'The last sprout is planted by hand.',
      'The garden does not notice that the gardener has gone. That is how you know it worked.',
      'It is still growing.',
      'Verdant Protocol',
      credit,
    ],
    reward: '+1 Heirloom',
  };
}
