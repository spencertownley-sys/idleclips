import { count, res } from '../../../engine/state';
import type { EngineEvents, GameState } from '../../../engine/types';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene, SceneEnv } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_vault.webp';
import { beaconLevel, canopyMult, seasonAt } from '../balance';
import { alpha, INK, SEASON_INK, short, sprout } from './palette';

/** Lamp positions in the plate, as fractions of the image. */
const LAMPS = [0.23, 0.35, 0.49, 0.63, 0.74];
const MAX_RACKS = 15;

/**
 * Act 1: the vault hall on the Higgsfield plate. Grow Racks fill the floor in rows under the
 * lamps, sprouts on their trays taller as the canopy grows. Hydro Towers rise behind them. The
 * window takes the season's colour, and each beacon is a light on the far ridge.
 */
export function vaultScene(): Scene {
  const plate = loadPlate(plateUrl);
  let floor: { x0: number; x1: number; y: number; unit: number } | null = null;
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      const m = drawCover(ctx, plate, w, h, 0.5, 0.6, INK.paper);
      const season = seasonAt(s).index;

      // The window: tinted by season, beacons as lights along the ridge.
      const wx0 = m.x(0.745);
      const wx1 = m.x(0.985);
      const wy0 = m.y(0.47);
      const wy1 = m.y(0.74);
      ctx.fillStyle = alpha(SEASON_INK[season], season === 3 ? 0.55 : 0.28);
      ctx.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
      const beacons = Math.min(24, beaconLevel(s) - 1);
      for (let i = 0; i < beacons; i++) {
        const u = 0.06 + ((i * 0.37) % 1) * 0.88;
        const x = wx0 + (wx1 - wx0) * u;
        const y = wy0 + (wy1 - wy0) * (0.42 + 0.12 * Math.sin(i * 1.7));
        const pulse = env.still ? 1 : 0.6 + 0.4 * Math.sin(env.time * 2 + i);
        ctx.fillStyle = alpha(INK.gold, pulse);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, m.scale * 5), 0, Math.PI * 2);
        ctx.fill();
      }

      // The floor: up to 15 racks in three rows, back row smaller.
      const racks = Math.min(MAX_RACKS, count(s, 'rack'));
      const towers = Math.min(5, count(s, 'tower'));
      const unit = Math.max(6, m.scale * 46);
      floor = { x0: m.x(0.16), x1: m.x(0.72), y: m.y(0.92), unit };
      const grow = Math.min(1, (canopyMult(s) - 1) / 2);
      const sway = env.still ? 0 : env.time;

      for (let t = 0; t < towers; t++) {
        const x = m.x(LAMPS[t]);
        const top = m.y(0.42);
        const base = m.y(0.76);
        const tw = unit * 1.3;
        ctx.fillStyle = alpha(INK.forest, 0.9);
        ctx.fillRect(x - tw / 2, top, tw, base - top);
        ctx.fillStyle = INK.leaf;
        for (let k = 0; k < 6; k++) {
          const y = top + ((base - top) * (k + 0.8)) / 6.5;
          ctx.fillRect(x - tw / 2 + 3, y, tw - 6, Math.max(2, unit * 0.12));
        }
      }

      for (let i = racks - 1; i >= 0; i--) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        const depth = 1 - row * 0.2;
        const ru = unit * depth;
        const x = m.x(LAMPS[col]) + (row % 2 ? ru * 0.6 : 0);
        const y = m.y(0.95 - row * 0.075);
        const rw = ru * 2.2;
        // Frame and two trays.
        ctx.strokeStyle = INK.forest;
        ctx.lineWidth = Math.max(1.5, ru * 0.06);
        ctx.strokeRect(x - rw / 2, y - ru * 1.4, rw, ru * 1.4);
        for (let tray = 0; tray < 2; tray++) {
          const ty = y - ru * 0.08 - tray * ru * 0.7;
          ctx.fillStyle = INK.ochre;
          ctx.fillRect(x - rw / 2, ty, rw, ru * 0.1);
          ctx.strokeStyle = INK.green;
          ctx.fillStyle = INK.green;
          ctx.lineWidth = Math.max(1, ru * 0.05);
          for (let k = 0; k < 5; k++) {
            const sx = x - rw / 2 + (rw * (k + 0.5)) / 5;
            const wob = Math.sin(sway * 1.3 + i + k) * ru * 0.03;
            sprout(ctx, sx + wob, ty, ru * 0.5, grow);
          }
        }
      }

      // Leaves thrown by germinating, drawn as small green ovals.
      ctx.fillStyle = INK.green;
      env.particles.each((p) => {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.45, p.x * 0.05, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      ctx.font = `700 ${Math.max(11, Math.min(w, h) * 0.03)}px Inter, sans-serif`;
      ctx.fillStyle = INK.forest;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${short(res(s, 'nursery').toNumber())} in the nursery`, 14, h - 10);
    },
    onEvent<E extends keyof EngineEvents>(type: E, payload: EngineEvents[E], env: SceneEnv) {
      if (type !== 'produced' || !floor || env.still) return;
      if ((payload as EngineEvents['produced']).source !== 'click') return;
      for (let i = 0; i < 3; i++) {
        env.particles.spawn({
          x: floor.x0 + (floor.x1 - floor.x0) * env.rng.next(),
          y: floor.y,
          vx: (env.rng.next() - 0.5) * 60,
          vy: -80 - env.rng.next() * 80,
          g: 160,
          life: 1.1,
          size: floor.unit * 0.12,
          color: INK.green,
        });
      }
    },
    describe(state) {
      const s = state as GameState;
      return `Act 1, the vault: ${count(s, 'rack')} Grow Racks, ${count(s, 'tower')} Hydro Towers, ${short(res(s, 'nursery').toNumber())} sprouts in the nursery.`;
    },
  };
}
