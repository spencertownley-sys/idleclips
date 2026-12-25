import { lazy, Suspense } from 'react';
import type { BuyAmount, PanelDef, WidgetDef } from '../../engine/types';
import { BulkSelector } from '../components/BulkSelector';
import { BuyButton } from '../components/BuyButton';
import { Dial } from '../components/Dial';
import { Meter } from '../components/Meter';
import { NumberTicker } from '../components/NumberTicker';
import { Sparkline } from '../components/Sparkline';
import { StatRow } from '../components/StatRow';
import { Stepper } from '../components/Stepper';
import { resourceKind, useBundle, useFormat, useSnap } from '../hooks';
import { BattleStrip } from '../minigames/BattleStrip';
import { MarketDesk } from '../minigames/MarketDesk';
import { RadialDesigner } from '../probes/RadialDesigner';
import { ResonanceRing } from '../minigames/ResonanceRing';
import { TournamentBoard } from '../minigames/TournamentBoard';
import { act } from '../store';
import { HoldButton } from '../components/HoldButton';

const ResearchMap = lazy(() =>
  import('../research/ResearchMap').then((m) => ({ default: m.ResearchMap })),
);

function bulkAmount(selection: number): BuyAmount {
  return selection === -1 ? 'max' : selection === 10 ? 10 : selection === 100 ? 100 : 1;
}

function StatWidget({ w }: { w: Extract<WidgetDef, { kind: 'stat' }> }) {
  const { pack, icons } = useBundle();
  const def = pack.resources.find((r) => r.id === w.resource);
  const amount = useSnap((s) => s.resources[w.resource]?.amount ?? '0');
  const rate = useSnap((s) => s.resources[w.resource]?.rate ?? '0');
  const Icon = def ? icons[def.icon] : undefined;
  return (
    <StatRow
      icon={Icon ? <Icon /> : undefined}
      label={w.label ?? def?.name ?? w.resource}
      value={amount}
      kind={resourceKind(def)}
      unit={def?.unit}
      rate={rate}
      testId={`stat-${w.resource}`}
    />
  );
}

function ValueWidget({ w }: { w: Extract<WidgetDef, { kind: 'value' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  return (
    <div className="flex min-h-[28px] items-center gap-2" data-testid={`value-${w.id}`}>
      <span className="text-sm text-dim">{w.label}</span>
      <span className="ml-auto">
        <NumberTicker value={value} kind={w.format} className="text-ink" />
        {w.suffix && <span className="ml-1 text-xs text-dim">{w.suffix}</span>}
      </span>
    </div>
  );
}

function TextWidget({ w }: { w: Extract<WidgetDef, { kind: 'text' }> }) {
  const text = useSnap((s) => s.texts[w.id] ?? '');
  return (
    <div className="flex min-h-[28px] items-center gap-2">
      <span className="text-sm text-dim">{w.label}</span>
      <span className="ml-auto text-sm text-ink">{text}</span>
    </div>
  );
}

function StepperWidget({ w }: { w: Extract<WidgetDef, { kind: 'stepper' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  const format = useFormat();
  return (
    <Stepper
      label={w.label}
      display={format(value, w.format)}
      canDown={value > w.min + 1e-9}
      canUp={w.max === undefined || value < w.max - 1e-9}
      onStep={(dir) => {
        const next = Math.round((value + dir * w.step) / w.step) * w.step;
        act({
          type: 'setValue',
          id: w.id,
          value: Math.max(w.min, Math.min(w.max ?? Infinity, next)),
        });
      }}
      testId={`stepper-${w.id}`}
    />
  );
}

function SliderWidget({ w }: { w: Extract<WidgetDef, { kind: 'slider' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? w.min);
  const outcomes = useSnap((s) => (w.outcomes ?? []).map((o) => s.values[o.id] ?? 0).join('|'));
  const format = useFormat();
  const values = outcomes.split('|');
  return (
    <Dial
      label={w.label}
      value={value}
      min={w.min}
      max={w.max}
      step={w.step}
      left={w.left}
      right={w.right}
      display={`${Math.round(((value - w.min) / (w.max - w.min)) * 100)}%`}
      onChange={(v) => act({ type: 'setValue', id: w.id, value: v })}
      testId={`dial-${w.id}`}
    >
      {(w.outcomes ?? []).map((o, i) => (
        <span key={o.id}>
          {o.label} <span className="num text-ink">{format(Number(values[i] ?? 0), o.format)}</span>
          {o.suffix}
        </span>
      ))}
    </Dial>
  );
}

function SparkWidget({ w }: { w: Extract<WidgetDef, { kind: 'spark' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  return (
    <div className="flex min-h-[28px] items-center gap-2">
      <span className="text-sm text-dim">{w.label}</span>
      <span className="ml-auto">
        <Sparkline value={value} label={w.label} />
      </span>
    </div>
  );
}

function BuyWidget({ w, panel }: { w: Extract<WidgetDef, { kind: 'buy' }>; panel: PanelDef }) {
  const { pack } = useBundle();
  const def = pack.buyables.find((b) => b.id === w.id);
  const view = useSnap((s) => s.buyables[w.id]);
  const selection = useSnap((s) => s.values[`bulk.${panel.id}`] ?? 1);
  if (!view || !view.visible) return null;
  return (
    <div className="flex flex-col gap-1">
      <BuyButton
        name={w.label ?? def?.name ?? w.id}
        owned={def ? view.owned : undefined}
        amount={view.amount}
        detail={view.output || def?.description}
        cost={view.cost}
        affordable={view.affordable}
        progress={view.progress}
        onBuy={() => act({ type: 'buy', id: w.id, amount: def?.bulk ? bulkAmount(selection) : 1 })}
        testId={`buy-${w.id}`}
      />
      {def?.refundable && view.owned > 0 && (
        <button
          type="button"
          onClick={() => act({ type: 'recycle', id: w.id })}
          className="min-h-[28px] self-end px-2 text-xs text-dim underline decoration-dotted hover:text-ink"
        >
          Recycle all {def.name}
        </button>
      )}
    </div>
  );
}

function ToggleWidget({ w }: { w: Extract<WidgetDef, { kind: 'toggle' }> }) {
  const on = useSnap((s) => (s.values[w.id] ?? 0) > 0);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-testid={`toggle-${w.id}`}
      onClick={() => act({ type: 'toggle', id: w.id, on: !on })}
      className="flex min-h-[44px] items-center gap-3 text-left"
    >
      <span className="text-sm text-dim">{w.label}</span>
      <span
        className={`ml-auto flex h-6 w-11 items-center rounded-full border px-0.5 transition-colors ${on ? 'border-accent bg-accent/30' : 'border-line bg-bg'}`}
      >
        <span
          className={`h-4 w-4 rounded-full transition-transform duration-theme ease-theme ${on ? 'translate-x-5 bg-accent' : 'bg-dim'}`}
        />
      </span>
      <span className="num w-7 text-xs text-ink">{on ? 'on' : 'off'}</span>
    </button>
  );
}

function MeterWidget({ w }: { w: Extract<WidgetDef, { kind: 'meter' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  const over = useSnap((s) => (w.overId ? (s.values[w.overId] ?? 0) : 0));
  const amount = useSnap((s) => (w.resource ? s.resources[w.resource]?.amount : undefined));
  const cap = useSnap((s) => (w.resource ? s.resources[w.resource]?.cap : undefined));
  const format = useFormat();
  const caption =
    amount !== undefined
      ? `${format(amount, 'int')}${cap !== undefined ? ` / ${format(cap, 'int')}` : ''}`
      : `${Math.round(value * 100)}%`;
  return <Meter value={value} label={w.label} caption={caption} tone={w.tone} over={over} />;
}

function AllocateWidget({ w }: { w: Extract<WidgetDef, { kind: 'allocate' }> }) {
  const level = useSnap((s) => s.values[w.stat] ?? 0);
  const points = useSnap((s) => s.values[w.pointsId] ?? 0);
  const can = points >= 1;
  return (
    <div className="flex min-h-[44px] items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-ink">{w.label}</span>
        <span className="block truncate text-xs text-dim">{w.hint}</span>
      </span>
      <span className="num text-lg text-ink" data-testid={`level-${w.stat}`}>
        {level}
      </span>
      <HoldButton
        aria-label={`Add ${w.label}`}
        aria-disabled={!can}
        data-testid={`allocate-${w.stat}`}
        onPress={() => act({ type: 'allocate', stat: w.stat, delta: 1 })}
        className={`num h-11 w-11 rounded-theme border text-lg transition-transform active:scale-95 ${
          can
            ? 'border-accent bg-raised font-bold text-accent shadow-glow'
            : 'border-line text-dim opacity-50'
        }`}
      >
        +
      </HoldButton>
    </div>
  );
}

function PointsWidget({ w }: { w: Extract<WidgetDef, { kind: 'points' }> }) {
  const points = useSnap((s) => s.values[w.id] ?? 0);
  return (
    <div className="flex min-h-[28px] items-center gap-2">
      <span className="text-sm text-dim">{w.label}</span>
      <span className={`num ml-auto ${points > 0 ? 'font-bold text-accent' : 'text-dim'}`}>
        {points}
      </span>
    </div>
  );
}

function BuildCard({ w }: { w: Extract<WidgetDef, { kind: 'buildcard' }> }) {
  const { pack } = useBundle();
  const key = useSnap((s) => JSON.stringify(s.choices));
  const chosen = JSON.parse(key) as Record<string, string>;
  const all = pack.choicePoints.flatMap((p) => p.options);
  const rows = pack.choicePoints
    .filter((p) => chosen[p.id])
    .map((p) => ({ point: p, option: all.find((o) => o.id === chosen[p.id]) }));
  return (
    <div>
      <p className="mb-1 text-xs uppercase tracking-widest text-dim">{w.label}</p>
      {rows.length === 0 && <p className="text-sm text-dim">Nothing chosen yet.</p>}
      <ul className="flex flex-col gap-1.5">
        {rows.map(({ point, option }) => (
          <li key={point.id} className="rounded-theme border border-line bg-raised px-3 py-2">
            <span className="block text-sm font-medium text-ink">
              {option?.name ?? chosen[point.id]}
            </span>
            <span className="block text-xs text-dim">{option?.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CustomWidget({ w }: { w: Extract<WidgetDef, { kind: 'custom' }> }) {
  const { custom } = useBundle();
  const Component = custom?.[w.key];
  return Component ? <Component /> : null;
}

function WidgetBody({ w, panel }: { w: WidgetDef; panel: PanelDef }) {
  const shown = useSnap((s) => (w.flag ? !!s.panels[w.flag] : true));
  if (!shown) return null;
  switch (w.kind) {
    case 'stat':
      return <StatWidget w={w} />;
    case 'value':
      return <ValueWidget w={w} />;
    case 'text':
      return <TextWidget w={w} />;
    case 'stepper':
      return <StepperWidget w={w} />;
    case 'slider':
      return <SliderWidget w={w} />;
    case 'spark':
      return <SparkWidget w={w} />;
    case 'buy':
      return <BuyWidget w={w} panel={panel} />;
    case 'toggle':
      return <ToggleWidget w={w} />;
    case 'meter':
      return <MeterWidget w={w} />;
    case 'allocate':
      return <AllocateWidget w={w} />;
    case 'points':
      return <PointsWidget w={w} />;
    case 'buildcard':
      return <BuildCard w={w} />;
    case 'minigame':
      return w.game === 'market' ? (
        <MarketDesk />
      ) : w.game === 'tournament' ? (
        <TournamentBoard />
      ) : (
        <ResonanceRing />
      );
    case 'probes':
      return <RadialDesigner id={w.id} />;
    case 'battle':
      return <BattleStrip id={w.id} />;
    case 'research':
      return (
        <Suspense fallback={null}>
          <ResearchMap />
        </Suspense>
      );
    case 'custom':
      return <CustomWidget w={w} />;
    case 'bulk':
      return null;
  }
}

/** A widget, with its plain-words caption when it has one. */
function Widget({ w, panel }: { w: WidgetDef; panel: PanelDef }) {
  const shown = useSnap((s) => (w.flag ? !!s.panels[w.flag] : true));
  if (!w.caption || !shown) return <WidgetBody w={w} panel={panel} />;
  return (
    <div>
      <WidgetBody w={w} panel={panel} />
      <p className="text-xs text-dim">{w.caption}</p>
    </div>
  );
}

/** Renders a panel's declarative widget list. */
export function PanelWidgets({ panel }: { panel: PanelDef }) {
  return (
    <>
      {panel.widgets.map((w, i) => (
        <Widget key={i} w={w} panel={panel} />
      ))}
    </>
  );
}

/** The bulk selector for a panel's header, when the panel declares one. */
export function PanelBulk({ panel }: { panel: PanelDef }) {
  const selection = useSnap((s) => s.values[`bulk.${panel.id}`] ?? 1);
  if (!panel.widgets.some((w) => w.kind === 'bulk')) return null;
  return (
    <BulkSelector
      value={selection}
      onChange={(v) => act({ type: 'setValue', id: `bulk.${panel.id}`, value: v })}
    />
  );
}
