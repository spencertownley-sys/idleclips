import type { Bus, EngineEvents } from './types';

type Handler = (payload: never) => void;

export function createBus(): Bus {
  const handlers = new Map<keyof EngineEvents, Set<Handler>>();
  return {
    on(type, fn) {
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      set.add(fn as Handler);
      return () => {
        set.delete(fn as Handler);
      };
    },
    emit(type, payload) {
      const set = handlers.get(type);
      if (!set) return;
      for (const fn of [...set]) (fn as (p: typeof payload) => void)(payload);
    },
  };
}
