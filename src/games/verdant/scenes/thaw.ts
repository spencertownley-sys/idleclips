import { count, res } from '../../../engine/state';
import type { PowerSlice } from '../../../engine/modules/power';
import type { GameState } from '../../../engine/types';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_thaw.webp';
import { B, iceMelted, machines, seasonAt } from '../balance';
import { alpha, INK, short } from './palette';

const BIOMES = 12;
const SLICES = 24;

function isLand(lat: number, lon: number): boolean {
  const v =
    Math.sin(lon * 2 + 1.9) * Math.cos(lat * 2.4) +
    0.55 * Math.sin(lon * 4 + lat * 3 + 0.2) +
    0.35 * Math.cos(lon * 8 - lat * 6 + 2.1);
  return v > 0.35;
}

function wrap(a: number): number {
  let x = a % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2;
  if (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/**
 * Act 2: a turning globe on the night plate, white with ice. Biome k turns green as the ice
 * melted passes k / 12, its seas blue. Mirror Arrays ring the globe in gold; machines are cream
 * dots crawling over the ice line. Winter dims everything a shade.
 */
export function thawScene(): Scene {
  const plate = loadPlate(plateUrl);
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      drawCover(ctx, plate, w, h, 0.5, 0.5, INK.forest);
      const cx = w / 2;
      const cy = h * 0.52;
      const r = Math.min(w, h) * 0.33;
      const rot = env.still ? 0 : env.time * 0.07;
      const melted = iceMelted(s);
      const restored = Math.floor(melted * BIOMES + 1e-9);
      const performance =
        s.act === 2 && s.systems.power
          ? Math.min(1, (s.systems.power as PowerSlice).performance)
          : 1;
      const dim = performance < 1 && !env.still ? 0.7 + 0.3 * Math.abs(Math.sin(env.time * 4)) : 1;

      ctx.fillStyle = INK.deep;
      ctx.beginPath();
      ctx.arc(cx + r * 0.05, cy + r * 0.05, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = dim;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = INK.ice;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      const step = Math.max(2, Math.round(r / 90));
      for (let y = -r; y < r; y += step) {
        const lat = Math.asin(Math.max(-1, Math.min(1, y / r)));
        const half = Math.cos(lat) * r;
        const lunes = BIOMES * SLICES;
        let runColor: string | null = null;
        let runX0 = 0;
        let runX1 = 0;
        const flush = () => {
          if (runColor) {
            ctx.fillStyle = runColor;
            ctx.fillRect(runX0, cy + y, runX1 - runX0 + 0.6, step + 0.5);
          }
          runColor = null;
        };
        for (let k = 0; k < lunes; k++) {
          const lon0 = (k / lunes) * Math.PI * 2;
          const a = lon0 - rot;
          const b = ((k + 1) / lunes) * Math.PI * 2 - rot;
          if (Math.cos(wrap((a + b) / 2)) <= 0) {
            flush();
            continue;
          }
          const x0 = cx + half * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, wrap(a))));
          const x1 = cx + half * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, wrap(b))));
          const land = isLand(lat, lon0);
          const alive = Math.floor(k / SLICES) < restored;
          const color = alive
            ? land
              ? Math.abs(lat) > 1.1
                ? INK.leaf
                : INK.green
              : '#4C8FA6'
            : land
              ? null
              : '#CBD8DA';
          if (color !== runColor || x0 < runX1 - 1) {
            flush();
            if (color) {
              runColor = color;
              runX0 = x0;
            }
          }
          runX1 = x1;
        }
        flush();
      }
      // Night side in a flat forest screen.
      ctx.fillStyle = alpha(INK.deep, seasonAt(s).index === 3 ? 0.5 : 0.32);
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.55, cy, r * 0.75, r * 1.1, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(cx + r, cy + r);
      ctx.lineTo(cx + r, cy - r);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = INK.cream;
      ctx.lineWidth = Math.max(2, r * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Mirror Arrays: a gold ring of panels.
      const mirrors = count(s, 'mirror');
      if (s.act === 2 && mirrors > 0) {
        const panels = Math.min(72, Math.ceil(Math.log10(1 + mirrors) * 18));
        ctx.fillStyle = INK.gold;
        for (let i = 0; i < panels; i++) {
          const a = (i / 72) * Math.PI * 2 + rot * 0.6;
          const px = cx + Math.cos(a) * r * 1.28;
          const py = cy + Math.sin(a) * r * 0.32;
          if (Math.sin(a) < 0 && Math.abs(Math.cos(a)) < 0.78) continue;
          ctx.fillRect(px - r * 0.035, py - r * 0.012, r * 0.07, r * 0.024);
        }
      }

      // Machines: cream dots on the visible face, more as the fleet grows.
      const fleet = machines(s) + count(s, 'grove');
      if (fleet > 0) {
        const dots = Math.min(140, Math.ceil(Math.log10(1 + fleet) * 24));
        ctx.fillStyle = INK.cream;
        for (let i = 0; i < dots; i++) {
          const lat = Math.asin(((i * 0.618) % 1) * 1.6 - 0.8);
          const lon = i * 2.399 - rot + (env.still ? 0 : env.time * 0.02 * (i % 3));
          if (Math.cos(wrap(lon)) <= 0.05) continue;
          const x = cx + Math.cos(lat) * r * Math.sin(wrap(lon));
          const y = cy + Math.sin(lat) * r;
          ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
      }

      ctx.font = `700 ${Math.max(11, Math.min(w, h) * 0.03)}px Inter, sans-serif`;
      ctx.fillStyle = INK.cream;
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${restored} of ${B.thaw.biomes} biomes alive`, 14, h - 12);
    },
    describe(state) {
      const s = state as GameState;
      return `Act 2, the thaw: ${Math.round(iceMelted(s) * 100)}% of the ice melted, ${machines(s)} machines, ${count(s, 'grove')} groves, ${short(res(s, 'biomass').toNumber())} biomass.`;
    },
  };
}
