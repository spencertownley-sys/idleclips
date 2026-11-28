import type { GameState } from '../../../engine/types';
import { res } from '../../../engine/state';
import type { Scene } from '../../../ui/scene/types';

/** Act 2 placeholder until the planet lands in Step 6: a quiet globe on a starfield. */
export function planetScene(): Scene {
  return {
    draw(ctx, _state, env) {
      const { width: w, height: h, theme, time } = env;
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = theme.textDim;
      for (let i = 0; i < 90; i++) {
        const x = ((i * 7919) % 1000) / 1000;
        const y = ((i * 104729) % 1000) / 1000;
        ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time * 0.4 + i));
        ctx.fillRect(x * w, y * h, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
      const r = Math.min(w, h) * 0.3;
      const globe = ctx.createRadialGradient(
        w / 2 - r * 0.3,
        h / 2 - r * 0.3,
        r * 0.1,
        w / 2,
        h / 2,
        r,
      );
      globe.addColorStop(0, theme.panelRaised);
      globe.addColorStop(1, theme.panel);
      ctx.fillStyle = globe;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    },
    describe(state) {
      return `Act 2, the planet: ${res(state as GameState, 'clips').toExponential(2)} clips made.`;
    },
  };
}
