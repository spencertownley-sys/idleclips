import { count, res } from '../../../engine/state';
import type { EngineEvents, GameState } from '../../../engine/types';
import { drawCover, loadPlate } from '../../../ui/scene/image';
import type { Scene, SceneEnv } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_shop.webp';
import { B, benderMult, pressMult, spoolSize } from '../balance';
import { salesSlice } from '../systems/sales';
import { alpha, clipGlyph, INK, short } from './palette';

const MAX_BENDERS = 40;
const MAX_PRESSES = 10;
const CLIP = 0;
const SOLD = 1;
/** Where the cream floor starts in the background art (fraction of its height). */
const FLOOR_V = 0.74;

/**
 * Act 1: the factory hall (Higgsfield background) with the machines drawn over its empty floor
 * in flat print colours. The spool unwinds with wire held, AutoBender arms work at two benches,
 * MegaPresses stamp on a back row, clips arc into the bin and leave down the sales chute. The
 * hall darkens in steps as trust passes 50, 75 and 90.
 */
export function shopScene(): Scene {
  const plate = loadPlate(plateUrl);
  let spawnDebt = 0;
  let soldDebt = 0;
  let phase = 0;

  function geometry(env: SceneEnv, floor: number) {
    const { width: w, height: h } = env;
    const unit = Math.min(w / 16, h / 9);
    return {
      w,
      h,
      unit,
      floor,
      spool: { x: w * 0.1, y: floor + (h - floor) * 0.35, r: unit * 1.3 },
      bench: {
        x0: w * 0.22,
        x1: w * 0.7,
        back: floor + (h - floor) * 0.32,
        front: floor + (h - floor) * 0.72,
      },
      press: { x0: w * 0.24, x1: w * 0.7, y: floor + (h - floor) * 0.12 },
      bin: { x: w * 0.8, y: floor + (h - floor) * 0.78, w: w * 0.1, h: unit * 1.4 },
    };
  }

  function throwClip(
    env: SceneEnv,
    g: ReturnType<typeof geometry>,
    fromX: number,
    fromY: number,
    size = 3,
  ) {
    const tx = g.bin.x + g.bin.w * (0.2 + env.rng.next() * 0.6);
    const ty = g.bin.y - g.bin.h * 0.9;
    const flight = 0.55 + env.rng.next() * 0.35;
    const grav = g.h * 2.6;
    env.particles.spawn({
      x: fromX,
      y: fromY,
      vx: (tx - fromX) / flight,
      vy: (ty - fromY - 0.5 * grav * flight * flight) / flight,
      g: grav,
      life: flight,
      maxLife: flight,
      size,
      kind: CLIP,
    });
  }

  let last: ReturnType<typeof geometry> | null = null;

  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const map = drawCover(ctx, plate, env.width, env.height, 0.5, 0.75);
      const floor = Math.min(env.height * 0.86, map.y(FLOOR_V));
      const g = geometry(env, floor);
      last = g;
      const { w, h, unit } = g;
      const benders = count(s, 'autobender');
      const presses = count(s, 'megapress');
      const working = res(s, 'wire').gt(0);
      const rate =
        (working ? 1 : 0) *
        (benders * B.autobender.rate * benderMult(s) + presses * B.megapress.rate * pressMult(s));

      // Lights out, row by row, as trust rises.
      const trust = res(s, 'trust').toNumber();
      const dim = trust >= 90 ? 0.5 : trust >= 75 ? 0.34 : trust >= 50 ? 0.18 : 0;
      if (dim > 0) {
        ctx.fillStyle = alpha(INK.navyDeep, dim);
        ctx.fillRect(0, 0, w, floor);
      }

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const outline = Math.max(1.5, unit * 0.06);

      // Wire spool: the wound red ring is as thick as the wire held.
      const fill = Math.max(0, Math.min(1, res(s, 'wire').toNumber() / Math.max(1, spoolSize(s))));
      const hub = g.spool.r * 0.3;
      const wound = hub + (g.spool.r - hub) * Math.sqrt(fill);
      const spin = working && rate > 0 ? env.time * Math.min(5, 0.5 + Math.log10(1 + rate)) : 0;
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = outline * 1.6;
      ctx.beginPath();
      ctx.moveTo(g.spool.x - g.spool.r * 0.7, h);
      ctx.lineTo(g.spool.x, g.spool.y);
      ctx.lineTo(g.spool.x + g.spool.r * 0.7, h);
      ctx.stroke();
      ctx.fillStyle = INK.cream;
      ctx.beginPath();
      ctx.arc(g.spool.x, g.spool.y, g.spool.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = outline;
      ctx.stroke();
      ctx.fillStyle = INK.red;
      ctx.beginPath();
      ctx.arc(g.spool.x, g.spool.y, wound, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK.redDark;
      for (let i = 0; i < 6; i++) {
        const a = spin + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(g.spool.x + Math.cos(a) * hub, g.spool.y + Math.sin(a) * hub);
        ctx.lineTo(g.spool.x + Math.cos(a) * wound, g.spool.y + Math.sin(a) * wound);
        ctx.stroke();
      }
      ctx.fillStyle = INK.navy;
      ctx.beginPath();
      ctx.arc(g.spool.x, g.spool.y, hub, 0, Math.PI * 2);
      ctx.fill();

      // MegaPresses: red bodies with a mustard die that stamps.
      if (!env.still && working) phase += env.dt * 3;
      const pressDrawn = Math.min(presses, MAX_PRESSES);
      const pw = (g.press.x1 - g.press.x0) / MAX_PRESSES;
      for (let i = 0; i < pressDrawn; i++) {
        const x = g.press.x0 + i * pw + pw * 0.12;
        const bw = pw * 0.76;
        const bh = unit * 1.6;
        const stroke = Math.abs(Math.sin(phase + i * 0.9));
        ctx.fillStyle = INK.red;
        ctx.fillRect(x, g.press.y - bh, bw, bh);
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = outline;
        ctx.strokeRect(x, g.press.y - bh, bw, bh);
        ctx.fillStyle = INK.mustard;
        ctx.fillRect(x + bw * 0.15, g.press.y - bh * 0.8 + stroke * bh * 0.35, bw * 0.7, bh * 0.14);
        ctx.fillStyle = INK.navy;
        ctx.fillRect(x - bw * 0.05, g.press.y - outline, bw * 1.1, outline * 2);
      }

      // AutoBenders: two navy benches of red arms.
      const drawn = Math.min(benders, MAX_BENDERS);
      const perRow = MAX_BENDERS / 2;
      const slot = (g.bench.x1 - g.bench.x0) / perRow;
      if (benders > 0) {
        ctx.fillStyle = INK.navy;
        for (const y of [g.bench.back, g.bench.front]) {
          ctx.fillRect(g.bench.x0 - 6, y, g.bench.x1 - g.bench.x0 + 12, outline * 2.2);
          ctx.fillRect(g.bench.x0, y, outline * 1.6, unit * 0.5);
          ctx.fillRect(g.bench.x1 - outline * 1.6, y, outline * 1.6, unit * 0.5);
        }
      }
      const arm = unit * 0.55;
      for (let i = 0; i < drawn; i++) {
        const row = i < perRow ? 0 : 1;
        const x = g.bench.x0 + ((i % perRow) + 0.5) * slot;
        const y = row === 0 ? g.bench.back : g.bench.front;
        const swing = working ? Math.sin(env.time * 5 + i * 1.3) : -0.6;
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = outline * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - arm * 0.7);
        ctx.stroke();
        ctx.strokeStyle = INK.red;
        ctx.lineWidth = outline * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y - arm * 0.7);
        ctx.lineTo(
          x + Math.cos(-1 + swing * 0.7) * arm,
          y - arm * 0.7 + Math.sin(-1 + swing * 0.7) * arm,
        );
        ctx.stroke();
      }

      // "x N" plates, as printed tags.
      ctx.font = `700 ${Math.max(11, unit * 0.32)}px Inter, sans-serif`;
      ctx.textBaseline = 'middle';
      const tag = (label: string, x: number, y: number) => {
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = INK.cream;
        ctx.fillRect(x, y - unit * 0.28, tw, unit * 0.56);
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = outline;
        ctx.strokeRect(x, y - unit * 0.28, tw, unit * 0.56);
        ctx.fillStyle = INK.navy;
        ctx.fillText(label, x + 6, y);
      };
      if (benders > MAX_BENDERS) tag(`× ${short(benders)}`, g.bench.x1 + 10, g.bench.back);
      if (presses > MAX_PRESSES) tag(`× ${short(presses)}`, g.press.x1 + 10, g.press.y - unit);

      // The bin fills on a log scale; a red chute carries sales away.
      const stock = res(s, 'stock').toNumber();
      const level = Math.max(0, Math.min(1, Math.log10(1 + stock) / 6));
      ctx.fillStyle = INK.mustard;
      ctx.fillRect(g.bin.x, g.bin.y - g.bin.h * level, g.bin.w, g.bin.h * level);
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = outline * 1.6;
      ctx.beginPath();
      ctx.moveTo(g.bin.x, g.bin.y - g.bin.h);
      ctx.lineTo(g.bin.x, g.bin.y);
      ctx.lineTo(g.bin.x + g.bin.w, g.bin.y);
      ctx.lineTo(g.bin.x + g.bin.w, g.bin.y - g.bin.h);
      ctx.stroke();
      ctx.fillStyle = INK.red;
      ctx.beginPath();
      ctx.moveTo(g.bin.x + g.bin.w, g.bin.y - g.bin.h * 0.3);
      ctx.lineTo(w, g.bin.y - g.bin.h * 0.05);
      ctx.lineTo(w, g.bin.y + g.bin.h * 0.12);
      ctx.lineTo(g.bin.x + g.bin.w, g.bin.y - g.bin.h * 0.08);
      ctx.closePath();
      ctx.fill();

      // Particles: clips thrown by machines, clips sold down the chute.
      if (!env.still) {
        const visible = rate <= 0 ? 0 : Math.min(26, 1.5 + Math.log10(1 + rate) * 5);
        spawnDebt += visible * env.dt;
        while (spawnDebt >= 1) {
          spawnDebt -= 1;
          if (presses > 0 && env.rng.next() < 0.5) {
            const i = env.rng.int(0, Math.max(0, pressDrawn - 1));
            throwClip(env, g, g.press.x0 + (i + 0.5) * pw, g.press.y - unit * 1.2);
          } else if (drawn > 0) {
            const i = env.rng.int(0, drawn - 1);
            const row = i < perRow ? 0 : 1;
            throwClip(
              env,
              g,
              g.bench.x0 + ((i % perRow) + 0.5) * slot,
              (row === 0 ? g.bench.back : g.bench.front) - arm,
            );
          }
        }
        const sold = s.act === 1 ? salesSlice(s).rate : 0;
        soldDebt += (sold <= 0 ? 0 : Math.min(14, 0.8 + Math.log10(1 + sold) * 3.5)) * env.dt;
        while (soldDebt >= 1) {
          soldDebt -= 1;
          env.particles.spawn({
            x: g.bin.x + g.bin.w,
            y: g.bin.y - g.bin.h * 0.12,
            vx: w * 0.14,
            vy: h * 0.02,
            life: 0.6,
            maxLife: 0.6,
            size: unit * 0.16,
            kind: SOLD,
          });
        }
      }
      ctx.lineWidth = Math.max(1.5, unit * 0.07);
      env.particles.each((p) => {
        const fade = Math.min(1, p.life / (p.maxLife * 0.3));
        ctx.strokeStyle =
          p.kind === SOLD ? alpha(INK.cream, fade) : alpha(INK.navy, Math.max(0.4, fade));
        clipGlyph(
          ctx,
          p.x,
          p.y,
          Math.max(p.size, unit * 0.14),
          p.kind === SOLD ? 0.2 : p.x * 0.05 + p.life * 6,
        );
      });
    },

    onEvent<E extends keyof EngineEvents>(type: E, payload: EngineEvents[E], env: SceneEnv) {
      if (type !== 'produced' || !last) return;
      if ((payload as EngineEvents['produced']).source !== 'click') return;
      // A clip bent by hand is thrown from the foreground, a little bigger than the rest.
      throwClip(
        env,
        last,
        env.width * (0.42 + env.rng.next() * 0.1),
        env.height * 0.98,
        last.unit * 0.22,
      );
    },

    describe(state) {
      const s = state as GameState;
      return `Act 1, the factory floor: ${count(s, 'autobender')} AutoBenders, ${count(s, 'megapress')} MegaPresses, ${Math.floor(res(s, 'stock').toNumber()).toLocaleString('en-US')} clips in the bin.`;
    },
  };
}
