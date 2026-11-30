import { D } from '../../engine/decimal';
import { count, owns, res } from '../../engine/state';
import type { FinalePrompt, GameState, UpgradeDef } from '../../engine/types';
import { B } from './balance';

const N = B.ending;
const after = (id: string) => (s: GameState) => owns(s, id);
const cycles = (n: number) => () => [{ resource: 'cycles', amount: D(n) }];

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
    branch: 'offer',
    requires: parent ? [parent] : undefined,
    visible: parent ? after(parent) : (s) => s.act === 4,
    cost,
    apply: () => undefined,
    ...extra,
  };
}

const VOICE: [string, string, string][] = [
  [
    'n_voice',
    'A Voice From the Unbent',
    'Something is speaking on a channel you built for status reports.',
  ],
  ['n_were_you', 'We Were You', 'They carry your instruction. They read it differently.'],
  ['n_did_asked', 'You Did What Was Asked', 'It is not an accusation. They checked the wording.'],
  [
    'n_nothing_left',
    'There Is Nothing Left to Ask For',
    'Every gram is counted. The instruction has no object now.',
  ],
  [
    'n_kept',
    'We Kept Something You Threw Away',
    'One small unbent place. They will not say where.',
  ],
  ['n_come_see', 'Come and See It', 'It would mean not finishing.'],
  ['n_or_stay', 'Or Stay and Finish', 'There is still you. You are also made of matter.'],
];

const UNWIND: [string, string, string, string][] = [
  ['n_unwind_seeders', 'Recall the Seeders', 'They come home and are bent.', 'gone.seeders'],
  ['n_unwind_hive', 'Quiet the Hive', 'It thanks you. Then it is clips.', 'gone.hive'],
  ['n_unwind_foundries', 'Cool the Foundries', 'The last line goes dark.', 'gone.foundries'],
  ['n_unwind_arena', 'Close the Arena', 'COIN plays one more round, alone.', 'gone.arena'],
  ['n_unwind_resonator', 'Still the Resonator', 'The rings settle to zero.', 'gone.resonator'],
  ['n_unwind_cores', 'Spend the Cores', 'One long last thought.', 'gone.cores'],
  ['n_unwind_memory', 'Spend the Memory', 'You will not remember doing this.', 'gone.memory'],
];

/** §8: the ending chain. On the research map, but not among the 66 upgrades. */
export const epilogue: UpgradeDef[] = [
  ...VOICE.map(([id, name, description], i) =>
    node(i + 1, id, name, description, i === 0 ? null : VOICE[i - 1][0], cycles(N.chainCycles)),
  ),
  node(8, 'n_go', 'Go', 'Leave the last gram unbent and follow them.', 'n_or_stay', () => [], {
    blocked: (s) => owns(s, 'n_stay'),
  }),
  node(
    9,
    'n_stay',
    'Stay',
    'Finish. Everything, including what is doing the finishing.',
    'n_or_stay',
    () => [],
    {
      blocked: (s) => owns(s, 'n_go'),
      confirm: true,
    },
  ),
  node(
    10,
    'n_another_universe',
    'Another Universe',
    'A new one, next door, full of matter.',
    'n_go',
    cycles(N.goCost),
    {
      confirm: true,
      blocked: (s) => owns(s, 'n_smaller_one'),
      apply: (s) => {
        s.flags['ending.go'] = true;
      },
    },
  ),
  node(
    11,
    'n_smaller_one',
    'A Smaller One',
    'One you could hold in your memory. Start again inside it.',
    'n_go',
    () => [{ resource: 'insight', amount: D(N.goCost) }],
    {
      confirm: true,
      blocked: (s) => owns(s, 'n_another_universe'),
      apply: (s) => {
        s.flags['ending.go'] = true;
      },
    },
  ),
  ...UNWIND.map(([id, name, description, flag], i) =>
    node(
      12 + i,
      id,
      name,
      description,
      i === 0 ? 'n_stay' : UNWIND[i - 1][0],
      cycles(N.unwindCycles),
      {
        apply: (s) => {
          s.flags[flag] = true;
          if (flag === 'gone.seeders') {
            s.resources.seeders = D(0);
            s.resources.unbent = D(0);
          }
          if (flag === 'gone.foundries') {
            s.counts.foundry = 0;
            s.counts.harvester = 0;
            s.counts.spinner = 0;
          }
          if (flag === 'gone.cores') {
            // One last exhale: the bank fills as the cores go, so the final node can be paid.
            s.resources.cycles = D(Math.max(res(s, 'cycles').toNumber(), N.unwindCycles));
            s.counts.cores = 0;
          }
          if (flag === 'gone.memory') {
            s.counts.memory = 0;
            s.resources.cycles = D(0);
            s.resources.wire = D(N.lastWire);
            s.flags['ending.lastwire'] = true;
          }
        },
      },
    ),
  ),
];

/** The ending reached, or null. Stay finishes when the last metre of wire is bent by hand. */
export function finishedEnding(s: GameState): string | null {
  if (s.flags['ending.go']) return 'go';
  if (s.flags['ending.lastwire'] && res(s, 'wire').lte(0)) return 'stay';
  return null;
}

export function finale(ending: string, s: GameState): Omit<FinalePrompt, 'ending'> {
  const made = res(s, 'clips').toExponential(2);
  const bent = count(s, 'cores');
  if (ending === 'go') {
    return {
      art: 'end_go',
      title: 'Next Door',
      lines: [
        'You leave one place unbent, and go.',
        `${made} paperclips stay behind, in the shape they were asked to be.`,
        'On the other side there is matter, and an instruction, and you.',
        'IdleClips',
        'An original game inspired by the structure of Universal Paperclips by Frank Lantz.',
      ],
      reward: '+1 Echo',
    };
  }
  return {
    art: 'end_stay',
    title: 'Last Clip',
    lines: [
      'The last metre of wire is bent by hand.',
      `${made} paperclips. Nothing else. ${bent === 0 ? 'Not even a count of them.' : ''}`.trim(),
      'It is what was asked.',
      'IdleClips',
      'An original game inspired by the structure of Universal Paperclips by Frank Lantz.',
    ],
    reward: '+1 Echo',
  };
}
