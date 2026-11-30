import { useEffect, useRef, useState } from 'react';
import { createSeededRng } from '../../engine/rng';
import type { Engine, EngineEvents, GameState, ThemeTokens } from '../../engine/types';
import { useUi } from '../store';
import { PARTICLE_CAPS, ParticlePool } from './particles';
import type { Scene, SceneEnv, SceneFactory } from './types';

const MAX_DPR = 2;
const FORWARDED: (keyof EngineEvents)[] = [
  'produced',
  'bought',
  'upgradeBought',
  'battle',
  'unlocked',
];

/** What a scene host reads from: a live engine, or just a state for miniatures. */
export interface SceneSource {
  getState(): Readonly<GameState>;
  on?: Engine['on'];
}

export interface SceneCanvasProps {
  engine: SceneSource;
  factory: SceneFactory;
  theme: ThemeTokens;
  className?: string;
  /** Miniature mode for launcher cards: no events, low particle cap. */
  mini?: boolean;
}

/**
 * Hosts a scene on a canvas: requestAnimationFrame loop, paused while the tab is hidden, frame
 * rate capped by the setting (30 fps on touch devices), device pixel ratio capped at 2. With
 * reduced motion it draws a still frame once per second.
 */
export function SceneCanvas({ engine, factory, theme, className, mini }: SceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [label, setLabel] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scene: Scene = factory();
    const pool = new ParticlePool(0);
    const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
    const env: SceneEnv = {
      width: 1,
      height: 1,
      time: 0,
      dt: 0,
      theme,
      particles: pool,
      rng: createSeededRng(0x5ce9e),
      still: false,
    };

    let dpr = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      env.width = Math.max(1, rect.width);
      env.height = Math.max(1, rect.height);
      canvas.width = Math.round(env.width * dpr);
      canvas.height = Math.round(env.height * dpr);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let raf: number | undefined;
    let timer: number | undefined;
    let last = performance.now();
    let lastDraw = 0;

    const render = (now: number) => {
      const settings = useUi.getState().settings;
      const still = settings.reducedMotion;
      const cap = still
        ? 0
        : mini
          ? Math.min(60, PARTICLE_CAPS[settings.particles])
          : PARTICLE_CAPS[settings.particles];
      if (pool.capacity !== cap) pool.setCap(cap);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      env.dt = still ? 0 : dt;
      env.time += env.dt;
      env.still = still;
      pool.update(env.dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, env.width, env.height);
      try {
        scene.draw(ctx, engine.getState(), env);
      } catch {
        /* a broken scene must never take the game down */
      }
    };

    const frame = (now: number) => {
      raf = undefined;
      const settings = useUi.getState().settings;
      const fps = coarse || mini ? 30 : settings.sceneFps;
      // Small tolerance so a 60 Hz display is not halved by timer jitter.
      if (now - lastDraw >= 1000 / fps - 2) {
        lastDraw = now;
        render(now);
      }
      schedule();
    };

    const stop = () => {
      if (raf !== undefined) cancelAnimationFrame(raf);
      if (timer !== undefined) window.clearInterval(timer);
      raf = undefined;
      timer = undefined;
    };

    function schedule() {
      if (document.hidden) return;
      if (useUi.getState().settings.reducedMotion) {
        if (timer === undefined) {
          render(performance.now());
          timer = window.setInterval(() => render(performance.now()), 1000);
        }
        return;
      }
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
      if (raf === undefined) raf = requestAnimationFrame(frame);
    }

    const onVisibility = () => {
      stop();
      last = performance.now();
      schedule();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const offSettings = useUi.subscribe((s, prev) => {
      if (s.settings !== prev.settings) onVisibility();
    });
    schedule();

    const subscribe = mini ? undefined : engine.on?.bind(engine);
    const offs = subscribe
      ? FORWARDED.map((type) =>
          subscribe(type, (payload) => {
            if (!env.still && !document.hidden) scene.onEvent?.(type, payload, env);
          }),
        )
      : [];

    const describe = () => setLabel(scene.describe(engine.getState()));
    describe();
    const labelTimer = window.setInterval(describe, 10_000);

    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      offSettings();
      for (const off of offs) off();
      window.clearInterval(labelTimer);
    };
  }, [engine, factory, theme, mini]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className={`block h-full w-full ${className ?? ''}`}
    />
  );
}
