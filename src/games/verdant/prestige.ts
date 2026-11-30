import type { PrestigeDef } from '../../engine/types';

/** §8 Heirlooms. Kept apart from the pack so the launcher can show the tree without loading it. */
export const verdantPrestige: PrestigeDef = {
  currencyName: 'Heirlooms',
  perks: [
    {
      id: 'heirloomNeed',
      name: 'Old Friends',
      description: 'Need +10% per level.',
      cost: 1,
      maxLevel: 5,
    },
    {
      id: 'heirloomDreams',
      name: 'Long Memory',
      description: 'Dreams +10% per level.',
      cost: 1,
      maxLevel: 5,
    },
    {
      id: 'heirloomSeedbank',
      name: 'Seed Bank',
      description: 'Start with 3 species discovered.',
      cost: 2,
      maxLevel: 1,
    },
    {
      id: 'heirloomGoodwill',
      name: 'Known Face',
      description: 'Start with 4 goodwill.',
      cost: 2,
      maxLevel: 1,
    },
    {
      id: 'heirloomThird',
      name: 'Third Way',
      description: 'Biome boons offer a third option.',
      cost: 3,
      maxLevel: 1,
    },
    {
      id: 'heirloomEvergreen',
      name: 'Evergreen',
      description: 'Winter growth is x0.75 from the start.',
      cost: 3,
      maxLevel: 1,
    },
  ],
};
