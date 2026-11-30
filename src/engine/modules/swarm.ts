import { addRes, addStat, pushLog, res, setFlag, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface SwarmConfig {
  id?: string;
  /** Id of the slider value (`setValue`). */
  sliderId: string;
  sliderMax: number;
  sliderDefault: number;
  /** How many members the swarm has. */
  members(s: GameState): number;
  /** Resource the swarm gives. */
  gift: string;
  /** Lifetime gifts counter. */
  giftStat: string;
  giftThreshold: number;
  /** Multiplies progress (perks, seasons). */
  speed?(s: GameState): number;
  /** Added to each gift's size. */
  sizeBonus?(s: GameState): number;
  unlocked(s: GameState): boolean;
  /** Boredom: a timer that runs while `when` holds; at zero the swarm stops. */
  restless?: {
    when(s: GameState): boolean;
    seconds: number;
    /** Buy id that resets it, its currency, and the cost of the n-th use (0-based). */
    buyId: string;
    currency: string;
    cost(uses: number): number;
  };
  /** Imbalance: fills while one group outnumbers the other past `ratio`. */
  tangled?: {
    groups(s: GameState): [number, number];
    ratio: number;
    fillPerSecond: number;
    buyId: string;
    currency: string;
    cost: number;
    flag: string;
  };
  lines?: { gift?(size: number): string; stopped?: string; resumed?: string };
}

export interface SwarmSlice {
  slider: number;
  progress: number;
  /** Seconds left before boredom stops the swarm; -1 while not running. */
  restless: number;
  amuses: number;
  /** 0..1 imbalance meter. */
  tangle: number;
  stopped: boolean;
}

export interface SwarmView {
  unlocked: boolean;
  slider: number;
  stopped: boolean;
  mood: 'working' | 'thinking' | 'restless' | 'tangled' | 'stopped';
  progress: number;
  restless: number;
  tangle: number;
}

/** `ln(members) * slider` points per second. */
export function giftRate(members: number, slider: number): number {
  return members > 1 ? Math.log(members) * slider : 0;
}

/** `max(1, round(log10(members) * slider / 100))`. */
export function giftSize(members: number, slider: number): number {
  return Math.max(1, Math.round((Math.log10(Math.max(1, members)) * slider) / 100));
}

/** A work/think slider: trades member output for gifts, with two ways to stall. */
export function swarm(config: SwarmConfig): SystemModule & {
  /** Output multiplier for members: `(max - slider) / (max / 2)`. */
  workMultiplier(s: GameState): number;
  view(s: GameState): SwarmView;
} {
  const id = config.id ?? 'swarm';
  const slice = (s: GameState) =>
    sys<SwarmSlice>(s, id, () => ({
      slider: config.sliderDefault,
      progress: 0,
      restless: -1,
      amuses: 0,
      tangle: 0,
      stopped: false,
    }));

  function view(s: GameState): SwarmView {
    const st = slice(s);
    const unlocked = config.unlocked(s);
    let mood: SwarmView['mood'] = st.slider > config.sliderMax / 2 ? 'thinking' : 'working';
    if (st.stopped) mood = 'stopped';
    else if (st.tangle > 0.5) mood = 'tangled';
    else if (st.restless >= 0) mood = 'restless';
    return {
      unlocked,
      slider: st.slider,
      stopped: st.stopped,
      mood,
      progress: Math.min(1, st.progress / config.giftThreshold),
      restless: st.restless,
      tangle: st.tangle,
    };
  }

  return {
    id,
    view,
    workMultiplier(s) {
      if (!config.unlocked(s)) return 1;
      return (config.sliderMax - slice(s).slider) / (config.sliderMax / 2);
    },
    init(s) {
      slice(s);
    },
    step(s, dt, ctx) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      const members = config.members(s);
      const wasStopped = st.stopped;

      const r = config.restless;
      if (r) {
        if (r.when(s)) {
          if (st.restless < 0) st.restless = r.seconds;
          st.restless = Math.max(0, st.restless - dt);
        } else {
          st.restless = -1;
        }
      }
      const t = config.tangled;
      if (t) {
        const [a, b] = t.groups(s);
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        if (hi > 0 && hi > lo * t.ratio) {
          st.tangle = Math.min(1, st.tangle + t.fillPerSecond * dt);
          if (st.tangle >= 1) setFlag(s, t.flag);
        } else if (st.tangle < 1) {
          st.tangle = Math.max(0, st.tangle - t.fillPerSecond * dt);
        }
      }
      st.stopped = st.restless === 0 || st.tangle >= 1;
      if (st.stopped !== wasStopped) {
        const line = st.stopped ? config.lines?.stopped : config.lines?.resumed;
        if (line) pushLog(s, ctx.bus, line, st.stopped ? 'warn' : 'good');
      }
      if (st.stopped) return;

      st.progress += giftRate(members, st.slider) * (config.speed ? config.speed(s) : 1) * dt;
      let guard = 0;
      while (st.progress >= config.giftThreshold && guard++ < 100) {
        st.progress -= config.giftThreshold;
        const size = giftSize(members, st.slider) + (config.sizeBonus ? config.sizeBonus(s) : 0);
        addRes(s, config.gift, size);
        addStat(s, config.giftStat, size);
        if (config.lines?.gift) pushLog(s, ctx.bus, config.lines.gift(size), 'good');
      }
    },
    handle(s, action) {
      if (action.type === 'setValue' && action.id === config.sliderId) {
        if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
        slice(s).slider = Math.max(0, Math.min(config.sliderMax, Math.round(action.value)));
        return { ok: true };
      }
      if (action.type !== 'buy') return undefined;
      const st = slice(s);
      const r = config.restless;
      if (r && action.id === r.buyId) {
        if (!config.unlocked(s) || st.restless < 0) return { ok: false, reason: 'locked' };
        const price = r.cost(st.amuses);
        if (res(s, r.currency).lt(price)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, r.currency, -price);
        st.amuses += 1;
        st.restless = r.seconds;
        return { ok: true };
      }
      const t = config.tangled;
      if (t && action.id === t.buyId) {
        if (!config.unlocked(s) || st.tangle <= 0) return { ok: false, reason: 'locked' };
        if (res(s, t.currency).lt(t.cost)) return { ok: false, reason: 'cannot_afford' };
        addRes(s, t.currency, -t.cost);
        st.tangle = 0;
        return { ok: true };
      }
      return undefined;
    },
    snapshot(s, out) {
      const st = slice(s);
      const v = view(s);
      out.minigames[id] = v;
      if (!v.unlocked) return;
      out.values[config.sliderId] = st.slider;
      out.values[`${id}.progress`] = v.progress;
      out.values[`${id}.tangle`] = st.tangle;
      out.values[`${id}.work`] = (config.sliderMax - st.slider) / (config.sliderMax / 2);
      out.values[`${id}.restless`] = Math.max(0, st.restless);
      out.texts[`${id}.mood`] = v.mood;
      const r = config.restless;
      if (r) {
        const price = r.cost(st.amuses);
        const have = res(s, r.currency);
        out.buyables[r.buyId] = {
          owned: st.amuses,
          amount: 1,
          cost: [{ resource: r.currency, amount: String(price) }],
          affordable: have.gte(price),
          progress: Math.min(1, have.div(price).toNumber()),
          visible: st.restless >= 0,
          output: '',
        };
      }
      const t = config.tangled;
      if (t) {
        const have = res(s, t.currency);
        out.buyables[t.buyId] = {
          owned: 0,
          amount: 1,
          cost: [{ resource: t.currency, amount: String(t.cost) }],
          affordable: have.gte(t.cost),
          progress: Math.min(1, have.div(t.cost).toNumber()),
          visible: st.tangle > 0.05,
          output: '',
        };
      }
    },
  };
}
