import { res } from '../../../engine/state';
import type { GameState } from '../../../engine/types';
import type { Scene } from '../../../ui/scene/types';
import { INK, sprout } from './palette';

/** The Question: a white page, a line of soil and one sprout waiting to be planted. */
export function endingScene(): Scene {
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      ctx.fillStyle = INK.paper;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = INK.ochre;
      ctx.fillRect(w * 0.1, h * 0.72, w * 0.8, 3);
      const planted = !!s.flags['ending.lastsprout'] && res(s, 'water').lte(0);
      const sway = env.still ? 0 : Math.sin(env.time * 1.2) * 0.05;
      ctx.save();
      ctx.translate(w / 2, h * 0.72);
      ctx.rotate(sway);
      ctx.strokeStyle = INK.green;
      ctx.fillStyle = INK.green;
      ctx.lineWidth = Math.max(2, h * 0.008);
      sprout(ctx, 0, 0, h * 0.22, planted ? 1 : 0.3);
      ctx.restore();
      const water = res(s, 'water').toNumber();
      if (s.flags['ending.lastsprout'] && water > 0) {
        ctx.font = `600 ${Math.max(12, h * 0.04)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = INK.forest;
        ctx.fillText(`${Math.ceil(water)} L of water left`, w / 2, h * 0.84);
        ctx.textAlign = 'left';
      }
    },
    describe() {
      return 'The end: a white page with one sprout in a line of soil.';
    },
  };
}
