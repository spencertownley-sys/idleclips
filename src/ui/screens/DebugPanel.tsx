import { useState } from 'react';
import { useBundle } from '../hooks';
import { act, setSpeed, useUi } from '../store';

/** Development tools. Only bundled when VITE_DEBUG is set. */
export function DebugPanel() {
  const { pack, debugJumps } = useBundle();
  const speed = useUi((s) => s.speed);
  const [open, setOpen] = useState(true);
  const [resource, setResource] = useState(pack.resources[0]?.id ?? '');
  const [amount, setAmount] = useState('1000');
  return (
    <aside
      data-testid="debug-panel"
      className="fixed bottom-16 left-2 z-[45] w-56 rounded-theme border border-accent2 bg-panel p-2 text-xs text-ink md:bottom-2"
    >
      <button
        type="button"
        className="w-full text-left font-bold text-accent2"
        onClick={() => setOpen((o) => !o)}
      >
        DEBUG {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex gap-1">
            {([1, 10, 100] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`speed-${m}`}
                onClick={() => setSpeed(m)}
                className={`flex-1 rounded-theme border px-1 py-1 ${speed === m ? 'border-accent2 text-accent2' : 'border-line'}`}
              >
                x{m}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            <select
              aria-label="Resource"
              value={resource}
              onChange={(e) => setResource(e.target.value)}
              className="min-w-0 flex-1 rounded-theme border border-line bg-bg"
            >
              {pack.resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id}
                </option>
              ))}
            </select>
            <input
              aria-label="Amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="num w-16 rounded-theme border border-line bg-bg px-1"
            />
            <button
              type="button"
              data-testid="debug-grant"
              className="rounded-theme border border-line px-1"
              onClick={() => act({ type: 'debug', op: 'grant', args: { resource, amount } })}
            >
              +
            </button>
          </div>
          {(debugJumps ?? []).map((j) => (
            <button
              key={j.op}
              type="button"
              className="rounded-theme border border-line px-1 py-1 text-left"
              onClick={() => act({ type: 'debug', op: j.op })}
            >
              {j.label}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
