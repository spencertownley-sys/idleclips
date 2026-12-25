import { useCallback, useEffect, useRef, useState } from 'react';
import { formatNumber, type DecimalSource, type NumberKind } from '../engine/decimal';
import type { ResourceDef, Snapshot } from '../engine/types';
import { useUi } from './store';

const EMPTY: Snapshot = {
  act: 1,
  time: 0,
  paused: false,
  resources: {},
  buyables: {},
  upgrades: {},
  panels: {},
  values: {},
  texts: {},
  pending: {},
  minigames: {},
  choices: {},
  achievements: {},
  prestige: { currency: 0, perks: {} },
  log: [],
};

/** Subscribes to one slice of the latest snapshot. Keep selectors narrow. */
export function useSnap<T>(selector: (s: Snapshot) => T): T {
  return useUi((state) => selector(state.snap ?? EMPTY));
}

export function usePack() {
  const bundle = useUi((s) => s.bundle);
  if (!bundle) throw new Error('No game is bound');
  return bundle.pack;
}

export function useBundle() {
  const bundle = useUi((s) => s.bundle);
  if (!bundle) throw new Error('No game is bound');
  return bundle;
}

/** Number formatter following the player's number format setting. */
export function useFormat(): (value: DecimalSource, kind?: NumberKind) => string {
  const style = useUi((s) => s.settings.numberFormat);
  return useCallback((value, kind = 'number') => formatNumber(value, style, kind), [style]);
}

export function resourceKind(def: ResourceDef | undefined): NumberKind {
  if (def?.format === 'money') return 'money';
  if (def?.format === 'percent') return 'percent';
  return 'int';
}

export type Breakpoint = 'phone' | 'tablet' | 'desktop';

function currentBreakpoint(): Breakpoint {
  const w = window.innerWidth;
  return w < 768 ? 'phone' : w < 1280 ? 'tablet' : 'desktop';
}

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState(currentBreakpoint);
  useEffect(() => {
    const onResize = () => setBp(currentBreakpoint());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return bp;
}

/** Milliseconds before the next repeat: 125 (8 a second), falling to 33 as the button stays held. */
export function repeatDelay(repeats: number): number {
  return Math.max(33, 125 - repeats * 4);
}

/**
 * Press and hold to repeat, faster the longer it is held. The release is watched on the window,
 * because a button that disables or unmounts mid-hold never gets its own pointerup.
 */
export function useHoldRepeat(fn: () => void, opts: { delay?: number } = {}) {
  const { delay = 300 } = opts;
  const latest = useRef(fn);
  latest.current = fn;
  const timer = useRef<number | undefined>(undefined);
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    window.removeEventListener('blur', stop);
  }, []);
  useEffect(() => stop, [stop]);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      stop();
      latest.current();
      let repeats = 0;
      const again = () => {
        latest.current();
        timer.current = window.setTimeout(again, repeatDelay(++repeats));
      };
      timer.current = window.setTimeout(again, delay);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', stop);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: (e: React.MouseEvent) => {
      // Pointer presses were handled on pointerdown; detail 0 means keyboard activation.
      if (e.detail === 0) latest.current();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

/**
 * Screen shake, reserved for act changes and the ending (UI_UX_NOTES §2.3). Returns a ref for
 * the element to shake. Skipped entirely with reduced motion.
 */
export function useShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const shake = useUi((s) => s.shake);
  const reduced = useUi((s) => s.settings.reducedMotion);
  const first = useRef(shake);
  useEffect(() => {
    if (shake === first.current || reduced || !ref.current?.animate) return;
    ref.current.animate(
      [
        { transform: 'translate(0, 0)' },
        { transform: 'translate(-6px, 2px)' },
        { transform: 'translate(5px, -3px)' },
        { transform: 'translate(-4px, -1px)' },
        { transform: 'translate(3px, 2px)' },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 420, easing: 'ease-out' },
    );
  }, [shake, reduced]);
  return ref;
}
