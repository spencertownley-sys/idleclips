import { geometricCurve } from '../costs';
import { D } from '../decimal';
import { addRes, cost, count, emptyState, res } from '../state';
import type { GamePack, SystemModule, ThemeTokens } from '../types';

const theme: ThemeTokens = {
  bg: '#000',
  panel: '#111',
  panelRaised: '#222',
  line: '#333',
  text: '#fff',
  textDim: '#aaa',
  accent: '#0ff',
  accent2: '#fa0',
  good: '#0f0',
  danger: '#f00',
  enemy: '#b0f',
  radius: 4,
  easing: 'linear',
  duration: 100,
  glowSize: 8,
  glowAlpha: 0.4,
  sweep: 'scan',
};

const curve = geometricCurve({ base: 10, ratio: 1.5 });

/** A tiny pack for engine tests: a clicker, a machine and some seeded noise. */
export function makeTestPack(extra: SystemModule[] = []): GamePack {
  const widgets: SystemModule = {
    id: 'widgets',
    init() {},
    step(s, dt, ctx) {
      addRes(s, 'units', count(s, 'machine') * dt);
      if (ctx.rng.chance(0.1)) addRes(s, 'noise', ctx.rng.int(1, 6));
    },
    handle(s, action) {
      if (action.type !== 'click') return undefined;
      addRes(s, 'units', 1);
      return { ok: true };
    },
    snapshot(s, out) {
      out.values.machines = count(s, 'machine');
    },
  };
  return {
    id: 'clips',
    title: 'Test',
    tagline: 'Test pack',
    theme,
    balance: {},
    resources: [
      { id: 'units', name: 'Units', icon: 'unit', acts: [1] },
      { id: 'noise', name: 'Noise', icon: 'unit', acts: [1] },
    ],
    buyables: [
      {
        id: 'machine',
        name: 'Machine',
        description: 'Makes one unit per second.',
        panel: 'main',
        bulk: true,
        refundable: true,
        cost: (owned) => [cost('units', curve.cost(owned))],
        bulkCost: (owned, n) => [cost('units', curve.bulk(owned, n))],
        maxAffordable: (owned, s) => curve.max(owned, res(s, 'units')),
        visible: (s) => res(s, 'units').gte(5),
      },
    ],
    upgrades: [],
    failsafes: [],
    choicePoints: [],
    events: [],
    achievements: [],
    prestige: { currencyName: 'Tokens', perks: [] },
    acts: [
      {
        id: 1,
        name: 'Test Act',
        headline: 'units',
        click: { target: 'go', label: 'Go' },
        scene: 'none',
      },
    ],
    panels: [
      {
        id: 'main',
        title: 'Main',
        tab: 'make',
        acts: [1],
        visible: (s) => res(s, 'units').gte(5),
        log: 'Main panel online',
        widgets: [{ kind: 'buy', id: 'machine' }],
      },
    ],
    branches: [],
    text: {},
    systems: [widgets, ...extra],
    initialState() {
      const s = emptyState('clips', 12345);
      s.resources.units = D(0);
      s.resources.noise = D(0);
      return s;
    },
  };
}
