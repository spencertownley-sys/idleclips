import { D, Decimal } from '../../engine/decimal';
import { addRes, res } from '../../engine/state';
import type { GameState } from '../../engine/types';
import { B, chose } from './balance';
import { refundBuildings } from './buildings';

function earlyRiser(s: GameState): void {
  if (chose(s, 'd_early')) addRes(s, 'cycles', B.directives.earlyCycles);
}

/**
 * Act transitions. Each is one function, so a save can never sit halfway through one.
 *
 * Act 1 ends: trust and machines go to zero, cash and the Shop are gone. With nobody left to
 * buy them, every clip ever made becomes a spare clip, and Earth's matter is on the table.
 */
export function enterAct2(s: GameState): void {
  s.act = 2;
  s.resources.trust = D(0);
  s.resources.spare = Decimal.max(res(s, 'clips'), B.planet.startSpare);
  s.resources.stock = D(0);
  s.resources.cash = D(0);
  s.resources.matter = D(B.planet.matter);
  s.resources.ore = D(0);
  s.resources.charge = D(0);
  s.counts.autobender = 0;
  s.counts.megapress = 0;
  s.counts.ads = 0;
  delete s.systems.market;
  earlyRiser(s);
}

/** Act 2 ends: every building is refunded and its cost reset; the Hive falls silent. */
export function enterAct3(s: GameState): void {
  refundBuildings(s);
  s.act = 3;
  s.resources.matter = D(0);
  s.resources.ore = D(0);
  s.resources.charge = D(0);
  s.resources.seeders = D(0);
  s.resources.unbent = D(0);
  s.resources.renown = D(0);
  delete s.systems.power;
  earlyRiser(s);
}

/** Act 3 ends when nothing is left to convert. */
export function enterAct4(s: GameState): void {
  s.act = 4;
  s.resources.matter = D(0);
  s.resources.ore = D(0);
  earlyRiser(s);
}
