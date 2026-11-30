import { res } from '../../../engine/state';
import type { BattlesSlice } from '../../../engine/modules/battles';
import type { GameState } from '../../../engine/types';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_dark.webp';
import { B, universeShare } from '../balance';
import { alpha, INK, short } from './palette';

/**
 * Act 3: the star map on the Higgsfield deep-space plate. The view zooms out in steps as the
 * explored share passes each threshold; explored space is a silver lattice spreading from the
 * centre. Seeders are cream sparks on its edge, the Unbent violet sparks beyond it.
 */
export function darkScene(): Scene {
  const plate = loadPlate(plateUrl);
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      drawCover(ctx, plate, w, h, 0.5, 0.5, INK.navyDeep);
      const share = universeShare(s);
      const steps = B.dark.zoomSteps as readonly number[];
      const frame = steps.find((t) => share < t) ?? 1;
      const cx = w / 2;
      const cy = h / 2;
      const rMax = Math.min(w, h) * 0.46;
      const r = rMax * Math.sqrt(Math.min(1, share / frame));

      // The lattice: a silver disc of triangular mesh.
      if (r > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = alpha(INK.silver, 0.22);
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = alpha(INK.silver, 0.75);
        ctx.lineWidth = 1;
        const cell = Math.max(10, rMax / 12);
        for (let d = -2 * rMax; d <= 2 * rMax; d += cell) {
          for (const ang of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
            const c = Math.cos(ang);
            const sn = Math.sin(ang);
            ctx.beginPath();
            ctx.moveTo(cx + c * -2 * rMax - sn * d, cy + sn * -2 * rMax + c * d);
            ctx.lineTo(cx + c * 2 * rMax - sn * d, cy + sn * 2 * rMax + c * d);
            ctx.stroke();
          }
        }
        ctx.restore();
        ctx.strokeStyle = INK.cream;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Home: the factory's first gram, a red dot.
      ctx.fillStyle = INK.red;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      const seeders = res(s, 'seeders').toNumber();
      const unbent = res(s, 'unbent').toNumber();
      const sparks = (n: number) => Math.min(120, Math.ceil(Math.log10(1 + n) * 8));
      const t = env.still ? 0 : env.time;
      ctx.fillStyle = INK.cream;
      for (let i = 0, n = sparks(seeders); i < n; i++) {
        const a = i * 2.399 + t * 0.15;
        const rr = Math.max(14, r) * (0.96 + 0.08 * Math.sin(t * 2 + i));
        ctx.fillRect(cx + Math.cos(a) * rr - 1.5, cy + Math.sin(a) * rr - 1.5, 3, 3);
      }
      ctx.fillStyle = INK.violet;
      for (let i = 0, n = sparks(unbent); i < n; i++) {
        const a = i * 1.9 + t * 0.05;
        const rr = Math.max(28, r) * (1.15 + ((i * 13) % 17) / 40);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // A battle in progress flashes red on the frontier.
      const battle = (s.systems.battles as BattlesSlice | undefined)?.active;
      if (battle && !env.still) {
        ctx.strokeStyle = alpha(INK.red, 0.5 + 0.5 * Math.abs(Math.sin(t * 8)));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(20, r) * 1.08, -0.6, 0.6);
        ctx.stroke();
      }

      // Scale label, printed in the corner.
      ctx.font = `700 ${Math.max(11, Math.min(w, h) * 0.03)}px Inter, sans-serif`;
      ctx.fillStyle = INK.cream;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${(share * 100).toPrecision(2)}% of everything`, 14, h - 12);
      ctx.textAlign = 'right';
      ctx.fillText(`${short(seeders)} seeders · ${short(unbent)} unbent`, w - 14, h - 12);
      ctx.textAlign = 'left';
    },
    describe(state) {
      const s = state as GameState;
      return `Act 3, the dark: ${(universeShare(s) * 100).toPrecision(2)}% of the universe explored, ${short(res(s, 'seeders').toNumber())} seeders, ${short(res(s, 'unbent').toNumber())} Unbent.`;
    },
  };
}
