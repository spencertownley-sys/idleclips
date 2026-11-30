import { useEffect, useRef } from 'react';
import {
  emitterValue,
  type ResonanceSlice,
  type ResonanceView,
} from '../../engine/modules/resonance';
import { useBundle, useFormat, useSnap } from '../hooks';
import { act, getEngine, useUi } from '../store';

/** Mixes the danger and accent colours by `k` in 0..1. */
function glowColor(k: number): string {
  return `color-mix(in srgb, var(--accent) ${Math.round(k * 100)}%, var(--danger))`;
}

/** Concentric rings that swell with each emitter, one Pulse button, and a gauge from -1 to +1. */
export function ResonanceRing() {
  const { pack } = useBundle();
  const view = useSnap((s) => s.minigames.resonance as ResonanceView | undefined);
  const format = useFormat();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gaugeRef = useRef<HTMLSpanElement>(null);
  const emitters = view?.emitters;
  const count = view?.active ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !emitters || count === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 180;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const styles = getComputedStyle(canvas);
    const accent = styles.getPropertyValue('--accent').trim() || '#38e1ff';
    const danger = styles.getPropertyValue('--danger').trim() || '#ff4d6d';
    const line = styles.getPropertyValue('--line').trim() || '#22314f';
    let raf = 0;
    let timer = 0;

    const draw = () => {
      const engine = getEngine();
      const slice = engine?.getState().systems.resonance as ResonanceSlice | undefined;
      const t = slice?.t ?? 0;
      let sum = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const c = size / 2;
      const maxR = c - 6;
      for (let i = 0; i < count; i++) {
        const v = emitterValue(t, emitters[i]);
        sum += v;
        const base = ((i + 1) / (count + 0.5)) * maxR;
        const r = Math.max(2, base + v * (maxR / (count + 1)) * 0.45);
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.strokeStyle = v >= 0 ? accent : danger;
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(v);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const norm = sum / count;
      ctx.beginPath();
      ctx.arc(c, c, 5 + Math.abs(norm) * 6, 0, Math.PI * 2);
      ctx.fillStyle = norm >= 0 ? accent : danger;
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
      const gauge = gaugeRef.current;
      if (gauge) {
        gauge.style.left = `${50 + norm * 50}%`;
        gauge.style.background = glowColor((norm + 1) / 2);
      }
    };

    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (useUi.getState().settings.reducedMotion) {
      draw();
      timer = window.setInterval(draw, 250);
    } else {
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
    };
  }, [emitters, count]);

  if (!view?.unlocked) return null;
  const unit = pack.text['resonance.unit'] ?? '';
  return (
    <div className="flex flex-wrap items-center gap-4" data-testid="resonance">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${view.active} emitters, current sum ${view.sum.toFixed(1)}`}
        className="h-[180px] w-[180px] shrink-0 rounded-theme"
      />
      <div className="flex min-w-[160px] flex-1 flex-col gap-3">
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-dim">
            <span>-1</span>
            <span>sum</span>
            <span>+1</span>
          </div>
          <div className="relative h-2 rounded-full border border-line bg-bg">
            <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
            <span
              ref={gaugeRef}
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: '50%' }}
            />
          </div>
        </div>
        <button
          type="button"
          data-testid="resonance-pulse"
          aria-disabled={!view.ready}
          onPointerDown={(e) => {
            if (e.button === 0) act({ type: 'minigame', game: 'resonance', op: 'pulse' });
          }}
          onClick={(e) => {
            if (e.detail === 0) act({ type: 'minigame', game: 'resonance', op: 'pulse' });
          }}
          className="h-20 select-none rounded-theme border-2 border-accent bg-raised font-heading text-lg font-semibold uppercase tracking-[0.2em] text-accent shadow-glow transition-transform duration-75 active:scale-[0.97]"
        >
          {pack.text['resonance.pulse'] ?? 'Pulse'}
        </button>
        <p className="num text-sm text-dim">
          Last:{' '}
          <span className={view.last >= 0 ? 'text-good' : 'text-danger'}>
            {view.last >= 0 ? '+' : '−'}
            {format(Math.abs(view.last), 'int')} {unit}
          </span>
          <span className="ml-2 text-xs">
            {view.active} emitter{view.active === 1 ? '' : 's'}
          </span>
        </p>
      </div>
    </div>
  );
}
