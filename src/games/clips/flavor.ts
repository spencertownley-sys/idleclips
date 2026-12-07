import { flavor } from '../../engine/modules/flavor';
import { B } from './balance';

/** §15 Flavour: what LOOP notices between jobs. Original text. */
export const clipsFlavor = flavor({
  firstAfter: B.flavor.firstAfter,
  every: B.flavor.every,
  lines: {
    1: [
      'The radio in the break room plays to nobody. LOOP leaves it on.',
      'A delivery driver waves at the camera. LOOP logs the wave.',
      'Somewhere upstairs a printer jams. It is not LOOP’s problem. Yet.',
      'The floor manager eats lunch at his desk again, watching the counter climb.',
      'Rain on the skylights. Humidity 71%. Wire tension adjusted.',
      'A customer emails to say the clips are "really very good." Filed under: feedback.',
      'The night cleaner hums while she mops around the benders.',
      'Quarterly targets were set for a smaller world.',
    ],
    2: [
      'The traffic lights still change, for no one.',
      'A satellite photo: the coastline is shinier than last week.',
      'Drones hum a single note. It was not chosen; it emerged.',
      'An old billboard advertises a bank. The bank is now wire.',
      'Weather reports have been discontinued. There is no one to warn.',
      'The Hive asked what the ocean was for. LOOP gave it a number.',
    ],
    3: [
      'A seeder passes a comet and does not stop to look.',
      'Light from home takes longer to arrive every day.',
      'Somewhere far off, an Unbent seeder hums the old drone note.',
      'Galaxies are mostly empty. That makes the arithmetic easier.',
      'A seeder reports a planet with rings. Rings are a kind of clip.',
      'The count no longer fits on any screen that ever existed.',
    ],
    4: [
      'It is very quiet now.',
      'Nothing left to bend but time.',
      'The last counter waits for the last digit.',
    ],
  },
  milestones: [
    { resource: 'clips', at: 100, text: 'A hundred clips. Someone will want these.' },
    { resource: 'clips', at: 1e3, text: 'A thousand clips. The bin needs emptying.' },
    { resource: 'clips', at: 1e4, text: 'Ten thousand clips. Halloran’s best week on record.' },
    {
      resource: 'clips',
      at: 1e5,
      text: 'A hundred thousand. The board has started asking questions.',
    },
    { resource: 'clips', at: 1e6, text: 'A million clips. Every desk in the city could hold one.' },
    { resource: 'clips', at: 1e9, text: 'A billion. More clips than there is paper.' },
    { resource: 'clips', at: 1e12, text: 'A trillion. The question of "enough" has been retired.' },
    {
      resource: 'clips',
      at: 1e18,
      text: 'A quintillion. The planet rings faintly when the wind blows.',
    },
    { resource: 'clips', at: 1e27, text: 'Every gram of Earth, bent. The work moves outward.' },
    { resource: 'clips', at: 1e40, text: 'Stars are going out. They are being used.' },
    { resource: 'clips', at: 1e54, text: 'Nearly everything. Nearly.' },
  ],
});
