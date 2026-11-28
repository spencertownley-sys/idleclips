import type { EngineEvents, GameState, Rng, ThemeTokens } from '../../engine/types';
import type { ParticlePool } from './particles';

export interface SceneEnv {
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Seconds since the scene started, and since the last frame. */
  time: number;
  dt: number;
  theme: ThemeTokens;
  particles: ParticlePool;
  /** Cosmetic randomness only; never touches the game's seed. */
  rng: Rng;
  /** True when motion is reduced: draw a still frame, spawn nothing. */
  still: boolean;
}

/**
 * A scene is a pure draw function plus a cosmetic particle list. It reads engine state every
 * frame and never dispatches.
 */
export interface Scene {
  draw(ctx: CanvasRenderingContext2D, state: Readonly<GameState>, env: SceneEnv): void;
  /** Engine events the scene may react to with particles. */
  onEvent?<E extends keyof EngineEvents>(type: E, payload: EngineEvents[E], env: SceneEnv): void;
  /** One sentence for screen readers: the act and three key numbers. */
  describe(state: Readonly<GameState>): string;
}

export type SceneFactory = () => Scene;
