import { useEffect, useMemo, useRef, useState } from 'react';
import type { UpgradeDef, UpgradeViewState } from '../../engine/types';
import { CostChips } from '../components/CostChips';
import { CheckIcon, CloseIcon, LockIcon } from '../components/icons';
import { useBreakpoint, useBundle, useSnap } from '../hooks';
import { buyUpgrade } from '../store';
import { GUTTER, LANE_H, layoutResearch, NODE_H, NODE_W, PAD } from './layout';

type Filter = 'all' | 'affordable' | 'owned';

const NODE_STYLE: Record<Exclude<UpgradeViewState, 'hidden'>, string> = {
  locked: 'border-dashed border-line bg-transparent text-dim',
  available: 'border-line bg-raised text-ink',
  affordable: 'border-accent bg-raised font-bold text-ink shadow-glow',
  owned: 'border-good bg-panel text-dim',
};

function useStates(
  defs: UpgradeDef[],
): Record<string, { state: UpgradeViewState; bought: number }> {
  const key = useSnap((s) =>
    defs
      .map((d) => `${s.upgrades[d.id]?.state ?? 'hidden'}:${s.upgrades[d.id]?.timesBought ?? 0}`)
      .join(','),
  );
  return useMemo(() => {
    const parts = key.split(',');
    const out: Record<string, { state: UpgradeViewState; bought: number }> = {};
    defs.forEach((d, i) => {
      const [state, bought] = (parts[i] ?? 'hidden:0').split(':');
      out[d.id] = { state: state as UpgradeViewState, bought: Number(bought) };
    });
    return out;
  }, [key, defs]);
}

function Detail({ def, onClose }: { def: UpgradeDef; onClose(): void }) {
  const view = useSnap((s) => s.upgrades[def.id]);
  const phone = useBreakpoint() === 'phone';
  if (!view) return null;
  const max = def.maxBuys ?? 1;
  const owned = view.state === 'owned';
  return (
    <aside
      data-testid="research-detail"
      aria-label={def.name}
      className={
        phone
          ? 'fixed inset-x-0 bottom-[52px] z-30 border-t border-accent bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]'
          : 'absolute right-2 top-2 z-10 w-72 rounded-theme border border-accent bg-panel p-4'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-heading text-lg font-semibold text-ink">{def.name}</h4>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-dim hover:text-ink"
        >
          <CloseIcon />
        </button>
      </div>
      <p className="text-sm text-dim">{def.description}</p>
      {view.state === 'locked' && def.hint && (
        <p className="mt-2 flex items-center gap-1 text-xs text-accent2">
          <LockIcon size={14} /> Needs: {def.hint}
        </p>
      )}
      {view.state === 'locked' && !def.hint && def.requires && (
        <p className="mt-2 flex items-center gap-1 text-xs text-accent2">
          <LockIcon size={14} /> Needs earlier research
        </p>
      )}
      {max > 1 && max < 1e6 && (
        <p className="num mt-2 text-xs text-dim">
          Bought {view.timesBought} of {max}
        </p>
      )}
      {!owned && view.cost.length > 0 && (
        <div className="mt-3 flex justify-start">
          <CostChips costs={view.cost} showHave />
        </div>
      )}
      {!owned && (
        <button
          type="button"
          data-testid="research-buy"
          aria-disabled={view.state !== 'affordable'}
          onClick={() => buyUpgrade(def.id)}
          className={`mt-3 min-h-[44px] w-full rounded-theme border px-4 text-sm ${
            view.state === 'affordable'
              ? 'border-accent bg-raised font-bold text-accent shadow-glow'
              : 'border-line text-dim'
          }`}
        >
          {view.state === 'locked'
            ? 'Locked'
            : view.state === 'affordable'
              ? 'Buy'
              : 'Not enough yet'}
        </button>
      )}
      {owned && (
        <p className="mt-3 flex items-center gap-1 text-sm text-good">
          <CheckIcon size={16} /> Owned
        </p>
      )}
    </aside>
  );
}

/** Pannable node graph in lanes. Tap a node for its sheet; filter chips dim the rest. */
export function ResearchMap() {
  const { pack } = useBundle();
  // Research nodes plus the ending chain, which sits on the map in its own lane.
  const nodes = useMemo(() => [...pack.upgrades, ...(pack.epilogue ?? [])], [pack]);
  const layout = useMemo(() => layoutResearch(nodes, pack.branches), [nodes, pack.branches]);
  const states = useStates(nodes);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(
    null,
  );
  const selectedDef = nodes.find((u) => u.id === selected);

  // Open centred on the most recently available node.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const open = nodes
      .filter((u) => states[u.id]?.state === 'available' || states[u.id]?.state === 'affordable')
      .sort((a, b) => b.n - a.n)[0];
    const pos = open ? layout.nodes[open.id] : undefined;
    if (pos)
      el.scrollTo({
        left: pos.x - el.clientWidth / 2 + NODE_W / 2,
        top: pos.y - el.clientHeight / 2,
      });
    // Only when the map mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const close = () => setSelected(null);
    window.addEventListener('ui:escape', close);
    return () => window.removeEventListener('ui:escape', close);
  }, []);

  const matches = (state: UpgradeViewState) =>
    filter === 'all' || (filter === 'affordable' ? state === 'affordable' : state === 'owned');
  const lanesShown = pack.branches.map((b) =>
    nodes.some((u) => u.branch === b.id && (states[u.id]?.state ?? 'hidden') !== 'hidden'),
  );

  return (
    <div className="relative" data-testid="research-map">
      <div role="radiogroup" aria-label="Filter research" className="mb-2 flex gap-2">
        {(['all', 'affordable', 'owned'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-[44px] min-w-[44px] rounded-full border px-3 text-xs capitalize ${
              filter === f ? 'border-accent font-bold text-accent' : 'border-line text-dim'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div
        ref={scroller}
        className="relative max-h-[460px] cursor-grab touch-pan-x touch-pan-y overflow-auto rounded-theme border border-line bg-bg active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || !scroller.current) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: scroller.current.scrollLeft,
            top: scroller.current.scrollTop,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !scroller.current) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          scroller.current.scrollLeft = d.left - dx;
          scroller.current.scrollTop = d.top - dy;
        }}
        onPointerUp={() => window.setTimeout(() => (drag.current = null), 0)}
        onPointerLeave={() => (drag.current = null)}
      >
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          {pack.branches.map((b, i) => (
            <div
              key={b.id}
              className="absolute left-0 right-0 border-b border-line/50"
              style={{ top: PAD + i * LANE_H, height: LANE_H }}
            >
              <span
                className="sticky left-0 z-[1] inline-flex h-full items-center bg-bg/90 px-3 font-heading text-[11px] uppercase tracking-widest text-dim"
                style={{ width: GUTTER - 8, opacity: lanesShown[i] ? 1 : 0.35 }}
              >
                {b.name}
              </span>
            </div>
          ))}
          <svg
            className="pointer-events-none absolute inset-0"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
          >
            {layout.edges.map((e) => {
              const from = layout.nodes[e.from];
              const to = layout.nodes[e.to];
              const a = states[e.from]?.state ?? 'hidden';
              const b = states[e.to]?.state ?? 'hidden';
              if (a === 'hidden' || b === 'hidden') return null;
              const x1 = from.x + NODE_W;
              const y1 = from.y + NODE_H / 2;
              const x2 = to.x;
              const y2 = to.y + NODE_H / 2;
              const mid = (x1 + x2) / 2;
              return (
                <path
                  key={`${e.from}-${e.to}`}
                  d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                  fill="none"
                  stroke={a === 'owned' ? 'var(--accent)' : 'var(--line)'}
                  strokeWidth={a === 'owned' ? 2 : 1.5}
                  opacity={a === 'owned' ? 0.9 : 0.8}
                />
              );
            })}
          </svg>
          {nodes.map((u) => {
            const st = states[u.id];
            if (!st || st.state === 'hidden') return null;
            const pos = layout.nodes[u.id];
            const max = u.maxBuys ?? 1;
            return (
              <button
                key={u.id}
                type="button"
                data-testid={`node-${u.id}`}
                data-state={st.state}
                aria-label={`${u.name}, ${st.state}`}
                onClick={() => {
                  if (drag.current?.moved) return;
                  setSelected(u.id);
                }}
                className={`absolute flex items-center gap-2 rounded-theme border px-2 text-left text-xs transition-[opacity,box-shadow,border-color] duration-theme ease-theme ${NODE_STYLE[st.state]} ${
                  selected === u.id ? 'ring-2 ring-accent2' : ''
                }`}
                style={{
                  left: pos.x,
                  top: pos.y,
                  width: NODE_W,
                  height: NODE_H,
                  opacity: matches(st.state) ? 1 : 0.25,
                }}
              >
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="line-clamp-2">{u.name}</span>
                </span>
                {st.state === 'owned' && <CheckIcon size={16} className="shrink-0 text-good" />}
                {st.state === 'locked' && <LockIcon size={14} className="shrink-0" />}
                {max > 1 && max < 1e6 && st.state !== 'locked' && (
                  <span className="num shrink-0 text-[10px] text-dim">
                    {st.bought}/{max}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {selectedDef && <Detail def={selectedDef} onClose={() => setSelected(null)} />}
    </div>
  );
}
