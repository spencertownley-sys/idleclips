import { core, pushLog } from '../state';
import type { ChoiceOptionDef, ChoicePointDef, GameState, MetaState, SystemModule } from '../types';

export interface ChoicesConfig {
  id?: string;
  /** Extra options appended to a point (a prestige perk can add one). Must be deterministic. */
  extraOptions?(point: ChoicePointDef, s: GameState, meta: MetaState): ChoiceOptionDef[];
  chosenLine?(point: ChoicePointDef, option: ChoiceOptionDef): string;
}

/** Choice points (directives, boons): offered once, pause the engine until picked. */
export function choices(config: ChoicesConfig = {}): SystemModule {
  const id = config.id ?? 'choices';
  const optionsOf = (point: ChoicePointDef, s: GameState, meta: MetaState): ChoiceOptionDef[] =>
    config.extraOptions
      ? [...point.options, ...config.extraOptions(point, s, meta)]
      : point.options;

  return {
    id,
    init() {},
    step(s, _dt, ctx) {
      const c = core(s);
      if (c.pending) return;
      for (const point of ctx.pack.choicePoints) {
        if (s.choices[point.id] || !point.trigger(s)) continue;
        c.pending = { kind: 'choice', id: point.id };
        ctx.bus.emit('choiceOffered', { pointId: point.id });
        return;
      }
    },
    handle(s, action, ctx) {
      if (action.type !== 'choose') return undefined;
      const c = core(s);
      if (!c.pending || c.pending.kind !== 'choice' || c.pending.id !== action.pointId) {
        return undefined;
      }
      const point = ctx.pack.choicePoints.find((p) => p.id === action.pointId);
      const option = point && optionsOf(point, s, ctx.meta).find((o) => o.id === action.optionId);
      if (!point || !option) return { ok: false, reason: 'invalid' };
      s.choices[point.id] = option.id;
      c.pending = null;
      option.apply(s);
      if (config.chosenLine) pushLog(s, ctx.bus, config.chosenLine(point, option), 'good');
      return { ok: true };
    },
    snapshot(s, out, ctx) {
      const pending = core(s).pending;
      if (!pending || pending.kind !== 'choice') return;
      const point = ctx.pack.choicePoints.find((p) => p.id === pending.id);
      if (!point) return;
      out.pending.choice = {
        pointId: point.id,
        title: point.title,
        options: optionsOf(point, s, ctx.meta).map((o) => ({
          id: o.id,
          name: o.name,
          description: o.description,
        })),
      };
    },
  };
}
