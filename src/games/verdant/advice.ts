import { advisor, type TipDef } from '../../engine/modules/advisor';
import { count, res } from '../../engine/state';
import { capacityPerRing, unspentGoodwill } from './balance';

export const verdantTips: TipDef[] = [
  {
    id: 'water',
    acts: [1],
    tone: 'warn',
    when: (s) => res(s, 'water').lt(1) && count(s, 'rack') > 0,
    text: 'You are out of water, so the racks have stopped. Buy a water run.',
  },
  {
    id: 'goodwill',
    acts: [1],
    tone: 'info',
    when: (s) => res(s, 'goodwill').gte(1) && unspentGoodwill(s) >= 1,
    text: 'You have goodwill to spend. Grow a Root (sap refills faster) or a Ring (hold more).',
  },
  {
    id: 'sap',
    acts: [1],
    tone: 'info',
    when: (s) =>
      count(s, 'rings') > 0 &&
      !s.upgrades.v_dreaming &&
      res(s, 'sap').gte(count(s, 'rings') * capacityPerRing(s)),
    text: 'Your sap is full. Spend it in Research, or it stops building up.',
  },
];

export const verdantAdvisor = advisor({ tips: verdantTips });
