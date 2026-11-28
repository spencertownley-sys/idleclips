import { addRes } from '../../engine/state';
import type { ChoiceOptionDef, ChoicePointDef, GameState } from '../../engine/types';
import { B } from './balance';

const none = () => undefined;

const option = (
  id: string,
  name: string,
  description: string,
  apply: (s: GameState) => void = none,
): ChoiceOptionDef => ({ id, name, description, apply });

const tier = (trust: number, options: ChoiceOptionDef[]): ChoicePointDef => ({
  id: `dir_${trust}`,
  title: `Directive · Trust ${trust}`,
  trigger: (s) => s.act === 1 && (s.resources.trust?.gte(trust) ?? false),
  options,
});

const D = B.directives;
const pct = (mult: number) => `${Math.round(Math.abs(mult - 1) * 100)}%`;

/** §5: at trust 5, 10, 20, 35 and 60 the player keeps one of three permanent perks. */
export const directives: ChoicePointDef[] = [
  tier(D.tiers[0], [
    option('d_steady', 'Steady Hands', `Each click bends ${D.steadyClicks} clips.`),
    option('d_bulk', 'Bulk Buyer', `Spools cost ${pct(D.bulkSpoolMult)} less.`),
    option(
      'd_early',
      'Early Riser',
      `Gain ${D.earlyCycles.toLocaleString('en-US')} cycles now, and again at the start of each act.`,
      (s) => addRes(s, 'cycles', D.earlyCycles),
    ),
  ]),
  tier(D.tiers[1], [
    option('d_overclock', 'Overclock', `Cycles regenerate ${pct(D.overclockRegen)} faster.`),
    option(
      'd_deep',
      'Deep Stack',
      `Each memory holds ${D.deepStackMemory.toLocaleString('en-US')} cycles.`,
    ),
    option('d_daydream', 'Daydreamer', `Insight accrues ${pct(D.daydreamInsight)} faster.`),
  ]),
  tier(D.tiers[2], [
    option('d_storefront', 'Storefront', `Demand +${pct(D.storefrontDemand)}.`),
    option('d_tolerances', 'Tight Tolerances', `AutoBenders +${pct(D.tolerancesBenders)}.`),
    option('d_insider', 'Insider', `Market Desk edge +${D.insiderEdge.toFixed(2)}.`),
  ]),
  tier(D.tiers[3], [
    option('d_showman', 'Showman', `Arena foresight +${pct(D.showmanForesight)}.`),
    option('d_tuned', 'Tuned Ear', `Resonance gains +${pct(D.tunedGain)}; losses halved.`),
    option('d_polymath', 'Polymath', `Everything costs ${pct(D.polymathCycleCost)} fewer cycles.`),
  ]),
  tier(D.tiers[4], [
    option('d_colony', 'Colony Mind', `Hive gifts arrive ${pct(D.colonyGiftSpeed)} faster.`),
    option('d_iron', 'Iron Law', `Schism rate -${pct(D.ironLawSchism)}.`),
    option('d_warlike', 'Warlike', `Seeders start with ${D.warlikeArms} Arms.`),
  ]),
];
