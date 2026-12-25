import type { ReactNode } from 'react';
import type { BattlesView } from '../../engine/modules/battles';
import type { MarketView } from '../../engine/modules/market';
import type { ProbesView } from '../../engine/modules/probes';
import type { ResonanceView } from '../../engine/modules/resonance';
import type { TournamentView } from '../../engine/modules/tournament';
import type { BuyAmount, PanelDef, SnapCost, WidgetDef } from '../../engine/types';
import { resourceKind, useBundle, useFormat, useSnap } from '../hooks';
import { act } from '../store';
import { HelpButton } from '../components/HelpButton';
import { HoldButton } from '../components/HoldButton';

/**
 * Text renderings of every declarative widget. Plain labels, numbers and buttons: no icons,
 * meters are ASCII bars, sliders are native range inputs.
 */

export function Btn({
  children,
  onClick,
  disabled,
  testId,
  label,
  hold,
}: {
  children: ReactNode;
  onClick(): void;
  disabled?: boolean;
  testId?: string;
  label?: string;
  /** Repeats while held. */
  hold?: boolean;
}) {
  if (hold)
    return (
      <HoldButton
        className="cl-btn"
        aria-disabled={disabled || undefined}
        aria-label={label}
        data-testid={testId}
        onPress={onClick}
      >
        {children}
      </HoldButton>
    );
  return (
    <button
      type="button"
      className="cl-btn"
      aria-disabled={disabled || undefined}
      aria-label={label}
      data-testid={testId}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {children}
    </button>
  );
}

/** "123 clips, $4.50" style cost text. */
export function useCostText(): (costs: SnapCost[]) => string {
  const { pack } = useBundle();
  const format = useFormat();
  return (costs) =>
    costs
      .map((c) => {
        const def = pack.resources.find((r) => r.id === c.resource);
        const kind = resourceKind(def);
        if (kind === 'money') return format(c.amount, 'money');
        return `${format(c.amount, kind)} ${(def?.name ?? c.resource).toLowerCase()}`;
      })
      .join(', ');
}

function bar(fraction: number, width = 20): string {
  const f = Math.max(0, Math.min(1, fraction));
  const full = Math.round(f * width);
  return `[${'#'.repeat(full)}${'.'.repeat(width - full)}]`;
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cl-line">
      {label}: {children}
    </div>
  );
}

function Stat({ w }: { w: Extract<WidgetDef, { kind: 'stat' }> }) {
  const { pack } = useBundle();
  const def = pack.resources.find((r) => r.id === w.resource);
  const amount = useSnap((s) => s.resources[w.resource]?.amount ?? '0');
  const rate = useSnap((s) => Number(s.resources[w.resource]?.rate ?? 0));
  const format = useFormat();
  const kind = resourceKind(def);
  return (
    <div className="cl-line" data-testid={`stat-${w.resource}`}>
      {w.label ?? def?.name ?? w.resource}: {format(amount, kind)}
      {def?.unit ? ` ${def.unit}` : ''}
      {rate !== 0 && (
        <span className="cl-dim">
          {' '}
          ({rate > 0 ? '+' : ''}
          {format(rate, kind === 'int' ? 'number' : kind)}/s)
        </span>
      )}
    </div>
  );
}

function Value({ w }: { w: Extract<WidgetDef, { kind: 'value' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  const format = useFormat();
  return (
    <Line label={w.label}>
      {format(value, w.format)}
      {w.suffix ?? ''}
    </Line>
  );
}

function Stepper({ w }: { w: Extract<WidgetDef, { kind: 'stepper' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  const format = useFormat();
  const set = (dir: 1 | -1) => {
    const next = Math.round((value + dir * w.step) / w.step) * w.step;
    act({ type: 'setValue', id: w.id, value: Math.max(w.min, Math.min(w.max ?? Infinity, next)) });
  };
  return (
    <div className="cl-line" data-testid={`stepper-${w.id}`}>
      {w.label}: {format(value, w.format)}{' '}
      <Btn hold onClick={() => set(-1)} disabled={value <= w.min + 1e-9} label={`Lower ${w.label}`}>
        lower
      </Btn>{' '}
      <Btn
        hold
        onClick={() => set(1)}
        disabled={w.max !== undefined && value >= w.max - 1e-9}
        label={`Raise ${w.label}`}
      >
        raise
      </Btn>
    </div>
  );
}

function Slider({ w }: { w: Extract<WidgetDef, { kind: 'slider' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? w.min);
  const outcomes = useSnap((s) => (w.outcomes ?? []).map((o) => s.values[o.id] ?? 0).join('|'));
  const format = useFormat();
  const values = outcomes.split('|');
  const pct = Math.round(((value - w.min) / (w.max - w.min)) * 100);
  return (
    <div className="cl-block" data-testid={`dial-${w.id}`}>
      <div className="cl-line">
        {w.label}: {pct}%
      </div>
      <div className="cl-line cl-slider">
        <span>{w.left}</span>
        <input
          type="range"
          min={w.min}
          max={w.max}
          step={w.step}
          value={value}
          aria-label={w.label}
          onChange={(e) => act({ type: 'setValue', id: w.id, value: Number(e.target.value) })}
        />
        <span>{w.right}</span>
      </div>
      {(w.outcomes ?? []).map((o, i) => (
        <div key={o.id} className="cl-line cl-dim">
          {o.label}: {format(Number(values[i] ?? 0), o.format)}
          {o.suffix ?? ''}
        </div>
      ))}
    </div>
  );
}

function bulkAmount(selection: number): BuyAmount {
  return selection === -1 ? 'max' : selection === 10 ? 10 : selection === 100 ? 100 : 1;
}

function Buy({ w, panel }: { w: Extract<WidgetDef, { kind: 'buy' }>; panel: PanelDef }) {
  const { pack } = useBundle();
  const def = pack.buyables.find((b) => b.id === w.id);
  const view = useSnap((s) => s.buyables[w.id]);
  const selection = useSnap((s) => s.values[`bulk.${panel.id}`] ?? 1);
  const costText = useCostText();
  if (!view || !view.visible) return null;
  const name = w.label ?? def?.name ?? w.id;
  return (
    <div className="cl-block">
      <div className="cl-line">
        <Btn
          hold
          onClick={() =>
            act({ type: 'buy', id: w.id, amount: def?.bulk ? bulkAmount(selection) : 1 })
          }
          disabled={!view.affordable}
          testId={`buy-${w.id}`}
        >
          {name}
          {view.amount > 1 ? ` x${view.amount}` : ''}
        </Btn>{' '}
        {def ? <span data-testid={`owned-${w.id}`}>{view.owned} owned</span> : null}
        {view.cost.length > 0 && <span className="cl-dim"> · cost {costText(view.cost)}</span>}
      </div>
      {(view.output || def?.description) && (
        <div className="cl-line cl-dim cl-indent">{view.output || def?.description}</div>
      )}
      {def?.refundable && view.owned > 0 && (
        <div className="cl-line cl-indent">
          <Btn onClick={() => act({ type: 'recycle', id: w.id })}>recycle all</Btn>
        </div>
      )}
    </div>
  );
}

function Toggle({ w }: { w: Extract<WidgetDef, { kind: 'toggle' }> }) {
  const on = useSnap((s) => (s.values[w.id] ?? 0) > 0);
  return (
    <label className="cl-line cl-check" data-testid={`toggle-${w.id}`}>
      <input
        type="checkbox"
        checked={on}
        onChange={() => act({ type: 'toggle', id: w.id, on: !on })}
      />{' '}
      {w.label}
    </label>
  );
}

function MeterW({ w }: { w: Extract<WidgetDef, { kind: 'meter' }> }) {
  const value = useSnap((s) => s.values[w.id] ?? 0);
  const over = useSnap((s) => (w.overId ? (s.values[w.overId] ?? 0) : 0));
  const amount = useSnap((s) => (w.resource ? s.resources[w.resource]?.amount : undefined));
  const cap = useSnap((s) => (w.resource ? s.resources[w.resource]?.cap : undefined));
  const format = useFormat();
  const caption =
    amount !== undefined
      ? `${format(amount, 'int')}${cap !== undefined ? ` / ${format(cap, 'int')}` : ''}`
      : `${Math.round(value * 100)}%`;
  return (
    <div className="cl-line">
      {w.label}: {caption} <span className="cl-bar">{bar(value)}</span>
      {over > 0 && <span className="cl-dim"> +{Math.round(over * 100)}% over</span>}
    </div>
  );
}

function Allocate({ w }: { w: Extract<WidgetDef, { kind: 'allocate' }> }) {
  const level = useSnap((s) => s.values[w.stat] ?? 0);
  const points = useSnap((s) => s.values[w.pointsId] ?? 0);
  return (
    <div className="cl-line">
      {w.label}: <span data-testid={`level-${w.stat}`}>{level}</span>{' '}
      <Btn
        hold
        onClick={() => act({ type: 'allocate', stat: w.stat, delta: 1 })}
        disabled={points < 1}
        testId={`allocate-${w.stat}`}
        label={`Add ${w.label}`}
      >
        +
      </Btn>{' '}
      <span className="cl-dim">{w.hint}</span>
    </div>
  );
}

function BuildList({ w }: { w: Extract<WidgetDef, { kind: 'buildcard' }> }) {
  const { pack } = useBundle();
  const key = useSnap((s) => JSON.stringify(s.choices));
  const chosen = JSON.parse(key) as Record<string, string>;
  const all = pack.choicePoints.flatMap((p) => p.options);
  const rows = pack.choicePoints.filter((p) => chosen[p.id]);
  return (
    <div className="cl-block">
      <div className="cl-line">{w.label}:</div>
      {rows.length === 0 && <div className="cl-line cl-dim cl-indent">none yet</div>}
      {rows.map((p) => {
        const o = all.find((x) => x.id === chosen[p.id]);
        return (
          <div key={p.id} className="cl-line cl-indent">
            {o?.name ?? chosen[p.id]} <span className="cl-dim">- {o?.description}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------- mini-games */

const mg = (game: 'market' | 'tournament' | 'resonance', op: string, args?: unknown) =>
  act({ type: 'minigame', game, op, args });

function Market() {
  const view = useSnap((s) => s.minigames.market as MarketView | undefined);
  const format = useFormat();
  const { pack } = useBundle();
  if (!view?.unlocked) return null;
  const upgradeName =
    pack.resources.find((r) => r.id === view.upgradeCurrency)?.name.toLowerCase() ??
    view.upgradeCurrency;
  return (
    <div className="cl-block" data-testid="market-desk">
      <div className="cl-line">
        Balance {format(view.balance, 'money')} · invested {format(view.invested, 'money')} · total{' '}
        {format(view.total, 'money')}
      </div>
      <div className="cl-line">
        Risk:{' '}
        {view.risks.map((r, i) => (
          <span key={r}>
            <Btn onClick={() => mg('market', 'risk', { risk: i })}>
              {view.risk === i ? `[${r}]` : r}
            </Btn>{' '}
          </span>
        ))}
      </div>
      <div className="cl-line">
        <Btn hold onClick={() => mg('market', 'deposit', { fraction: 0.1 })}>
          deposit 10%
        </Btn>{' '}
        <Btn hold onClick={() => mg('market', 'deposit', { fraction: 1 })}>
          deposit all
        </Btn>{' '}
        <Btn onClick={() => mg('market', 'withdraw')} disabled={view.balance <= 0}>
          withdraw
        </Btn>
      </div>
      {view.positions.map((p) => (
        <div key={p.sym} className="cl-line cl-indent">
          {p.sym.padEnd(5, ' ')} {format(p.value, 'money')}
        </div>
      ))}
      <div className="cl-line">
        <Btn onClick={() => mg('market', 'upgrade')} disabled={!view.canUpgrade}>
          improve the desk
        </Btn>{' '}
        <span className="cl-dim">
          level {view.level} · {format(view.upgradeCost, 'int')} {upgradeName}
        </span>
      </div>
    </div>
  );
}

function Tournament() {
  const view = useSnap((s) => s.minigames.tournament as TournamentView | undefined);
  const { pack } = useBundle();
  const format = useFormat();
  if (!view?.unlocked) return null;
  const t = (k: string, d: string) => pack.text[k] ?? d;
  const g = view.grid;
  return (
    <div className="cl-block" data-testid="tournament">
      {g && (
        <div className="cl-line cl-dim">
          Payoffs A/A {g[0][0].join(',')} · A/B {g[0][1].join(',')} · B/A {g[1][0].join(',')} · B/B{' '}
          {g[1][1].join(',')}
        </div>
      )}
      {view.strategies.map((st, i) => (
        <div key={st.id} className="cl-line">
          <Btn
            onClick={() => mg('tournament', 'back', { index: i })}
            disabled={view.phase === 'running'}
            label={`Back ${st.name}`}
          >
            {view.backed === i ? '(*)' : '( )'}
          </Btn>{' '}
          {st.name.padEnd(9, ' ')} {String(st.score).padStart(4, ' ')}
          {st.place > 0 ? ` #${st.place}` : ''} <span className="cl-dim">{st.blurb}</span>
        </div>
      ))}
      <div className="cl-line">
        <Btn onClick={() => mg('tournament', 'run')} disabled={!view.canRun}>
          {t('tournament.run', 'Run tournament')}
        </Btn>{' '}
        <span className="cl-dim">
          cost {format(view.entry, 'int')}{' '}
          {pack.resources.find((r) => r.id === view.entryCurrency)?.name.toLowerCase()}
          {view.phase === 'running' ? ` · running ${Math.round(view.progress * 100)}%` : ''}
        </span>
      </div>
      {view.last && (
        <div className="cl-line cl-dim">
          Last: placed #{view.last.place}, beat {view.last.beaten}, won{' '}
          {format(view.last.amount, 'int')} {t('tournament.prize', 'prize')}
        </div>
      )}
    </div>
  );
}

function Resonance() {
  const view = useSnap((s) => s.minigames.resonance as ResonanceView | undefined);
  const { pack } = useBundle();
  const format = useFormat();
  if (!view?.unlocked) return null;
  const unit = pack.text['resonance.unit'] ?? '';
  return (
    <div className="cl-block" data-testid="resonance">
      <div className="cl-line">
        Signal: {view.sum >= 0 ? '+' : ''}
        {view.sum.toFixed(2)} from {view.active} emitter{view.active === 1 ? '' : 's'}
      </div>
      <div className="cl-line">
        <Btn onClick={() => mg('resonance', 'pulse')} disabled={!view.ready}>
          {pack.text['resonance.pulse'] ?? 'Pulse'}
        </Btn>{' '}
        {view.last !== 0 && (
          <span className="cl-dim">
            last {view.last > 0 ? '+' : ''}
            {format(view.last, 'int')} {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function Probes({ id = 'probes' }: { id?: string }) {
  const view = useSnap((s) => s.minigames[id] as ProbesView | undefined);
  const { pack } = useBundle();
  const format = useFormat();
  if (!view?.unlocked) return null;
  const free = view.trust - view.used;
  return (
    <div className="cl-block" data-testid="probe-designer">
      <div className="cl-line">
        Alive: {format(view.alive, 'int')} {pack.text['probes.unit'] ?? ''} ·{' '}
        {pack.text['probes.enemy'] ?? 'drifted'}: {format(view.drifted, 'int')}
      </div>
      <div className="cl-line">
        Design points: {view.used} / {view.trust} (cap {view.cap})
      </div>
      {view.stats.map((st) => (
        <div key={st.id} className="cl-line">
          {st.name.padEnd(10, ' ')} {st.locked ? '-' : st.points + st.bonus}{' '}
          {!st.locked && (
            <>
              <Btn
                hold
                onClick={() => act({ type: 'allocate', stat: `${id}.${st.id}`, delta: -1 })}
                disabled={st.points < 1}
                label={`Less ${st.name}`}
              >
                -
              </Btn>{' '}
              <Btn
                hold
                onClick={() => act({ type: 'allocate', stat: `${id}.${st.id}`, delta: 1 })}
                disabled={free < 1}
                label={`More ${st.name}`}
              >
                +
              </Btn>{' '}
            </>
          )}
          <span className="cl-dim">{st.locked ? 'locked' : st.effect}</span>
        </div>
      ))}
      <div className="cl-line cl-dim">
        {pack.text['probes.lost.hazard'] ?? 'Lost to hazards'} {format(view.lost.hazard, 'int')} ·{' '}
        {pack.text['probes.lost.drift'] ?? 'Drifted'} {format(view.lost.drift, 'int')} ·{' '}
        {pack.text['probes.lost.battle'] ?? 'Lost in battle'} {format(view.lost.battle, 'int')}
      </div>
    </div>
  );
}

function Battle({ id = 'battles' }: { id?: string }) {
  const view = useSnap((s) => s.minigames[id] as BattlesView | undefined);
  const { pack } = useBundle();
  const format = useFormat();
  if (!view?.unlocked) return null;
  const a = view.active;
  return (
    <div className="cl-block" data-testid="battle-strip" aria-live="polite">
      {a ? (
        <div className="cl-line">
          {a.name ?? 'Battle'}: round {a.round}/{a.rounds} · {pack.text['battle.own'] ?? 'us'}{' '}
          {format(a.own, 'int')} vs {pack.text['battle.enemy'] ?? 'them'} {format(a.enemy, 'int')}
        </div>
      ) : (
        <div className="cl-line cl-dim">No battle right now.</div>
      )}
      <div className="cl-line cl-dim">
        Won {view.wins} · lost {view.losses}
        {view.last &&
          ` · last: ${view.last.name ?? 'battle'} ${view.last.won ? 'won' : 'lost'} (${view.last.renown > 0 ? '+' : ''}${view.last.renown})`}
      </div>
    </div>
  );
}

function Custom({ w }: { w: Extract<WidgetDef, { kind: 'custom' }> }) {
  const { classic } = useBundle();
  const Component = classic?.[w.key];
  return Component ? <Component /> : null;
}

function WidgetBody({ w, panel }: { w: WidgetDef; panel: PanelDef }) {
  const shown = useSnap((s) => (w.flag ? !!s.panels[w.flag] : true));
  if (!shown) return null;
  switch (w.kind) {
    case 'stat':
      return <Stat w={w} />;
    case 'value':
    case 'spark':
      return w.kind === 'value' ? <Value w={w} /> : null;
    case 'text':
      return <TextLine w={w} />;
    case 'stepper':
      return <Stepper w={w} />;
    case 'slider':
      return <Slider w={w} />;
    case 'buy':
      return <Buy w={w} panel={panel} />;
    case 'toggle':
      return <Toggle w={w} />;
    case 'meter':
      return <MeterW w={w} />;
    case 'allocate':
      return <Allocate w={w} />;
    case 'points':
      return <Points w={w} />;
    case 'buildcard':
      return <BuildList w={w} />;
    case 'minigame':
      return w.game === 'market' ? (
        <Market />
      ) : w.game === 'tournament' ? (
        <Tournament />
      ) : (
        <Resonance />
      );
    case 'probes':
      return <Probes id={w.id} />;
    case 'battle':
      return <Battle id={w.id} />;
    case 'custom':
      return <Custom w={w} />;
    case 'research':
    case 'bulk':
      return null;
  }
}

function Widget({ w, panel }: { w: WidgetDef; panel: PanelDef }) {
  const shown = useSnap((s) => (w.flag ? !!s.panels[w.flag] : true));
  if (!w.caption || !shown) return <WidgetBody w={w} panel={panel} />;
  return (
    <>
      <WidgetBody w={w} panel={panel} />
      <div className="cl-line cl-dim">({w.caption})</div>
    </>
  );
}

function TextLine({ w }: { w: Extract<WidgetDef, { kind: 'text' }> }) {
  const text = useSnap((s) => s.texts[w.id] ?? '');
  return <Line label={w.label}>{text}</Line>;
}

function Points({ w }: { w: Extract<WidgetDef, { kind: 'points' }> }) {
  const points = useSnap((s) => s.values[w.id] ?? 0);
  return <Line label={w.label}>{points}</Line>;
}

function Bulk({ panel }: { panel: PanelDef }) {
  const selection = useSnap((s) => s.values[`bulk.${panel.id}`] ?? 1);
  if (!panel.widgets.some((w) => w.kind === 'bulk')) return null;
  const options: [number, string][] = [
    [1, 'x1'],
    [10, 'x10'],
    [100, 'x100'],
    [-1, 'max'],
  ];
  return (
    <div className="cl-line" role="radiogroup" aria-label="Buy amount">
      Buy:{' '}
      {options.map(([v, label]) => (
        <span key={v}>
          <button
            type="button"
            role="radio"
            aria-checked={selection === v}
            className="cl-btn"
            onClick={() => act({ type: 'setValue', id: `bulk.${panel.id}`, value: v })}
          >
            {selection === v ? `[${label}]` : label}
          </button>{' '}
        </span>
      ))}
    </div>
  );
}

/** One panel as a titled block of text lines. */
export function ClassicPanel({ panel }: { panel: PanelDef }) {
  const hasContent = panel.widgets.some((w) => w.kind !== 'research');
  if (!hasContent) return null;
  return (
    <section className="cl-panel" aria-label={panel.title} data-testid={`panel-${panel.id}`}>
      <div className="cl-title">
        <h2 className="cl-h">{panel.title}</h2>
        <HelpButton topic={panel.title} lines={panel.help ?? []} plain />
      </div>
      <hr />
      <Bulk panel={panel} />
      {panel.widgets.map((w, i) => (
        <Widget key={i} w={w} panel={panel} />
      ))}
    </section>
  );
}
