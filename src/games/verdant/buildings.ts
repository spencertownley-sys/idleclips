import { loopCurve, polynomialCurve, type CostCurve } from '../../engine/costs';
import { formatNumber, type DecimalSource } from '../../engine/decimal';
import { addRes, cost, count, owns, res } from '../../engine/state';
import type { BuyableDef, GameState } from '../../engine/types';
import { B, groveCost } from './balance';

const T = B.thaw;

export const machineCurve = polynomialCurve({ coef: T.machineCostCoef, power: T.machineCostPower });
export const groveCurve = loopCurve(groveCost);
export const mirrorCurve = polynomialCurve({
  coef: T.mirrorCostCoef,
  power: T.mirrorCostPower,
  first: T.mirrorFirst,
});
export const wellCurve = polynomialCurve({
  coef: T.wellCostCoef,
  power: T.wellCostPower,
  first: T.wellFirst,
});

const sci = (n: DecimalSource) => formatNumber(n, 'short', 'number');

function machine(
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
    cost: (owned) => [cost('biomass', curve.cost(owned))],
    bulkCost: (owned, n) => [cost('biomass', curve.bulk(owned, n))],
    maxAffordable: (owned, s) => curve.max(owned, res(s, 'biomass')),
    output: () => output,
  };
}

/** §6.1 thaw machines, grown from biomass. */
export const machines: BuyableDef[] = [
  machine(
    'engine',
    'Thaw Engine',
    'Melts ice into water.',
    'thaw',
    machineCurve,
    'v_thaw_engines',
    `${sci(T.engineRate)} L/s each`,
    [2, 3],
  ),
  machine(
    'crawler',
    'Soil Crawler',
    'Works meltwater into soil.',
    'thaw',
    machineCurve,
    'v_soil_crawlers',
    `${sci(T.crawlerRate)} units/s each`,
    [2, 3],
  ),
  machine(
    'grove',
    'Grove',
    'Turns soil into biomass.',
    'groves',
    groveCurve,
    'v_groves',
    `${sci(T.groveRate)} biomass/s each`,
    [2, 3],
  ),
  machine(
    'mirror',
    'Mirror Array',
    'Gathers light.',
    'light',
    mirrorCurve,
    'v_mirror_arrays',
    `${T.mirrorLight} light each`,
    [2],
  ),
  machine(
    'well',
    'Heat Well',
    'Stores spare warmth.',
    'light',
    wellCurve,
    'v_mirror_arrays',
    `${sci(T.wellCapacity)} unit-s each`,
    [2],
  ),
];

const curves: Record<string, CostCurve> = {
  engine: machineCurve,
  crawler: machineCurve,
  grove: groveCurve,
  mirror: mirrorCurve,
  well: wellCurve,
};

/** The Sowing refunds every Act 2 machine at full price and resets the counts. */
export function refundMachines(s: GameState): void {
  for (const id of Object.keys(curves)) {
    const owned = Math.floor(count(s, id));
    if (owned > 0) addRes(s, 'biomass', curves[id].bulk(0, owned));
    s.counts[id] = 0;
  }
}
