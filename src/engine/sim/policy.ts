import type { Engine, GameState, Snapshot } from '../types';

/** A scripted player. `act` is called every `interval` seconds of simulated time. */
export interface Policy {
  interval: number;
  act(engine: Engine, snap: Snapshot): void;
  /** Extra pass/fail checks the policy measured along the way (e.g. a dial sweep). */
  report?(): { lines: string[]; passed: boolean };
}

export interface Checkpoint {
  id: string;
  label: string;
  reached(s: Readonly<GameState>): boolean;
  /** Target band, in seconds from the start of the run. */
  min: number;
  max: number;
}

/** Answers any pending choice or story event with the option `pick` returns (default: first). */
export function answerPrompts(
  engine: Engine,
  snap: Snapshot,
  pick: (promptId: string, optionIds: string[]) => string = (_id, options) => options[0],
): boolean {
  const { choice, event } = snap.pending;
  if (choice) {
    const optionId = pick(
      choice.pointId,
      choice.options.map((o) => o.id),
    );
    engine.dispatch({ type: 'choose', pointId: choice.pointId, optionId });
    return true;
  }
  if (event) {
    const optionId = pick(
      event.eventId,
      event.options.map((o) => o.id),
    );
    engine.dispatch({ type: 'choose', pointId: event.eventId, optionId });
    return true;
  }
  return false;
}

/** Ids of upgrades the player can buy right now, cheapest design-doc number first. */
export function affordableUpgrades(engine: Engine, snap: Snapshot, skip: string[] = []): string[] {
  const order = new Map(engine.pack.upgrades.map((u) => [u.id, u.n]));
  return Object.keys(snap.upgrades)
    .filter((id) => snap.upgrades[id].state === 'affordable' && order.has(id) && !skip.includes(id))
    .sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

/** The largest amount of `resource` any revealed, unbought upgrade asks for. */
export function largestPendingCost(snap: Snapshot, resource: string): number {
  let max = 0;
  for (const id of Object.keys(snap.upgrades)) {
    const u = snap.upgrades[id];
    if (u.state !== 'available' && u.state !== 'affordable' && u.state !== 'locked') continue;
    for (const c of u.cost) if (c.resource === resource) max = Math.max(max, Number(c.amount));
  }
  return max;
}

export function amount(snap: Snapshot, resource: string): number {
  return Number(snap.resources[resource]?.amount ?? 0);
}

/**
 * The same player, but distracted: after the first `warmup` seconds they only look for `look`
 * seconds in every `every`. Story cards are still answered, since the game waits for them.
 */
export function distracted(policy: Policy, { warmup = 300, look = 20, every = 120 } = {}): Policy {
  return {
    ...policy,
    act(engine, snap) {
      const away = snap.time > warmup && snap.time % every >= look;
      if (away && !snap.pending.choice && !snap.pending.event) return;
      policy.act(engine, snap);
    },
  };
}
