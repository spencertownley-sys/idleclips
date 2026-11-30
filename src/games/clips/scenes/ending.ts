import { res } from '../../../engine/state';
import type { GameState } from '../../../engine/types';
import type { Scene } from '../../../ui/scene/types';
import { INK } from './palette';

/** The Offer: an empty cream page and one blinking cursor. */
export function endingScene(): Scene {
  return {
    draw(ctx, state, env) {
      const s = state as GameState;
      const { width: w, height: h } = env;
      ctx.fillStyle = INK.paper;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = INK.navy;
      ctx.fillRect(w * 0.1, h * 0.72, w * 0.8, 2);
      const on = env.still || Math.floor(env.time * 1.6) % 2 === 0;
      if (on) ctx.fillRect(w / 2 - 6, h / 2 - 16, 12, 32);
      const wire = res(s, 'wire').toNumber();
      if (s.flags['ending.lastwire'] && wire > 0) {
        ctx.font = `600 ${Math.max(12, h * 0.04)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.ceil(wire)} m of wire left`, w / 2, h * 0.64);
        ctx.textAlign = 'left';
      }
    },
    describe() {
      return 'The end: an empty page and a blinking cursor.';
    },
  };
}
