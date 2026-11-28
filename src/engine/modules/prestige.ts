import { core, requestRestart, setFlag, sys } from '../state';
import type {
  ActionResult,
  FinalePrompt,
  GameState,
  MetaState,
  PrestigeDef,
  SystemModule,
} from '../types';
import { checkAchievements } from './achievements';

export interface PrestigeConfig {
  id?: string;
  /** The ending reached, or null while the run is still going. */
  finished(s: GameState): string | null;
  /** Credits for an ending. */
  finale(ending: string, s: GameState): Omit<FinalePrompt, 'ending'>;
  /** Prestige currency granted per finished run. */
  reward: number;
}

/** Spends prestige currency on one level of a perk. Shared by the engine and the launcher. */
export function buyPerk(
  meta: MetaState,
  packId: string,
  def: PrestigeDef,
  perkId: string,
): ActionResult {
  const perk = def.perks.find((p) => p.id === perkId);
  if (!perk) return { ok: false, reason: 'invalid' };
  const entry = (meta.prestige[packId] ??= { currency: 0, perks: {} });
  const level = entry.perks[perkId] ?? 0;
  if (level >= perk.maxLevel) return { ok: false, reason: 'maxed' };
  if (entry.currency < perk.cost) return { ok: false, reason: 'cannot_afford' };
  entry.currency -= perk.cost;
  entry.perks[perkId] = level + 1;
  return { ok: true };
}

/** Ends a run: grants prestige currency, shows the credits, then starts a fresh run. */
export function prestige(config: PrestigeConfig): SystemModule {
  const id = config.id ?? 'prestige';
  const slice = (s: GameState) => sys<{ done: string }>(s, id, () => ({ done: '' }));
  return {
    id,
    init(s) {
      slice(s);
    },
    step(s, _dt, ctx) {
      const st = slice(s);
      if (st.done || core(s).pending) return;
      const ending = config.finished(s);
      if (!ending) return;
      st.done = ending;
      setFlag(s, `end.${ending}`);
      const entry = (ctx.meta.prestige[ctx.pack.id] ??= { currency: 0, perks: {} });
      entry.currency += config.reward;
      ctx.meta.runsFinished[ctx.pack.id] = (ctx.meta.runsFinished[ctx.pack.id] ?? 0) + 1;
      // The engine pauses on the finale, so ending achievements are checked right here.
      checkAchievements(s, ctx);
      core(s).pending = { kind: 'finale', id: ending };
      ctx.bus.emit('metaChanged', { reason: 'finished' });
    },
    handle(s, action, ctx) {
      if (action.type === 'prestigeBuy') {
        const result = buyPerk(ctx.meta, ctx.pack.id, ctx.pack.prestige, action.perkId);
        if (result.ok) ctx.bus.emit('metaChanged', { reason: 'perk' });
        return result;
      }
      if (action.type === 'choose' && action.pointId === 'finale') {
        const pending = core(s).pending;
        if (!pending || pending.kind !== 'finale') return { ok: false, reason: 'invalid' };
        requestRestart(s);
        return { ok: true };
      }
      return undefined;
    },
    snapshot(s, out) {
      const pending = core(s).pending;
      if (!pending || pending.kind !== 'finale') return;
      out.pending.finale = { ending: pending.id, ...config.finale(pending.id, s) };
    },
  };
}
