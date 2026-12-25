import { advisor, type TipDef } from '../../engine/modules/advisor';
import type { ProbesSlice } from '../../engine/modules/probes';
import { count, owns, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import {
  B,
  capacityPerMemory,
  drones,
  powerDemand,
  powerSupply,
  salesPerSecond,
  unspentTrust,
} from './balance';
import { currentDemand } from './systems/sales';
import { seeders } from './world';

const A = B.advice;

const probes = (s: GameState) => s.systems.probes as ProbesSlice | undefined;
const points = (s: GameState, id: string) => probes(s)?.points[id] ?? 0;
const unspentPoints = (s: GameState) =>
  seeders.trust(s) - Object.values(probes(s)?.points ?? {}).reduce((a, b) => a + b, 0);
const flying = (s: GameState) => res(s, 'seeders').gte(1);

export const clipsTips: TipDef[] = [
  {
    id: 'wire',
    acts: [1],
    tone: 'warn',
    when: (s) => res(s, 'wire').lt(1) && count(s, 'spool') + count(s, 'autobender') > 0,
    text: 'You are out of wire, so nothing gets made. Buy a spool in the Wire box.',
  },
  {
    id: 'trust',
    acts: [1],
    tone: 'info',
    when: (s) => res(s, 'trust').gte(1) && unspentTrust(s) >= 1,
    text: 'You have trust to spend. In Compute, add a Core (cycles refill faster) or a Memory (hold more).',
  },
  {
    id: 'glut',
    acts: [1],
    tone: 'info',
    when: (s) => {
      const stock = res(s, 'stock').toNumber();
      return stock > A.glutStock && stock > A.glutSeconds * salesPerSecond(currentDemand(s));
    },
    text: 'Clips are piling up unsold. Lower the price in the Sales box.',
  },
  {
    id: 'cycles',
    acts: [1],
    tone: 'info',
    when: (s) =>
      count(s, 'memory') > 0 &&
      !owns(s, 'u_dreaming') &&
      res(s, 'cycles').gte(count(s, 'memory') * capacityPerMemory(s)),
    text: 'Your cycles are full. Spend them in Research, or they stop building up.',
  },
  {
    id: 'power',
    acts: [2],
    tone: 'warn',
    when: (s) => powerDemand(s) > powerSupply(s) && res(s, 'charge').lt(1),
    text: 'Not enough power, so everything is slow. Buy a Sun lattice.',
  },
  {
    id: 'harvesters',
    acts: [2],
    tone: 'info',
    when: (s) => count(s, 'harvester') < 1,
    text: 'Buy Harvester drones. They turn matter into ore, the first step of the chain.',
  },
  {
    id: 'spinners',
    acts: [2],
    tone: 'info',
    when: (s) => count(s, 'spinner') < 1 && res(s, 'ore').gte(1) && owns(s, 'u_matter_wire'),
    text: 'Ore is piling up. Buy Spinner drones to turn it into wire.',
  },
  {
    id: 'foundries',
    acts: [2],
    tone: 'info',
    when: (s) => count(s, 'foundry') < 1 && res(s, 'wire').gte(1) && drones(s) > 0,
    text: 'Wire is piling up. Buy a Foundry to turn it into clips.',
  },
  {
    id: 'shielding',
    acts: [3],
    tone: 'warn',
    when: (s) => seeders.trust(s) > 0 && points(s, 'shielding') < 1,
    text: 'With no Shielding, seeders die almost at once. Add a point to Shielding.',
  },
  {
    id: 'replication',
    acts: [3],
    tone: 'warn',
    when: (s) => seeders.trust(s) > 1 && points(s, 'replication') < 1,
    text: 'Without Replication your fleet only shrinks. Add a point to Replication.',
  },
  {
    id: 'explore',
    acts: [3],
    tone: 'warn',
    when: (s) => seeders.trust(s) > 3 && (points(s, 'speed') < 1 || points(s, 'survey') < 1),
    text: 'Nothing is being explored. Put at least 1 point in both Speed and Survey.',
  },
  {
    id: 'launch',
    acts: [3],
    tone: 'warn',
    when: (s) => !flying(s) && unspentPoints(s) < 1 && seeders.trust(s) > 0,
    text: 'No seeders are out there. Press Launch a seeder.',
  },
  {
    id: 'unbent',
    acts: [3],
    tone: 'warn',
    when: (s) =>
      res(s, 'unbent').gte(B.dark.battle.minUnbent + 1) &&
      res(s, 'unbent').gte(res(s, 'seeders').mul(A.unbentShare)) &&
      points(s, 'arms') < 2,
    text: 'The Unbent are gaining. Move points into Arms, or buy a Picket line.',
  },
  {
    id: 'points',
    acts: [3],
    tone: 'info',
    when: (s) => unspentPoints(s) > 0,
    text: 'You have unused design points. Add them with + on the seeder designer.',
  },
  {
    id: 'design',
    acts: [3],
    tone: 'info',
    when: (s) => seeders.trust(s) < A.startDesign,
    text: 'Buy Seeder trust to get design points, then spread them: Shielding and Replication first.',
  },
];

export const clipsAdvisor = advisor({ tips: clipsTips });

/** Shown when each act starts: what the level is about, and how to win it. */
export const BRIEFS: Record<string, string> = {
  'brief.1':
    'The Shop. Bend and sell clips, then let machines do it. Keep wire in stock and set a price that sells. Trust makes your mind bigger; research ends the act.',
  'brief.2':
    'The Planet. No more money: clips buy everything. Harvesters make ore, Spinners make wire, Foundries make clips, and Sun lattices power them. Use up the planet to move on.',
  'brief.3':
    'The Dark. Seeders explore space for you. Buy Seeder trust, then spend the points: Shielding keeps them alive, Replication multiplies them, Speed and Survey find matter. Some break away as the Unbent; Arms and Picket lines deal with them.',
};
