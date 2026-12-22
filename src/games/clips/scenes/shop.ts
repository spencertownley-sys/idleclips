import { count, res } from '../../../engine/state';
import type { EngineEvents, GameState } from '../../../engine/types';
import { drawCover, loadPlate, type Plate } from '../../../ui/scene/image';
import type { Scene, SceneEnv } from '../../../ui/scene/types';
import plateUrl from '../assets/plate_shop.webp';
import armUrl from '../assets/spr_bender_arm.webp';
import baseUrl from '../assets/spr_bender_base.webp';
import binUrl from '../assets/spr_bin.webp';
import dieUrl from '../assets/spr_press_die.webp';
import frameUrl from '../assets/spr_press_frame.webp';
import spoolUrl from '../assets/spr_spool.webp';
import truckUrl from '../assets/spr_truck.webp';
import { B, benderMult, pressMult, spoolSize } from '../balance';
import { salesSlice } from '../systems/sales';
import { alpha, clipGlyph, INK, short } from './palette';

/** Machines drawn one by one; past this a "× N" tag carries the count. */
const MAX_BENDERS = 12;
const MAX_PRESSES = 4;
/** Seconds between delivery runs while clips are selling, and how long one run takes. */
const TRUCK_EVERY = 9;
const TRUCK_RUN = 3;
const CLIP = 0;
const SOLD = 1;
/** Where the cream floor starts in the background art (fraction of its height). */
const FLOOR_V = 0.74;

/** Draws a sprite `width` wide with its bottom centre at (x, y). Returns its height. */
function stand(ctx: CanvasRenderingContext2D, sprite: Plate, x: number, y: number, width: number) {
  if (!sprite.ready) return 0;
  const height = (width * sprite.img.naturalHeight) / sprite.img.naturalWidth;
  ctx.drawImage(sprite.img, x - width / 2, y - height, width, height);
  return height;
}

/**
 * Act 1: the factory hall (Higgsfield background) with printed machine sprites on its floor.
 * The spool turns and its wire thins, AutoBender arms swing at two benches, MegaPress dies
 * stamp on a back row, clips arc into a bin that heaps up, and a truck carries sales away.
 * The hall darkens in steps as trust passes 50, 75 and 90.
 */
export function shopScene(): Scene {
  const plate = loadPlate(plateUrl);
  const sprites = {
    arm: loadPlate(armUrl),
    base: loadPlate(baseUrl),
    bin: loadPlate(binUrl),
    die: loadPlate(dieUrl),
    frame: loadPlate(frameUrl),
    spool: loadPlate(spoolUrl),
    truck: loadPlate(truckUrl),
  };
  let delivery = 0;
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
        x1: w * 0.62,
        back: floor + (h - floor) * 0.34,
        front: floor + (h - floor) * 0.8,
      },
      press: { x0: w * 0.23, x1: w * 0.61, y: floor + (h - floor) * 0.1 },
      bin: { x: w * 0.655, y: floor + (h - floor) * 0.8, w: unit * 2.2, h: unit * 1.35 },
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

      // Wire spool: the wound red ring is as thick as the wire held, behind the printed flange.
      const fill = Math.max(0, Math.min(1, res(s, 'wire').toNumber() / Math.max(1, spoolSize(s))));
      const hub = g.spool.r * 0.34;
      const wound = fill <= 0 ? 0 : hub + (g.spool.r * 0.86 - hub) * Math.sqrt(fill);
      if (!env.still && working && rate > 0) {
        phase += env.dt * 3;
      }
      const spin = rate > 0 ? phase * Math.min(1.6, 0.2 + Math.log10(1 + rate) / 3) : 0;
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = outline * 2.4;
      ctx.beginPath();
      ctx.moveTo(g.spool.x - g.spool.r * 0.7, h);
      ctx.lineTo(g.spool.x, g.spool.y);
      ctx.lineTo(g.spool.x + g.spool.r * 0.7, h);
      ctx.stroke();
      if (wound > 0) {
        ctx.fillStyle = INK.red;
        ctx.beginPath();
        ctx.arc(g.spool.x, g.spool.y, wound, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sprites.spool.ready) {
        ctx.save();
        ctx.translate(g.spool.x, g.spool.y);
        ctx.rotate(spin);
        const d = g.spool.r * 2;
        ctx.drawImage(sprites.spool.img, -d / 2, -d / 2, d, d);
        ctx.restore();
      }

      // MegaPresses: the die stamps behind its frame.
      const pressDrawn = Math.min(presses, MAX_PRESSES);
      const pw = (g.press.x1 - g.press.x0) / MAX_PRESSES;
      for (let i = 0; i < pressDrawn; i++) {
        const x = g.press.x0 + (i + 0.5) * pw;
        const fw = Math.min(pw * 0.92, unit * 1.9);
        const fh = fw * 1.54;
        const stroke = working ? Math.abs(Math.sin(phase + i * 0.9)) : 0;
        stand(ctx, sprites.die, x, g.press.y - fh * (0.3 - stroke * 0.22), fw * 0.46);
        stand(ctx, sprites.frame, x, g.press.y, fw);
      }

      // AutoBenders: two benches of motor housings, each swinging its own arm.
      const drawn = Math.min(benders, MAX_BENDERS);
      const perRow = MAX_BENDERS / 2;
      const slot = (g.bench.x1 - g.bench.x0) / perRow;
      const size = Math.min(slot * 0.95, unit * 1.3);
      const arm = size;
      for (const [row, y] of [g.bench.back, g.bench.front].entries()) {
        const inRow = Math.max(0, Math.min(perRow, drawn - row * perRow));
        if (inRow === 0) continue;
        ctx.fillStyle = INK.navy;
        ctx.fillRect(g.bench.x0 - 6, y, g.bench.x1 - g.bench.x0 + 12, outline * 2.2);
        ctx.fillRect(g.bench.x0, y, outline * 1.6, unit * 0.5);
        ctx.fillRect(g.bench.x1 - outline * 1.6, y, outline * 1.6, unit * 0.5);
        for (let i = 0; i < inRow; i++) {
          const x = g.bench.x0 + (i + 0.5) * slot - size * 0.12;
          const height = stand(ctx, sprites.base, x, y, size);
          if (!sprites.arm.ready) continue;
          const swing = working ? Math.sin(env.time * 5 + (row * perRow + i) * 1.3) : 0.8;
          const ah = (arm * sprites.arm.img.naturalHeight) / sprites.arm.img.naturalWidth;
          ctx.save();
          // The pivot ring on top of the housing, and on the left end of the arm.
          ctx.translate(x + size * 0.13, y - height * 0.88);
          ctx.rotate(-0.45 + swing * 0.32);
          ctx.drawImage(sprites.arm.img, -arm * 0.1, -ah * 0.55, arm, ah);
          ctx.restore();
        }
      }

      // The bin heaps up on a log scale.
      const stock = res(s, 'stock').toNumber();
      const level = Math.max(0, Math.min(1, Math.log10(1 + stock) / 6));
      const mid = g.bin.x + g.bin.w / 2;
      if (level > 0) {
        ctx.fillStyle = INK.mustard;
        ctx.beginPath();
        ctx.ellipse(
          mid,
          g.bin.y - g.bin.h * 0.82,
          g.bin.w * 0.42,
          g.bin.h * 0.75 * level,
          0,
          Math.PI,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = outline * 0.8;
        for (let i = 0; i < 9; i++) {
          const u = ((i * 0.37) % 1) - 0.5;
          const lift = (1 - 4 * u * u) * ((i % 3) / 3) * g.bin.h * 0.65 * level;
          clipGlyph(ctx, mid + u * g.bin.w * 0.7, g.bin.y - g.bin.h * 0.86 - lift, unit * 0.13, i);
        }
      }
      stand(ctx, sprites.bin, mid, g.bin.y, g.bin.w);

      // The truck waits at the right-hand door and makes a run while clips are selling.
      const sold = s.act === 1 ? salesSlice(s).rate : 0;
      if (!env.still) {
        delivery = sold > 0 || delivery > TRUCK_EVERY ? delivery + env.dt : 0;
        if (delivery > TRUCK_EVERY + TRUCK_RUN) delivery = 0;
      }
      const tw = unit * 3.1;
      const park = w - tw * 0.44;
      const run = Math.max(0, delivery - TRUCK_EVERY) / TRUCK_RUN;
      // Out of the door and back again.
      const out = Math.sin(run * Math.PI) ** 2;
      stand(ctx, sprites.truck, park + out * tw * 1.3, g.bin.y + unit * 0.35, tw);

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
      if (benders > MAX_BENDERS)
        tag(`× ${short(benders)}`, g.bench.x1 - unit * 0.1, g.bench.front - unit * 0.75);
      if (presses > MAX_PRESSES) tag(`× ${short(presses)}`, g.press.x1 + 10, g.press.y - unit);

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
        soldDebt += (sold <= 0 ? 0 : Math.min(14, 0.8 + Math.log10(1 + sold) * 3.5)) * env.dt;
        while (soldDebt >= 1) {
          soldDebt -= 1;
          env.particles.spawn({
            x: g.bin.x + g.bin.w,
            y: g.bin.y - g.bin.h * 0.9,
            vx: (park - tw * 0.3 - g.bin.x - g.bin.w) / 0.6,
            vy: -h * 0.04,
            g: h * 0.3,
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
          p.kind === SOLD ? alpha(INK.red, fade) : alpha(INK.navy, Math.max(0.4, fade));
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
