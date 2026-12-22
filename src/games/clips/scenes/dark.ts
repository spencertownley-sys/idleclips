import { res } from '../../../engine/state';
import type { BattlesSlice } from '../../../engine/modules/battles';
import type { GameState } from '../../../engine/types';
import { drawCover, loadPlate, turnSprite } from '../../../ui/scene/image';
import type { Scene } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_dark.webp';
import burstUrl from '../assets/spr_burst.webp';
import rogueUrl from '../assets/spr_rogue.webp';
import seederUrl from '../assets/spr_seeder.webp';
import stationUrl from '../assets/spr_station.webp';
import { B, universeShare } from '../balance';
import { alpha, INK, short } from './palette';

/** Probe sprites drawn at most; the sparks carry the rest of the swarm. */
const MAX_SEEDERS = 9;
const MAX_ROGUES = 7;

/**
 * Act 3: the star map on the Higgsfield deep-space plate. The view zooms out in steps as the
 * explored share passes each threshold; explored space is a silver lattice spreading from the
 * centre round a home station. Seeders fly out from its edge, the Unbent turn back from
 * beyond it, both over a haze of sparks; a battle bursts on the frontier.
 */
export function darkScene(): Scene {
  const plate = loadPlate(plateUrl);
  const sprites = {
    burst: loadPlate(burstUrl),
    rogue: loadPlate(rogueUrl),
    seeder: loadPlate(seederUrl),
    station: loadPlate(stationUrl),
  };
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

      const size = Math.min(w, h);
      // Home: the factory's first station.
      turnSprite(ctx, sprites.station, cx, cy, size * 0.11);

      // Seeders head out from the edge of the lattice; rogues come back in.
      const probes = (n: number, max: number) => Math.min(max, Math.ceil(Math.log10(1 + n) * 2));
      for (let i = 0, n = probes(seeders, MAX_SEEDERS); i < n; i++) {
        const a = (i / MAX_SEEDERS) * Math.PI * 2 + t * 0.08;
        const out = (t * 0.12 + i * 0.37) % 1;
        const rr = Math.max(size * 0.1, r) + out * size * 0.07;
        turnSprite(
          ctx,
          sprites.seeder,
          cx + Math.cos(a) * rr,
          cy + Math.sin(a) * rr,
          size * 0.09,
          a,
        );
      }
      for (let i = 0, n = probes(unbent, MAX_ROGUES); i < n; i++) {
        const a = (i / MAX_ROGUES) * Math.PI * 2 + 0.45 - t * 0.04;
        const rr = Math.min(rMax * 1.02, Math.max(size * 0.22, r * 1.25)) + Math.sin(t + i) * 4;
        turnSprite(
          ctx,
          sprites.rogue,
          cx + Math.cos(a) * rr,
          cy + Math.sin(a) * rr,
          size * 0.09,
          a + Math.PI,
        );
      }

      // A battle in progress bursts along the frontier.
      const battle = (s.systems.battles as BattlesSlice | undefined)?.active;
      if (battle) {
        const rr = Math.max(size * 0.16, r * 1.08);
        for (let i = 0; i < 3; i++) {
          const a = -0.55 + i * 0.55;
          const pulse = env.still ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(t * 5 + i * 2.1));
          turnSprite(
            ctx,
            sprites.burst,
            cx + Math.cos(a) * rr,
            cy + Math.sin(a) * rr,
            size * 0.13 * pulse,
            i * 0.7,
          );
        }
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
