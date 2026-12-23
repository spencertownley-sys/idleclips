import { D, Decimal } from '../../engine/decimal';
import { res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { B } from './balance';
import { refundMachines } from './buildings';

/**
 * Act transitions, one function each so a save never sits halfway through one.
 *
 * Open the Doors: trade ends and the settlers move in. Goodwill and racks reset; every sprout
 * ever grown becomes biomass, and the planet's ice is ready to thaw.
 */
export function enterAct2(s: GameState): void {
  s.act = 2;
  s.resources.goodwill = D(0);
  s.resources.biomass = Decimal.max(res(s, 'sprouts'), B.thaw.startBiomass);
  s.resources.nursery = D(0);
  s.resources.supplies = D(0);
  s.resources.ice = D(B.thaw.ice);
  s.resources.meltwater = D(0);
  s.resources.soil = D(0);
  s.resources.warmth = D(0);
  s.counts.rack = 0;
  s.counts.tower = 0;
  s.counts.beacon = 0;
}

/** The Sowing: machines are refunded and their prices reset; arks set out. */
export function enterAct3(s: GameState): void {
  refundMachines(s);
  s.act = 3;
  s.resources.ice = D(0);
  s.resources.meltwater = D(0);
  s.resources.soil = D(0);
  s.resources.warmth = D(0);
  s.resources.arks = D(0);
  s.resources.wild = D(0);
  s.resources.blight = D(0);
  s.resources.vigor = D(0);
  delete s.systems.power;
}

/** Every reachable world is alive. */
export function enterAct4(s: GameState): void {
  s.act = 4;
  s.resources.ice = D(0);
  s.resources.meltwater = D(0);
}
