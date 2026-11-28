/** Fixed simulation step, in seconds. */
export const STEP = 0.05;
/** At most this many seconds of backlog are simulated; the rest is discarded. */
export const MAX_CATCHUP = 60;

export interface Accumulator {
  /** Feeds measured elapsed seconds; runs whole steps and returns how many ran. */
  advance(elapsed: number): number;
  /** Seconds waiting for the next whole step. */
  pending(): number;
  reset(): void;
}

export function createAccumulator(
  stepFn: (dt: number) => void,
  opts: { step?: number; maxCatchup?: number } = {},
): Accumulator {
  const step = opts.step ?? STEP;
  const maxCatchup = opts.maxCatchup ?? MAX_CATCHUP;
  let acc = 0;
  return {
    advance(elapsed) {
      if (!(elapsed > 0)) return 0;
      acc += elapsed;
      if (acc > maxCatchup) acc = maxCatchup;
      let n = 0;
      // The epsilon keeps 20 x 0.05 from landing on 0.99999 and losing a step.
      while (acc >= step - 1e-9) {
        stepFn(step);
        acc -= step;
        n++;
      }
      if (acc < 0) acc = 0;
      return n;
    },
    pending: () => acc,
    reset() {
      acc = 0;
    },
  };
}

/** The slice of the browser the real-time driver needs. Injectable for tests. */
export interface LoopEnv {
  now(): number; // milliseconds
  requestFrame(cb: () => void): number;
  cancelFrame(id: number): void;
  setInterval(cb: () => void, ms: number): number;
  clearInterval(id: number): void;
  isHidden(): boolean;
  onVisibilityChange(cb: () => void): () => void;
}

interface BrowserLike {
  performance?: { now(): number };
  requestAnimationFrame?: (cb: () => void) => number;
  cancelAnimationFrame?: (id: number) => void;
  setInterval: (cb: () => void, ms: number) => unknown;
  clearInterval: (id: never) => void;
  document?: {
    hidden: boolean;
    addEventListener(type: string, cb: () => void): void;
    removeEventListener(type: string, cb: () => void): void;
  };
}

export function browserEnv(): LoopEnv {
  const g = globalThis as unknown as BrowserLike;
  return {
    now: () => (g.performance ? g.performance.now() : Date.now()),
    requestFrame: (cb) =>
      g.requestAnimationFrame ? g.requestAnimationFrame(cb) : (g.setInterval(cb, 16) as number),
    cancelFrame: (id) => {
      if (g.cancelAnimationFrame) g.cancelAnimationFrame(id);
      else g.clearInterval(id as never);
    },
    setInterval: (cb, ms) => g.setInterval(cb, ms) as number,
    clearInterval: (id) => g.clearInterval(id as never),
    isHidden: () => (g.document ? g.document.hidden : false),
    onVisibilityChange: (cb) => {
      if (!g.document) return () => undefined;
      const doc = g.document;
      doc.addEventListener('visibilitychange', cb);
      return () => doc.removeEventListener('visibilitychange', cb);
    },
  };
}

export interface Driver {
  start(): void;
  stop(): void;
  running(): boolean;
}

/**
 * Calls `onElapsed` with measured real seconds: from requestAnimationFrame while the tab is
 * visible and from a 1 s interval while it is hidden (browsers throttle timers to 1 Hz or less).
 */
export function createDriver(onElapsed: (seconds: number) => void, env: LoopEnv): Driver {
  let running = false;
  let last = 0;
  let frame: number | undefined;
  let timer: number | undefined;
  let offVisibility: (() => void) | undefined;

  const tick = () => {
    const now = env.now();
    const elapsed = (now - last) / 1000;
    last = now;
    onElapsed(elapsed);
  };
  const onFrame = () => {
    frame = undefined;
    if (!running) return;
    tick();
    if (!env.isHidden()) frame = env.requestFrame(onFrame);
  };
  const schedule = () => {
    if (frame !== undefined) env.cancelFrame(frame);
    if (timer !== undefined) env.clearInterval(timer);
    frame = undefined;
    timer = undefined;
    if (!running) return;
    if (env.isHidden()) timer = env.setInterval(tick, 1000);
    else frame = env.requestFrame(onFrame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      last = env.now();
      offVisibility = env.onVisibilityChange(() => {
        if (running) tick();
        schedule();
      });
      schedule();
    },
    stop() {
      running = false;
      schedule();
      offVisibility?.();
      offVisibility = undefined;
    },
    running: () => running,
  };
}
