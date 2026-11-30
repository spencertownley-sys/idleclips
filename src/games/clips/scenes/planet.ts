import { count, owns, res } from '../../../engine/state';
import type { GameState } from '../../../engine/types';
import type { PowerSlice } from '../../../engine/modules/power';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_planet.webp';
import { B, drones, earthUsed } from '../balance';
import { alpha, INK } from './palette';

const REGIONS = 12;
/** Longitude slices per region when rasterising; more slices give smoother coastlines. */
const SLICES = 24;

/** A smooth deterministic land mask: continents from a few summed waves. */
function isLand(lat: number, lon: number): boolean {
  const v =
    Math.sin(lon * 2 + 0.7) * Math.cos(lat * 2.2) +
    0.55 * Math.sin(lon * 5 + lat * 3 + 1.3) +
    0.35 * Math.cos(lon * 9 - lat * 5 + 0.4);
  return v > 0.45;
}

/**
 * Act 2: a slowly turning flat-printed globe on the Higgsfield starfield. Region k turns to
 * silver wire mesh as Earth's matter passes k / 12. Drones orbit as cream dots, sun lattices
 * ring the equator in mustard, and the whole globe flickers in a power shortfall.
 */
export function planetScene(): Scene {
  const plate = loadPlate(plateUrl);
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      drawCover(ctx, plate, w, h, 0.5, 0.5, INK.navy);
      const cx = w / 2;
      const cy = h * 0.52;
      const r = Math.min(w, h) * 0.32;
      const rot = env.time * 0.08;
      const used = earthUsed(s);
      const converted = Math.floor(used * REGIONS + 1e-9);
      const performance =
        s.act === 2 && s.systems.power
          ? Math.min(1, (s.systems.power as PowerSlice).performance)
          : 1;
      const flicker =
        performance < 1 && !env.still ? 0.65 + 0.35 * Math.abs(Math.sin(env.time * 9)) : 1;

      // Drop shadow, printed offset.
      ctx.fillStyle = INK.navyDeep;
      ctx.beginPath();
      ctx.arc(cx + r * 0.05, cy + r * 0.05, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = flicker;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = INK.blue;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Scanline rasterisation of the sphere into regions (12 longitude lunes).
      const step = Math.max(2, Math.round(r / 90));
      for (let y = -r; y < r; y += step) {
        const lat = Math.asin(Math.max(-1, Math.min(1, y / r)));
        const half = Math.cos(lat) * r;
        const lunes = REGIONS * SLICES;
        // Consecutive slices of the same colour are merged into one rectangle.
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
          const mid = wrap((a + b) / 2);
          if (Math.cos(mid) <= 0) {
            flush();
            continue;
          }
          const x0 = cx + half * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, wrap(a))));
          const x1 = cx + half * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, wrap(b))));
          const land = isLand(lat, lon0);
          const color =
            Math.floor(k / SLICES) < converted
              ? land
                ? INK.silver
                : '#AEB6C4'
              : land
                ? INK.cream
                : null;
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
      // A bright edge sweeps the region being converted now.
      if (converted < REGIONS && used > 0) {
        const edge = ((converted + (used * REGIONS - converted)) / REGIONS) * Math.PI * 2 - rot;
        if (Math.cos(wrap(edge)) > 0) {
          ctx.strokeStyle = INK.mustard;
          ctx.lineWidth = Math.max(2, r * 0.025);
          ctx.beginPath();
          for (let y = -r; y <= r; y += step * 2) {
            const half = Math.sqrt(Math.max(0, r * r - y * y));
            const x = cx + half * Math.sin(wrap(edge));
            if (y === -r) ctx.moveTo(x, cy + y);
            else ctx.lineTo(x, cy + y);
          }
          ctx.stroke();
        }
      }
      // Terminator: the night half in a flat navy screen.
      ctx.fillStyle = alpha(INK.navyDeep, 0.35);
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

      // Sun lattices: a mustard ring of panels that fills in with count.
      const lattices = count(s, 'lattice');
      if (s.act === 2 && owns(s, 'u_sun_lattice')) {
        const panels = Math.min(72, Math.ceil(Math.log10(1 + lattices) * 18));
        ctx.fillStyle = INK.mustard;
        for (let i = 0; i < panels; i++) {
          const a = (i / 72) * Math.PI * 2 + rot * 0.6;
          const px = cx + Math.cos(a) * r * 1.28;
          const py = cy + Math.sin(a) * r * 0.32;
          if (Math.sin(a) < 0 && Math.abs(Math.cos(a)) < 0.78) continue; // behind the globe
          ctx.fillRect(px - r * 0.035, py - r * 0.012, r * 0.07, r * 0.024);
        }
      }

      // Drones: cream dots whose number tracks the fleet, orbit loosens as the Hive thinks.
      const fleet = drones(s);
      if (fleet > 0 && !env.still) {
        const dots = Math.min(env.particles.capacity || 160, Math.ceil(Math.log10(1 + fleet) * 30));
        const slider = (s.systems.hive as { slider?: number } | undefined)?.slider ?? 0;
        const loose = s.act === 2 ? slider / B.hive.sliderMax : 0.5;
        ctx.fillStyle = INK.cream;
        for (let i = 0; i < dots; i++) {
          const speed = 0.25 + (i % 7) * 0.05;
          const a = i * 2.399 + env.time * speed;
          const rr =
            r * (1.08 + ((i * 37) % 23) / 100 + loose * 0.25 * Math.sin(env.time * 0.7 + i));
          const tilt = 0.35 + (i % 5) * 0.06;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * tilt;
          if (Math.sin(a) < 0 && Math.hypot(x - cx, (y - cy) / 1) < r) continue;
          ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
      }
    },
    describe(state) {
      const s = state as GameState;
      const used = Math.round(earthUsed(s) * 100);
      return `Act 2, the planet: ${used}% of Earth's matter used, ${drones(s).toLocaleString('en-US')} drones, ${count(s, 'foundry')} foundries, ${res(s, 'charge').toExponential(1)} MW-seconds stored.`;
    },
  };
}

function wrap(a: number): number {
  let x = a % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2;
  if (x < -Math.PI) x += Math.PI * 2;
  return x;
}
