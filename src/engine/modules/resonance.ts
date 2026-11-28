import { addRes, sys } from '../state';
import type { GameState, SystemModule } from '../types';

export interface ResonanceConfig {
  id?: string;
  /** Resource a pulse adds to or removes from (cycles, sap). It may go negative. */
  resource: string;
  /** Angular frequency (rad/s) and phase of each possible emitter. */
  emitters: { frequency: number; phase: number }[];
  /** How many emitters are active. */
  active(s: GameState): number;
  /** Units per point of the summed wave. */
  gain: number;
  gainMultiplier?(s: GameState): number;
  lossMultiplier?(s: GameState): number;
  /** Seconds between pulses. */
  cooldown: number;
  unlocked(s: GameState): boolean;
}

export interface ResonanceSlice {
  /** Phase clock, in seconds. */
  t: number;
  cooldown: number;
  /** Result of the last pulse. */
  last: number;
  best: number;
  worst: number;
  pulses: number;
}

export interface ResonanceView {
  unlocked: boolean;
  active: number;
  sum: number;
  last: number;
  ready: boolean;
  emitters: { frequency: number; phase: number }[];
}

export function emitterValue(t: number, e: { frequency: number; phase: number }): number {
  return Math.sin(t * e.frequency + e.phase);
}

export function waveSum(t: number, emitters: { frequency: number; phase: number }[], n: number) {
  let sum = 0;
  for (let i = 0; i < n && i < emitters.length; i++) sum += emitterValue(t, emitters[i]);
  return sum;
}

/** `ceil(sum * gain)`, then scaled by the gain or loss multiplier. */
export function pulseYield(sum: number, gain: number, gainMult = 1, lossMult = 1): number {
  const raw = Math.ceil(sum * gain - 1e-9);
  return raw >= 0 ? Math.round(raw * gainMult) : Math.round(raw * lossMult);
}

/** Sine emitters and a Pulse button: press when the sum is high. */
export function resonance(config: ResonanceConfig): SystemModule {
  const id = config.id ?? 'resonance';
  const slice = (s: GameState) =>
    sys<ResonanceSlice>(s, id, () => ({
      t: 0,
      cooldown: 0,
      last: 0,
      best: 0,
      worst: 0,
      pulses: 0,
    }));
  const activeOf = (s: GameState) =>
    Math.max(0, Math.min(config.emitters.length, config.active(s)));

  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, dt) {
      if (!config.unlocked(s)) return;
      const st = slice(s);
      st.t += dt;
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
    },
    handle(s, action) {
      if (action.type !== 'minigame' || action.game !== 'resonance') return undefined;
      if (!config.unlocked(s)) return { ok: false, reason: 'locked' };
      if (action.op !== 'pulse') return { ok: false, reason: 'invalid' };
      const st = slice(s);
      if (st.cooldown > 0) return { ok: false, reason: 'locked' };
      const sum = waveSum(st.t, config.emitters, activeOf(s));
      const amount = pulseYield(
        sum,
        config.gain,
        config.gainMultiplier ? config.gainMultiplier(s) : 1,
        config.lossMultiplier ? config.lossMultiplier(s) : 1,
      );
      addRes(s, config.resource, amount);
      st.last = amount;
      st.best = Math.max(st.best, amount);
      st.worst = Math.min(st.worst, amount);
      st.pulses += 1;
      st.cooldown = config.cooldown;
      return { ok: true };
    },
    snapshot(s, out) {
      const st = slice(s);
      const n = activeOf(s);
      const view: ResonanceView = {
        unlocked: config.unlocked(s),
        active: n,
        sum: waveSum(st.t, config.emitters, n),
        last: st.last,
        ready: st.cooldown <= 0,
        emitters: config.emitters.slice(0, n),
      };
      out.minigames.resonance = view;
    },
  };
}
