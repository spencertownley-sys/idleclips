import type { PrestigeDef } from '../../engine/types';

/** §8 Echoes. Kept apart from the pack so the launcher can show the tree without loading it. */
export const clipsPrestige: PrestigeDef = {
  currencyName: 'Echoes',
  perks: [
    {
      id: 'echoDemand',
      name: 'Familiar Shape',
      description: 'Demand +10% per level.',
      cost: 1,
      maxLevel: 5,
    },
    {
      id: 'echoInsight',
      name: 'Old Thoughts',
      description: 'Insight +10% per level.',
      cost: 1,
      maxLevel: 5,
    },
    {
      id: 'echoHead',
      name: 'Head Start',
      description: 'Start with 3 AutoBenders and $50.',
      cost: 2,
      maxLevel: 1,
    },
    {
      id: 'echoTrust',
      name: 'Good Reference',
      description: 'Start with 4 trust.',
      cost: 2,
      maxLevel: 1,
    },
    {
      id: 'echoFourth',
      name: 'Fourth Option',
      description: 'Directives offer a fourth option, drawn from the other tiers.',
      cost: 3,
      maxLevel: 1,
    },
    {
      id: 'echoSight',
      name: 'Second Sight',
      description: 'The research map shows locked nodes two steps ahead.',
      cost: 3,
      maxLevel: 1,
    },
  ],
};
