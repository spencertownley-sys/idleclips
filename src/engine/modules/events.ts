import { core, pushLog } from '../state';
import type { SystemModule } from '../types';

export interface EventsConfig {
  id?: string;
}

/** Story events: each fires once, pauses the engine, and applies the chosen option. */
export function events(config: EventsConfig = {}): SystemModule {
  const id = config.id ?? 'events';
  return {
    id,
    init() {},
    step(s, _dt, ctx) {
      const c = core(s);
      if (c.pending) return;
      for (const event of ctx.pack.events) {
        if (s.eventsSeen[event.id] || !event.trigger(s)) continue;
        c.pending = { kind: 'event', id: event.id };
        ctx.bus.emit('eventOffered', { eventId: event.id });
        return;
      }
    },
    handle(s, action, ctx) {
      if (action.type !== 'choose') return undefined;
      const c = core(s);
      if (!c.pending || c.pending.kind !== 'event' || c.pending.id !== action.pointId) {
        return undefined;
      }
      const event = ctx.pack.events.find((e) => e.id === action.pointId);
      const option = event?.options.find((o) => o.id === action.optionId);
      if (!event || !option) return { ok: false, reason: 'invalid' };
      s.eventsSeen[event.id] = option.id;
      c.pending = null;
      option.apply(s);
      pushLog(s, ctx.bus, option.result, 'story');
      return { ok: true };
    },
    snapshot(s, out, ctx) {
      const pending = core(s).pending;
      if (!pending || pending.kind !== 'event') return;
      const event = ctx.pack.events.find((e) => e.id === pending.id);
      if (!event) return;
      out.pending.event = {
        eventId: event.id,
        art: event.art,
        title: event.title,
        body: event.body,
        options: event.options.map((o) => ({ id: o.id, label: o.label, result: o.result })),
      };
    },
  };
}
