import type { MarketView } from '../../engine/modules/market';
import { useBundle, useFormat, useSnap } from '../hooks';
import { act } from '../store';
import { HoldButton } from '../components/HoldButton';

function Spark({ history }: { history: number[] }) {
  if (history.length < 2) return <span className="inline-block w-16" />;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const span = max - min || 1;
  const points = history
    .map((v, i) => `${(i / (history.length - 1)) * 62 + 1},${17 - ((v - min) / span) * 16}`)
    .join(' ');
  const up = history[history.length - 1] >= history[0];
  return (
    <svg width="64" height="18" viewBox="0 0 64 18" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={up ? 'var(--good)' : 'var(--danger)'}
        strokeWidth="1.5"
      />
    </svg>
  );
}

const op = (name: string, args?: unknown) =>
  act({ type: 'minigame', game: 'market', op: name, args });

/** Balance, risk toggle, Deposit and Withdraw, up to 5 positions with tiny sparklines. */
export function MarketDesk() {
  const view = useSnap((s) => s.minigames.market as MarketView | undefined);
  const format = useFormat();
  const { pack } = useBundle();
  if (!view?.unlocked) return null;
  const upgradeName =
    pack.resources.find((r) => r.id === view.upgradeCurrency)?.name.toLowerCase() ??
    view.upgradeCurrency;
  return (
    <div className="flex flex-col gap-3" data-testid="market-desk">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Balance', view.balance],
          ['Invested', view.invested],
          ['Total', view.total],
        ].map(([label, value]) => (
          <div
            key={label as string}
            className="rounded-theme border border-line bg-raised px-2 py-1.5"
          >
            <div className="text-[11px] uppercase tracking-widest text-dim">{label}</div>
            <div className="num text-sm text-ink">{format(value as number, 'money')}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-dim">Risk</span>
        <div
          role="radiogroup"
          aria-label="Risk"
          className="flex overflow-hidden rounded-theme border border-line"
        >
          {view.risks.map((label, i) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={view.risk === i}
              onClick={() => op('risk', { risk: i })}
              className={`min-h-[44px] px-3 text-sm ${view.risk === i ? 'bg-accent font-bold text-bg' : 'text-dim'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="num ml-auto text-xs text-dim">Edge {(view.edge * 100).toFixed(0)}%</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          ['Deposit 10%', 0.1],
          ['Deposit half', 0.5],
          ['Deposit all', 1],
        ].map(([label, fraction]) => (
          <HoldButton
            key={label as string}
            onPress={() => op('deposit', { fraction })}
            className="min-h-[44px] flex-1 rounded-theme border border-line bg-raised px-2 text-sm text-ink"
          >
            {label}
          </HoldButton>
        ))}
        <button
          type="button"
          data-testid="market-withdraw"
          aria-disabled={view.balance <= 0}
          onClick={() => op('withdraw')}
          className={`min-h-[44px] flex-1 rounded-theme border px-2 text-sm ${
            view.balance > 0 ? 'border-accent font-bold text-accent' : 'border-line text-dim'
          }`}
        >
          Withdraw
        </button>
      </div>
      <table className="w-full text-left text-xs">
        <thead className="text-dim">
          <tr>
            <th className="py-1 font-normal">Position</th>
            <th className="py-1 text-right font-normal">Price</th>
            <th className="py-1 text-right font-normal">Value</th>
            <th className="py-1 text-right font-normal">Trend</th>
          </tr>
        </thead>
        <tbody>
          {view.positions.length === 0 && (
            <tr>
              <td colSpan={4} className="py-2 text-dim">
                No positions. The desk buys on its own once it holds a balance.
              </td>
            </tr>
          )}
          {view.positions.map((p, i) => (
            <tr key={`${p.sym}-${i}`} className="border-t border-line">
              <td className="num py-1 text-ink">{p.sym}</td>
              <td className="num py-1 text-right text-ink">{format(p.price, 'money')}</td>
              <td className="num py-1 text-right text-ink">{format(p.value, 'money')}</td>
              <td className="py-1 text-right">
                <span className="inline-flex justify-end">
                  <Spark history={p.history} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        aria-disabled={!view.canUpgrade}
        onClick={() => op('upgrade')}
        className={`min-h-[44px] rounded-theme border px-3 text-left text-sm ${
          view.canUpgrade ? 'border-accent font-bold text-ink shadow-glow' : 'border-line text-dim'
        }`}
      >
        Desk level {view.level} → {view.level + 1}
        <span className="num float-right">
          {format(view.upgradeCost, 'int')} {upgradeName}
        </span>
      </button>
    </div>
  );
}
