import { loopCurve, polynomialCurve, type CostCurve } from '../../engine/costs';
import { formatNumber, type DecimalSource } from '../../engine/decimal';
import { addRes, cost, count, owns, res } from '../../engine/state';
import type { BuyableDef, GameState } from '../../engine/types';
import { B, foundryCost } from './balance';

const P = B.planet;

export const droneCurve = polynomialCurve({ coef: P.droneCostCoef, power: P.droneCostPower });
export const foundryCurve = loopCurve(foundryCost);
export const latticeCurve = polynomialCurve({
  coef: P.latticeCostCoef,
  power: P.latticeCostPower,
  first: P.latticeFirst,
});
export const cellCurve = polynomialCurve({
  coef: P.cellCostCoef,
  power: P.cellCostPower,
  first: P.cellFirst,
});

const sci = (n: DecimalSource) => formatNumber(n, 'short', 'number');

function building(
  id: string,
  name: string,
  description: string,
  panel: string,
  curve: CostCurve,
  unlock: string,
  output: string,
  acts: number[],
): BuyableDef {
  return {
    id,
    name,
    description,
    panel,
    bulk: true,
    refundable: true,
    visible: (s) => acts.includes(s.act) && owns(s, unlock),
    cost: (owned) => [cost('spare', curve.cost(owned))],
    bulkCost: (owned, n) => [cost('spare', curve.bulk(owned, n))],
    maxAffordable: (owned, s) => curve.max(owned, res(s, 'spare')),
    output: () => output,
  };
}

/** §6.1 chain buildings, bought with spare clips. */
export const buildings: BuyableDef[] = [
  building(
    'harvester',
    'Harvester drone',
    'Turns matter into ore.',
    'drones',
    droneCurve,
    'u_harvesters',
    `${sci(P.harvesterRate)} g/s each`,
    [2, 3],
  ),
  building(
    'spinner',
    'Spinner drone',
    'Spins ore into wire.',
    'drones',
    droneCurve,
    'u_spinners',
    `${sci(P.spinnerRate)} m/s each`,
    [2, 3],
  ),
  building(
    'foundry',
    'Foundry',
    'Turns wire into clips.',
    'foundries',
    foundryCurve,
    'u_foundries',
    `${sci(P.foundryRate)} clips/s each`,
    [2, 3],
  ),
  building(
    'lattice',
    'Sun lattice',
    'Supplies power.',
    'power',
    latticeCurve,
    'u_sun_lattice',
    `${P.latticeSupply} MW each`,
    [2],
  ),
  building(
    'cellbank',
    'Cell bank',
    'Stores surplus power.',
    'power',
    cellCurve,
    'u_sun_lattice',
    `${sci(P.cellCapacity)} MW-s each`,
    [2],
  ),
];

const curves: Record<string, CostCurve> = {
  harvester: droneCurve,
  spinner: droneCurve,
  foundry: foundryCurve,
  lattice: latticeCurve,
  cellbank: cellCurve,
};

/** Departure refunds every Act 2 building at full price and resets the counts. */
export function refundBuildings(s: GameState): void {
  for (const id of Object.keys(curves)) {
    const owned = Math.floor(count(s, id));
    if (owned > 0) addRes(s, 'spare', curves[id].bulk(0, owned));
    s.counts[id] = 0;
  }
}
