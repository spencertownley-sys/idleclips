import { useRef } from 'react';
import type { ProbesView } from '../../engine/modules/probes';
import { useFormat, useSnap } from '../hooks';
import { act } from '../store';
import { HoldButton } from '../components/HoldButton';

const SIZE = 300;
const C = SIZE / 2;
const R_IN = 34;
const R_OUT = 128;
/** Spoke length is drawn on a fixed scale so points read the same at any trust level. */
const SCALE_MAX = 12;

/**
 * Radial probe designer: one spoke per stat. Drag a spoke outward to add a point and inward to
 * take one back, or use the + and − buttons. Points move between stats freely.
 */
export function RadialDesigner({ id = 'probes' }: { id?: string }) {
  const view = useSnap((s) => s.minigames[id] as ProbesView | undefined);
  const format = useFormat();
  const drag = useRef<{ stat: string; from: number } | null>(null);
  if (!view?.unlocked) return null;
  const n = view.stats.length;
  const free = view.trust - view.used;
  const angle = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const radius = (level: number) =>
    R_IN + ((R_OUT - R_IN) * Math.min(level, SCALE_MAX)) / SCALE_MAX;
  const move = (stat: string, delta: 1 | -1) =>
    act({ type: 'allocate', stat: `${id}.${stat}`, delta });

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * SIZE - C;
    const y = ((e.clientY - box.top) / box.height) * SIZE - C;
    const dist = Math.hypot(x, y);
    const step = (R_OUT - R_IN) / SCALE_MAX;
    while (dist - d.from > step) {
      if (!move(d.stat, 1).ok) break;
      d.from += step;
    }
    while (d.from - dist > step) {
      if (!move(d.stat, -1).ok) break;
      d.from -= step;
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="probe-designer">
      <div className="flex flex-wrap items-center gap-4">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="max-w-full shrink-0 touch-none select-none"
          role="img"
          aria-label={`Probe design: ${view.stats.map((st) => `${st.name} ${st.points + st.bonus}`).join(', ')}`}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
        >
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <circle
              key={f}
              cx={C}
              cy={C}
              r={R_IN + (R_OUT - R_IN) * f}
              fill="none"
              stroke="var(--line)"
              strokeOpacity={0.2}
            />
          ))}
          <polygon
            points={view.stats
              .map(
                (st, i) =>
                  `${C + Math.cos(angle(i)) * radius(st.points + st.bonus)},${C + Math.sin(angle(i)) * radius(st.points + st.bonus)}`,
              )
              .join(' ')}
            fill="var(--accent)"
            fillOpacity={0.15}
            stroke="var(--accent)"
            strokeWidth={2}
          />
          {view.stats.map((st, i) => {
            const a = angle(i);
            const level = st.points + st.bonus;
            const x = C + Math.cos(a) * radius(level);
            const y = C + Math.sin(a) * radius(level);
            const lx = C + Math.cos(a) * (R_OUT + 16);
            const ly = C + Math.sin(a) * (R_OUT + 16);
            return (
              <g key={st.id} opacity={st.locked ? 0.35 : 1}>
                <line
                  x1={C + Math.cos(a) * R_IN}
                  y1={C + Math.sin(a) * R_IN}
                  x2={C + Math.cos(a) * R_OUT}
                  y2={C + Math.sin(a) * R_OUT}
                  stroke="var(--line)"
                  strokeOpacity={0.45}
                />
                <circle
                  cx={x}
                  cy={y}
                  r={9}
                  fill="var(--panel)"
                  stroke="var(--accent)"
                  strokeWidth={3}
                  style={{ cursor: st.locked ? 'not-allowed' : 'grab' }}
                  onPointerDown={(e) => {
                    if (st.locked) return;
                    (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(
                      e.pointerId,
                    );
                    drag.current = { stat: st.id, from: radius(level) };
                  }}
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="var(--text)"
                >
                  {st.name}
                </text>
              </g>
            );
          })}
          <text
            x={C}
            y={C - 4}
            textAnchor="middle"
            fontSize={20}
            fontWeight={700}
            fill="var(--text)"
          >
            {view.used}/{view.trust}
          </text>
          <text x={C} y={C + 14} textAnchor="middle" fontSize={10} fill="var(--text-dim)">
            points
          </text>
        </svg>
        <ul className="grid min-w-[200px] flex-1 grid-cols-1 gap-1.5">
          {view.stats.map((st) => (
            <li key={st.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">{st.name}</span>
                <span className="block truncate text-xs text-dim">
                  {st.locked ? 'Locked' : st.effect}
                </span>
              </span>
              <HoldButton
                aria-label={`Remove a point from ${st.name}`}
                disabled={st.locked || st.points === 0}
                onPress={() => move(st.id, -1)}
                className="h-11 w-11 rounded-theme border border-line text-ink disabled:opacity-30"
              >
                −
              </HoldButton>
              <span className="num w-8 text-center text-ink" data-testid={`probe-${st.id}`}>
                {st.points}
                {st.bonus > 0 && <span className="text-xs text-good">+{st.bonus}</span>}
              </span>
              <HoldButton
                aria-label={`Add a point to ${st.name}`}
                disabled={st.locked || free < 1}
                onPress={() => move(st.id, 1)}
                className="h-11 w-11 rounded-theme border border-accent font-bold text-accent disabled:border-line disabled:font-normal disabled:text-dim disabled:opacity-40"
              >
                +
              </HoldButton>
            </li>
          ))}
        </ul>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {[
          ['Alive', view.alive],
          ['Lost to hazards', view.lost.hazard],
          ['Lost to schism', view.lost.drift],
          ['Lost in battle', view.lost.battle],
        ].map(([label, value]) => (
          <div key={label} className="rounded-theme border border-line px-3 py-2">
            <dt className="text-xs text-dim">{label}</dt>
            <dd className="num font-bold text-ink">{format(value, 'int')}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-dim">
        Trust {view.trust} of {view.cap}. Drag a spoke out to add a point, in to take it back.
      </p>
    </div>
  );
}
