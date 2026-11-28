import { res } from '../../../engine/state';
import type { BattlesSlice } from '../../../engine/modules/battles';
import type { GameState } from '../../../engine/types';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_sowing.webp';
import { B, reachShare } from '../balance';
import { alpha, INK, short } from './palette';

/**
 * Act 3: the star map on the Higgsfield plate. Each living world is a green star; the green
 * spreads from the home sun as the reached share grows, zooming out at each threshold. Wild
 * Worlds are gold, the Blight grey, and a front in progress flashes rust on the edge.
 */
export function sowingScene(): Scene {
  const plate = loadPlate(plateUrl);
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      drawCover(ctx, plate, w, h, 0.5, 0.5, INK.forest);
      const share = reachShare(s);
      const steps = B.sowing.zoomSteps as readonly number[];
      const frame = steps.find((t) => share < t) ?? 1;
      const cx = w / 2;
      const cy = h / 2;
      const rMax = Math.min(w, h) * 0.46;
      const r = rMax * Math.sqrt(Math.min(1, share / frame));
      const t = env.still ? 0 : env.time;

      // Living worlds: green stars scattered inside the reached disc.
      const stars = 220;
      for (let i = 0; i < stars; i++) {
        const rr = rMax * Math.sqrt(((i * 0.618034) % 1) * 1.0);
        if (rr > r) continue;
        const a = i * 2.399963;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        const size = 1.5 + (i % 4) * 0.6;
        ctx.fillStyle = i % 9 === 0 ? INK.gold : INK.leaf;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      if (r > 2) {
        ctx.strokeStyle = alpha(INK.leaf, 0.8);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Home: the vault's sun.
      ctx.fillStyle = INK.gold;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      const arks = res(s, 'arks').toNumber();
      const wild = res(s, 'wild').toNumber();
      const blight = res(s, 'blight').toNumber();
      const sparks = (n: number) => Math.min(120, Math.ceil(Math.log10(1 + n) * 8));
      ctx.fillStyle = INK.cream;
      for (let i = 0, n = sparks(arks); i < n; i++) {
        const a = i * 2.399 + t * 0.15;
        const rr = Math.max(14, r) * (0.96 + 0.08 * Math.sin(t * 2 + i));
        ctx.fillRect(cx + Math.cos(a) * rr - 1.5, cy + Math.sin(a) * rr - 1.5, 3, 3);
      }
      ctx.fillStyle = INK.gold;
      for (let i = 0, n = sparks(wild); i < n; i++) {
        const a = i * 1.7 + 0.4;
        const rr = Math.max(20, r) * (0.5 + ((i * 7) % 11) / 22);
        ctx.fillRect(cx + Math.cos(a) * rr - 1, cy + Math.sin(a) * rr - 1, 2, 2);
      }
      ctx.fillStyle = INK.grey;
      for (let i = 0, n = sparks(blight); i < n; i++) {
        const a = i * 1.9 + t * 0.05;
        const rr = Math.max(28, r) * (1.15 + ((i * 13) % 17) / 40);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const battle = (s.systems.battles as BattlesSlice | undefined)?.active;
      if (battle && !env.still) {
        ctx.strokeStyle = alpha(INK.rust, 0.5 + 0.5 * Math.abs(Math.sin(t * 8)));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(20, r) * 1.08, -0.6, 0.6);
        ctx.stroke();
      }

      ctx.font = `700 ${Math.max(11, Math.min(w, h) * 0.03)}px Inter, sans-serif`;
      ctx.fillStyle = INK.cream;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${(share * 100).toPrecision(2)}% of the sky green`, 14, h - 12);
      ctx.textAlign = 'right';
      ctx.fillText(`${short(arks)} arks · ${short(wild)} wild`, w - 14, h - 12);
      ctx.textAlign = 'left';
    },
    describe(state) {
      const s = state as GameState;
      return `Act 3, the sowing: ${(reachShare(s) * 100).toPrecision(2)}% of the sky reached, ${short(res(s, 'arks').toNumber())} arks, ${short(res(s, 'wild').toNumber())} Wild Worlds.`;
    },
  };
}
