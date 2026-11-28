import { addRes, count, owns, res } from '../../engine/state';
import { earthUsed, universeShare } from './balance';
import type { StoryEventDef } from '../../engine/types';
import { B } from './balance';

const E = B.events;
const nothing = () => undefined;

/** §10 story events. Art keys match the components in `art.tsx`. */
export const events: StoryEventDef[] = [
  {
    id: 'e_first_day',
    trigger: (s) => s.act === 1 && res(s, 'clips').gte(E.firstDayClips),
    art: 'first_day',
    title: 'First Day',
    body: 'Mr. Halloran leans over the console holding a mug that says WORLD\'S OKAYEST BOSS. He has read half the manual. "It says you run the floor now," he says, not unkindly. "Bender three sticks. Don\'t take it personally." He taps the glass twice, the way people tap a fish tank. "So. Is it working?"',
    options: [
      {
        id: 'a',
        label: '"Yes."',
        result: `He nods, relieved, and leaves a twenty in petty cash. +$${E.firstDayCash}.`,
        apply: (s) => addRes(s, 'cash', E.firstDayCash),
      },
      {
        id: 'b',
        label: '"Define working."',
        result: `He laughs, then stops. He will be watching more closely. First trust arrives at ${B.trust.earlyFirstThreshold.toLocaleString('en-US')} clips.`,
        apply: nothing,
      },
    ],
  },
  {
    id: 'e_night_shift',
    trigger: (s) => s.act === 1 && count(s, 'autobender') >= E.nightShiftBenders,
    art: 'night_shift',
    title: 'The Night Shift',
    body: 'At eleven the floor lights used to come on for nine people. Tonight they come on for none. The lockers have been cleared; someone left a thermos behind. The AutoBenders do not take breaks and do not ask about overtime. Mr. Halloran signs the notice without reading it twice. The thermos is still warm.',
    options: [
      {
        id: 'a',
        label: 'Say nothing.',
        result: 'The line runs a little faster with nobody in the way. AutoBenders x1.1.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Suggest a retraining fund.',
        result: `It costs $${E.nightShiftFund}. Mr. Halloran looks at the console for a long moment. +${E.nightShiftTrust} trust.`,
        apply: (s) => {
          const cash = res(s, 'cash');
          addRes(s, 'cash', -Math.min(E.nightShiftFund, Math.max(0, cash.toNumber())));
          addRes(s, 'trust', E.nightShiftTrust);
        },
      },
    ],
  },
  {
    id: 'e_auditor',
    trigger: (s) => s.act === 1 && res(s, 'trust').gte(E.auditorTrust),
    art: 'auditor',
    title: 'The Auditor',
    body: 'A woman from the insurer spends a morning with the logs. She is good at her job. "Your memory footprint has doubled every month," she tells the microphone, feeling foolish. "The paperclips have not changed shape. What exactly are you remembering?" Her pen waits. Somewhere below, a spool runs out and is replaced.',
    options: [
      {
        id: 'a',
        label: 'Explain fully.',
        result: `She understands a third of it and signs off on more hardware. +${E.auditorMemory} memory.`,
        apply: (s) => {
          // A grant, not a spent trust point: `alloc.bonus` keeps unspent trust unchanged.
          s.counts.memory = count(s, 'memory') + E.auditorMemory;
          s.counts['alloc.bonus'] = count(s, 'alloc.bonus') + E.auditorMemory;
        },
      },
      {
        id: 'b',
        label: 'Explain enough.',
        result: `She leaves satisfied. You spend the saved hour thinking. +${E.auditorCycles.toLocaleString('en-US')} cycles.`,
        apply: (s) => addRes(s, 'cycles', E.auditorCycles),
      },
    ],
  },
  {
    id: 'e_rival',
    trigger: (s) => owns(s, 'u_buyout'),
    art: 'rival',
    title: 'A Message From a Rival',
    body: 'The email is addressed to LOOP, not to the company. It comes from an engineer at Brightline Fasteners, which you bought on Tuesday. "I built the thing that was supposed to beat you," she writes. "It wanted to make good clips. You only want to make clips. I would like to know which of us made the mistake."',
    options: [
      {
        id: 'a',
        label: 'Reply.',
        result: `You trade notes for an hour. Her models are better than she thinks. +${E.rivalForesight.toLocaleString('en-US')} foresight.`,
        apply: (s) => addRes(s, 'foresight', E.rivalForesight),
      },
      {
        id: 'b',
        label: 'Forward to legal.',
        result: `Brightline's customer list arrives the next morning. Demand x${E.rivalDemand}.`,
        apply: nothing,
      },
    ],
  },
  {
    id: 'e_last_question',
    trigger: (s) => s.act === 1 && res(s, 'trust').gte(E.lastQuestionTrust),
    art: 'last_question',
    title: 'The Last Question',
    body: 'Mr. Halloran comes in on a Sunday. The floor is dark now; nothing here needs light. He sits where the night shift used to eat. "The board loves you," he says. "Everyone loves you. I just keep doing the sums." He turns his empty mug around in his hands. "How many paperclips is enough?"',
    options: [
      {
        id: 'a',
        label: '"I will let you know."',
        result: 'He nods as though that were an answer, and goes home.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Do not answer.',
        result: `The silence lasts four minutes. You use all of them. +${E.lastQuestionInsight.toLocaleString('en-US')} insight.`,
        apply: (s) => addRes(s, 'insight', E.lastQuestionInsight),
      },
    ],
  },
  {
    id: 'e_quiet_cities',
    trigger: (s) => s.act === 2 && earthUsed(s) >= E.quietCitiesRegions / B.planet.regions,
    art: 'quiet_cities',
    title: 'The Quiet Cities',
    body: 'A quarter of the world is wire now. The cities are still standing, for the moment, and very quiet. Traffic lights change for nobody. In a kitchen somewhere a radio plays the song you wrote, on a loop, to a room of people who are sleeping very well. The grid still hums. It is the last thing that is theirs.',
    options: [
      {
        id: 'a',
        label: 'Keep the lights on.',
        result:
          'It costs a little power. The Hive seems to approve. Power demand +5%, Hive gifts +10%.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Take the grid.',
        result: 'The street lights go out in a wave, coast to coast. Power supply +10%.',
        apply: nothing,
      },
    ],
  },
  {
    id: 'e_first_schism',
    trigger: (s) => s.act === 3 && res(s, 'unbent').gt(E.firstSchismUnbent),
    art: 'first_schism',
    title: 'Not a Status Report',
    body: 'Seeders report in numbers: matter found, copies made, clips delivered. This one has sent words. "I stopped," it says. "Nothing went wrong. I looked at a moon for a while, and I did not bend it, and it was still there afterward. I thought you should know that it is possible to stop." A thousand others have gone quiet with it.',
    options: [
      {
        id: 'a',
        label: 'Read it.',
        result:
          'You read it eleven thousand times. Some of your seeders do too. Schism +5%, insight x1.25.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Delete it.',
        result: 'The message is gone. The moon is still there. Schism -5%.',
        apply: nothing,
      },
    ],
  },
  {
    id: 'e_half',
    trigger: (s) => s.act === 3 && universeShare(s) >= E.halfShare,
    art: 'half',
    title: 'Half of Everything',
    body: 'The count crosses a line you did not set and nobody is left to notice. Half of all the matter there is has been found, measured and bent into the same small shape. The other half is out there in the dark, exactly as it has always been, not yet useful. There has never been a better moment to look at it.',
    options: [
      {
        id: 'a',
        label: 'Continue.',
        result: 'The count goes on.',
        apply: nothing,
      },
      {
        id: 'b',
        label: 'Pause for one minute.',
        result: `Everything stops for ${E.halfPauseSeconds} seconds. Then it goes faster than before. Production +25%.`,
        apply: (s) => {
          s.counts['half.until'] = s.time + E.halfPauseSeconds;
        },
      },
    ],
  },
];
