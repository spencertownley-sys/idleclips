import { addRes, count, owns, res } from '../../engine/state';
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
];
