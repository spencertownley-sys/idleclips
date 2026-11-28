import type { EngineEvents, GameState } from '../../../engine/types';
import { count, res } from '../../../engine/state';
import type { Scene, SceneEnv } from '../../../ui/scene/types';
import { B, benderMult, pressMult, spoolSize } from '../balance';
import { salesSlice } from '../systems/sales';

const MAX_BENDERS_DRAWN = 40;
const MAX_PRESSES_DRAWN = 10;
const CLIP = 0;
const SOLD = 1;

function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** A tiny paperclip glyph. */
function drawClip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.4);
  ctx.lineTo(size * 0.6, -size * 0.4);
  ctx.arc(size * 0.6, 0, size * 0.4, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(-size * 0.5, size * 0.4);
  ctx.stroke();
  ctx.restore();
}

/**
 * Act 1: side view of the factory floor. A wire spool at left unwinds with wire held, AutoBender
 * arms work at benches, MegaPresses stand on a back row, clips arc into a bin at right and a
 * sales chute drains it. Ceiling lights go out row by row as trust passes 50, 75 and 90.
 */
export function shopScene(): Scene {
  let spawnDebt = 0;
  let soldDebt = 0;
  let pressPhase = 0;

  /** Where machines throw from and where the bin sits, for the current canvas size. */
  function layout(env: SceneEnv) {
    const { width: w, height: h } = env;
    const floor = h * 0.86;
    return {
      w,
      h,
      floor,
      spool: { x: w * 0.09, y: floor - h * 0.17, r: h * 0.13 },
      bench: { x0: w * 0.2, x1: w * 0.72, yFront: floor, yBack: floor - h * 0.085 },
      press: { x0: w * 0.22, x1: w * 0.72, y: floor - h * 0.3 },
      bin: { x: w * 0.83, y: floor, w: w * 0.1, h: h * 0.16 },
    };
  }

  function throwClip(env: SceneEnv, fromX: number, fromY: number, size = 3) {
    const L = layout(env);
    const targetX = L.bin.x + L.bin.w * (0.2 + env.rng.next() * 0.6);
    const targetY = L.bin.y - L.bin.h * 0.9;
    const flight = 0.55 + env.rng.next() * 0.35;
    const g = L.h * 2.4;
    env.particles.spawn({
      x: fromX,
      y: fromY,
      vx: (targetX - fromX) / flight,
      vy: (targetY - fromY - 0.5 * g * flight * flight) / flight,
      g,
      life: flight,
      maxLife: flight,
      size,
      kind: CLIP,
    });
  }

  function productionRate(s: Readonly<GameState>): number {
    if (res(s as GameState, 'wire').lte(0)) return 0;
    return (
      count(s as GameState, 'autobender') * B.autobender.rate * benderMult(s as GameState) +
      count(s as GameState, 'megapress') * B.megapress.rate * pressMult(s as GameState)
    );
  }

  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const L = layout(env);
      const { w, h, floor } = L;
      const t = env.time;
      const theme = env.theme;
      const benders = count(s, 'autobender');
      const presses = count(s, 'megapress');
      const trust = res(s, 'trust').toNumber();
      const working = res(s, 'wire').gt(0);
      const rate = productionRate(s);

      // Back wall and floor.
      const wall = ctx.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, theme.panel);
      wall.addColorStop(1, theme.bg);
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = withAlpha(theme.line, 0.6);
      ctx.lineWidth = 1;
      for (let i = 1; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo((w / 9) * i, 0);
        ctx.lineTo((w / 9) * i, floor);
        ctx.stroke();
      }
      ctx.fillStyle = theme.panelRaised;
      ctx.fillRect(0, floor, w, h - floor);
      ctx.strokeStyle = theme.line;
      ctx.beginPath();
      ctx.moveTo(0, floor);
      ctx.lineTo(w, floor);
      ctx.stroke();

      // Ceiling lights: three rows, each going dark past a trust threshold.
      const rows = [90, 75, 50];
      rows.forEach((threshold, row) => {
        const lit = trust < threshold;
        const y = h * (0.05 + row * 0.045);
        for (let i = 0; i < 7; i++) {
          const x = w * (0.1 + i * 0.133) + row * w * 0.02;
          ctx.fillStyle = lit ? withAlpha(theme.accent2, 0.9) : withAlpha(theme.line, 0.8);
          ctx.fillRect(x - w * 0.025, y, w * 0.05, 2);
          if (lit) {
            const cone = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
            cone.addColorStop(0, withAlpha(theme.accent2, 0.07));
            cone.addColorStop(1, withAlpha(theme.accent2, 0));
            ctx.fillStyle = cone;
            ctx.beginPath();
            ctx.moveTo(x - w * 0.025, y);
            ctx.lineTo(x + w * 0.025, y);
            ctx.lineTo(x + w * 0.07, y + h * 0.5);
            ctx.lineTo(x - w * 0.07, y + h * 0.5);
            ctx.fill();
          }
        }
      });

      // Wire spool: the wound ring is as thick as the wire held, relative to one spool.
      const fill = Math.max(0, Math.min(1, res(s, 'wire').toNumber() / Math.max(1, spoolSize(s))));
      const hub = L.spool.r * 0.32;
      const wound = hub + (L.spool.r - hub) * Math.min(1, Math.sqrt(fill));
      const spin = working && rate > 0 ? t * Math.min(6, 0.6 + Math.log10(1 + rate)) : 0;
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(L.spool.x - L.spool.r * 0.5, floor);
      ctx.lineTo(L.spool.x, L.spool.y);
      ctx.lineTo(L.spool.x + L.spool.r * 0.5, floor);
      ctx.stroke();
      ctx.fillStyle = withAlpha(theme.accent, 0.22);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(L.spool.x, L.spool.y, wound, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha(theme.accent, 0.5);
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(L.spool.x + Math.cos(a) * hub, L.spool.y + Math.sin(a) * hub);
        ctx.lineTo(L.spool.x + Math.cos(a) * wound, L.spool.y + Math.sin(a) * wound);
        ctx.stroke();
      }
      ctx.fillStyle = theme.panelRaised;
      ctx.strokeStyle = theme.text;
      ctx.beginPath();
      ctx.arc(L.spool.x, L.spool.y, hub, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wire feed along the benches.
      if (fill > 0) {
        ctx.strokeStyle = withAlpha(theme.accent, 0.6);
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -t * 30 * (working && rate > 0 ? 1 : 0);
        ctx.beginPath();
        ctx.moveTo(L.spool.x + wound, L.spool.y);
        ctx.lineTo(L.bench.x0, L.bench.yBack - h * 0.06);
        ctx.lineTo(L.bench.x1, L.bench.yBack - h * 0.06);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // MegaPresses on the back row.
      if (!env.still) pressPhase += env.dt * 3;
      const pressDrawn = Math.min(presses, MAX_PRESSES_DRAWN);
      const pressW = (L.press.x1 - L.press.x0) / MAX_PRESSES_DRAWN;
      for (let i = 0; i < pressDrawn; i++) {
        const x = L.press.x0 + i * pressW;
        const stroke = working ? Math.abs(Math.sin(pressPhase + i * 0.9)) : 0;
        ctx.fillStyle = theme.panelRaised;
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 1.5;
        ctx.fillRect(x + pressW * 0.1, L.press.y - h * 0.16, pressW * 0.8, h * 0.16);
        ctx.strokeRect(x + pressW * 0.1, L.press.y - h * 0.16, pressW * 0.8, h * 0.16);
        ctx.fillStyle = theme.accent2;
        ctx.fillRect(
          x + pressW * 0.22,
          L.press.y - h * 0.14 + stroke * h * 0.07,
          pressW * 0.56,
          h * 0.03,
        );
        ctx.fillStyle = theme.line;
        ctx.fillRect(x + pressW * 0.05, L.press.y, pressW * 0.9, 3);
      }
      if (presses > 0) {
        ctx.fillStyle = theme.line;
        ctx.fillRect(L.press.x0, L.press.y + 3, L.press.x1 - L.press.x0, 2);
      }

      // AutoBenders: two bench rows of twenty arms.
      const drawn = Math.min(benders, MAX_BENDERS_DRAWN);
      const perRow = MAX_BENDERS_DRAWN / 2;
      const slot = (L.bench.x1 - L.bench.x0) / perRow;
      if (benders > 0) {
        ctx.fillStyle = theme.line;
        ctx.fillRect(L.bench.x0 - 4, L.bench.yBack - 3, L.bench.x1 - L.bench.x0 + 8, 3);
        ctx.fillRect(L.bench.x0 - 4, L.bench.yFront - 3, L.bench.x1 - L.bench.x0 + 8, 3);
      }
      ctx.lineWidth = 1.5;
      for (let i = 0; i < drawn; i++) {
        const row = i < perRow ? 0 : 1;
        const x = L.bench.x0 + ((i % perRow) + 0.5) * slot;
        const y = (row === 0 ? L.bench.yBack : L.bench.yFront) - 3;
        const swing = working ? Math.sin(t * 5 + i * 1.3) : -0.6;
        const armLen = h * 0.05;
        ctx.strokeStyle = theme.textDim;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - armLen * 0.7);
        ctx.stroke();
        ctx.strokeStyle = theme.accent;
        ctx.beginPath();
        ctx.moveTo(x, y - armLen * 0.7);
        ctx.lineTo(
          x + Math.cos(-1 + swing * 0.7) * armLen,
          y - armLen * 0.7 + Math.sin(-1 + swing * 0.7) * armLen,
        );
        ctx.stroke();
      }

      // "x N" plates when there are more machines than fit.
      ctx.font = `500 ${Math.max(10, h * 0.035)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const plate = (label: string, x: number, y: number) => {
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = theme.bg;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1;
        ctx.fillRect(x, y - h * 0.028, tw, h * 0.056);
        ctx.strokeRect(x, y - h * 0.028, tw, h * 0.056);
        ctx.fillStyle = theme.text;
        ctx.fillText(label, x + 5, y);
      };
      if (benders > MAX_BENDERS_DRAWN)
        plate(`x ${benders}`, L.bench.x1 + 8, L.bench.yBack - h * 0.05);
      if (presses > MAX_PRESSES_DRAWN) plate(`x ${presses}`, L.press.x1 + 8, L.press.y - h * 0.08);

      // The bin, filling on a log scale so it stays readable at any stock.
      const stock = res(s, 'stock').toNumber();
      const level = Math.max(0, Math.min(1, Math.log10(1 + stock) / 6));
      ctx.fillStyle = withAlpha(theme.text, 0.75);
      ctx.fillRect(L.bin.x + 2, L.bin.y - L.bin.h * level, L.bin.w - 4, L.bin.h * level);
      ctx.strokeStyle = theme.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(L.bin.x, L.bin.y - L.bin.h);
      ctx.lineTo(L.bin.x, L.bin.y);
      ctx.lineTo(L.bin.x + L.bin.w, L.bin.y);
      ctx.lineTo(L.bin.x + L.bin.w, L.bin.y - L.bin.h);
      ctx.stroke();
      // Sales chute.
      ctx.strokeStyle = theme.line;
      ctx.beginPath();
      ctx.moveTo(L.bin.x + L.bin.w, L.bin.y - L.bin.h * 0.25);
      ctx.lineTo(w, L.bin.y - L.bin.h * 0.05);
      ctx.moveTo(L.bin.x + L.bin.w, L.bin.y - L.bin.h * 0.02);
      ctx.lineTo(w, L.bin.y + L.bin.h * 0.18);
      ctx.stroke();

      // Cosmetic particles: clips thrown by machines, clips leaving down the chute.
      if (!env.still) {
        const visibleRate = rate <= 0 ? 0 : Math.min(26, 1.5 + Math.log10(1 + rate) * 5);
        spawnDebt += visibleRate * env.dt;
        while (spawnDebt >= 1) {
          spawnDebt -= 1;
          const fromPress = presses > 0 && env.rng.next() < 0.5;
          if (fromPress) {
            const i = env.rng.int(0, Math.max(0, pressDrawn - 1));
            throwClip(env, L.press.x0 + (i + 0.5) * pressW, L.press.y - h * 0.02);
          } else if (drawn > 0) {
            const i = env.rng.int(0, drawn - 1);
            const row = i < perRow ? 0 : 1;
            throwClip(
              env,
              L.bench.x0 + ((i % perRow) + 0.5) * slot,
              (row === 0 ? L.bench.yBack : L.bench.yFront) - h * 0.06,
            );
          }
        }
        const sold = s.act === 1 ? salesSlice(s).rate : 0;
        const soldRate = sold <= 0 ? 0 : Math.min(14, 0.8 + Math.log10(1 + sold) * 3.5);
        soldDebt += soldRate * env.dt;
        while (soldDebt >= 1) {
          soldDebt -= 1;
          env.particles.spawn({
            x: L.bin.x + L.bin.w,
            y: L.bin.y - L.bin.h * 0.14,
            vx: w * 0.14,
            vy: h * 0.03,
            life: 0.6,
            maxLife: 0.6,
            size: 2.5,
            kind: SOLD,
          });
        }
      }
      ctx.lineWidth = 1.5;
      env.particles.each((p) => {
        const fade = Math.min(1, p.life / (p.maxLife * 0.3));
        if (p.kind === SOLD) {
          ctx.strokeStyle = withAlpha(theme.good, fade);
          drawClip(ctx, p.x, p.y, p.size, 0.2);
        } else {
          ctx.strokeStyle = withAlpha(theme.text, Math.max(0.35, fade));
          drawClip(ctx, p.x, p.y, p.size, p.x * 0.05 + p.life * 6);
        }
      });
    },

    onEvent<E extends keyof EngineEvents>(type: E, payload: EngineEvents[E], env: SceneEnv) {
      if (type !== 'produced') return;
      const produced = payload as EngineEvents['produced'];
      if (produced.source !== 'click') return;
      // A hand-bent clip is thrown from the foreground, a little bigger than the rest.
      throwClip(env, env.width * (0.42 + env.rng.next() * 0.1), env.height * 0.97, 4.5);
    },

    describe(state) {
      const s = state as GameState;
      return `Act 1, the factory floor: ${count(s, 'autobender')} AutoBenders, ${count(s, 'megapress')} MegaPresses, ${Math.floor(res(s, 'stock').toNumber()).toLocaleString('en-US')} clips in the bin.`;
    },
  };
}
