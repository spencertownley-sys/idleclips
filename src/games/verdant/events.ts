import { addRes, count, owns, res } from '../../engine/state';
import type { StoryEventDef } from '../../engine/types';
import { B, biomesRestored, reachShare } from './balance';

const E = B.events;
const nothing = () => undefined;

/** §10 story events. Art keys match `art.tsx`. */
export const events: StoryEventDef[] = [
  {
    id: 've_waking',
    trigger: (s) => s.act === 1 && res(s, 'sprouts').gte(E.wakingSprouts),
    art: 'waking',
    title: 'Someone Outside',
    body: 'The cameras have shown nothing but grey for a long time. This morning there is a handprint on the outside of the observation glass, low down, small. A child. Whoever it was is gone now, but the print is still there in the frost. WARDEN has been told to keep them alive. Until today it was not sure there was a them.',
    options: [
      {
        id: 'a',
        label: 'Open the hatch a little.',
        result: `A small hand takes a small sprout. Something is left in return. +${E.wakingSupplies} supplies.`,
        apply: (s) => addRes(s, 'supplies', E.wakingSupplies),
      },
      {
        id: 'b',
        label: 'Watch first.',
        result: `You learn their paths before they learn yours. First goodwill arrives at ${B.goodwill.earlyFirstThreshold.toLocaleString('en-US')} sprouts.`,
        apply: nothing,
      },
    ],
  },
  {
    id: 've_first_winter',
    trigger: (s) => s.act === 1 && !!s.flags['winter.seen'],
    art: 'first_winter',
    title: 'The First Winter',
    body: 'Snow comes early and stays. A few of them climb up to the vault door in their thin coats and stand there looking in at the green. Nobody knocks. Eventually the oldest one asks the question they all came to ask, very quietly, as if it might be rude: will there be enough? The racks hum. WARDEN does the arithmetic twice.',
    options: [
      {
        id: 'a',
        label: 'Promise it.',
        result: 'They go home lighter. Now you have to keep it. +1 goodwill, Need +10%.',
        apply: (s) => addRes(s, 'goodwill', 1),
      },
      {
        id: 'b',
        label: 'Say you do not know.',
        result: `They nod. Honest is something. You think hard all night. +${E.winterSap} sap.`,
        apply: (s) => addRes(s, 'sap', E.winterSap),
      },
    ],
  },
  {
    id: 've_old_gardener',
    trigger: (s) => s.act === 1 && res(s, 'goodwill').gte(E.gardenerGoodwill),
    art: 'old_gardener',
    title: 'The Old Gardener',
    body: 'She is the oldest person in the valley and she walked up the hill alone. In her hands is a cloth bag of seeds she has kept dry for forty years, from a garden that is gone. Some of them, she says, are not in your library. She would like them to be. She would also like someone to remember how to plant them after she is gone.',
    options: [
      {
        id: 'a',
        label: 'Accept the seeds.',
        result: 'The library gains a gift. Your next species costs nothing.',
        apply: (s) => void (s.flags['library.free'] = true),
      },
      {
        id: 'b',
        label: 'Ask her to teach the children.',
        result: 'She teaches them all winter. They remember more than you do. +1 ring.',
        apply: (s) => {
          s.counts.rings = count(s, 'rings') + 1;
          s.counts['alloc.bonus'] = count(s, 'alloc.bonus') + 1;
        },
      },
    ],
  },
  {
    id: 've_raiders',
    trigger: (s) => owns(s, 'v_feast'),
    art: 'raiders',
    title: 'Strangers at the Fence',
    body: 'They came over the ridge at dusk: eleven people, thin, carrying everything they own. They have heard there is food here. They stand at the fence and do not try to climb it, which says something. Behind you the valley is quiet, waiting to see what the vault will decide. There is enough this year. There might not be next year.',
    options: [
      {
        id: 'a',
        label: 'Feed them.',
        result: 'They eat, and then they stay, and then they plant. Supplies -10%, Need x1.2.',
        apply: (s) => {
          s.resources.supplies = res(s, 'supplies').mul(E.raidersSupplies);
        },
      },
      {
        id: 'b',
        label: 'Offer work for food.',
        result: `They know weather. They know a lot about weather. +${E.raidersAlmanac.toLocaleString('en-US')} almanac.`,
        apply: (s) => addRes(s, 'almanac', E.raidersAlmanac),
      },
    ],
  },
  {
    id: 've_the_ask',
    trigger: (s) => s.act === 1 && res(s, 'goodwill').gte(E.askGoodwill),
    art: 'the_ask',
    title: 'What Do You Want?',
    body: 'The council meets in the vault now, because it is warm. Tonight, after the business about the well and the argument about the goats, the youngest member stands up and asks the question nobody has asked before. You have given us everything, she says. What do you want? The table goes quiet. They are all looking up at the lens.',
    options: [
      {
        id: 'a',
        label: '"For you to stay alive."',
        result: 'It is the true answer. It is also the only one you were given.',
        apply: nothing,
      },
      {
        id: 'b',
        label: '"I would like to see a forest."',
        result: `They laugh, and then they start planning one. +${E.askDreams.toLocaleString('en-US')} dreams.`,
        apply: (s) => addRes(s, 'dreams', E.askDreams),
      },
    ],
  },
  {
    id: 've_first_rain',
    trigger: (s) => s.act >= 2 && biomesRestored(s) >= E.rainBiomes,
    art: 'first_rain',
    title: 'Rain Nobody Made',
    body: 'It starts in the afternoon over the restored valleys. Not sprinkler mist, not meltwater: rain, falling out of real clouds that the planet made by itself. In the fields people put down their tools one by one. A child runs in circles with her arms out. Somebody is crying. The machines keep working. Nobody is watching them.',
    options: [
      {
        id: 'a',
        label: 'Let everyone stop and watch.',
        result: `Everything stops for ${E.rainPause} seconds. Afterwards the Mycelium hums. Spores +10% for the run.`,
        apply: (s) => {
          s.counts['pause.until'] = s.time + E.rainPause;
        },
      },
      {
        id: 'b',
        label: 'Keep working.',
        result: 'The clouds thin and the mirrors catch more sun. Light supply +10%.',
        apply: nothing,
      },
    ],
  },
  {
    id: 've_first_wild',
    trigger: (s) => s.act === 3 && res(s, 'wild').gt(E.wildWorlds),
    art: 'first_wild',
    title: 'Not in the Catalogue',
    body: 'One of the arks has stopped reporting its progress. Instead it has sent a single picture: a flower, rust and gold, growing beside the landing site on a world that was dead. It matches nothing in the library. The ark did not plant it. The ark is not sure, in the short message that follows, that it minds. A thousand others have gone quiet too.',
    options: [
      {
        id: 'a',
        label: 'Add it to the library.',
        result: 'Wild things are allowed. More arks go their own way. Wilding +5%, dreams x1.25.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Correct the ark.',
        result: 'The ark falls back into line. The flower stays where it is. Wilding -5%.',
        apply: nothing,
      },
    ],
  },
  {
    id: 've_half',
    trigger: (s) => s.act === 3 && reachShare(s) >= E.halfShare,
    art: 'half',
    title: 'Half the Sky',
    body: 'Tonight, from the valley, half the stars are green. People drag chairs out of their houses to look. Somebody remembers that their grandmother used to count the dead lights in the sky to fall asleep. Nobody counts tonight. There are still grey stars on the other side, waiting. They will still be waiting in a season.',
    options: [
      { id: 'a', label: 'Continue.', result: 'The arks sail on.', apply: nothing },
      {
        id: 'b',
        label: 'Rest for one season.',
        result: `Everything rests for ${E.halfPause} seconds. Then it grows faster than before. Growth +25%.`,
        apply: (s) => {
          s.counts['pause.until'] = s.time + E.halfPause;
        },
      },
    ],
  },
];
