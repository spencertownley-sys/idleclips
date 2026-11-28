import type { ResourceDef, SnapCost } from '../../engine/types';
import { useBundle, useFormat, resourceKind, useSnap } from '../hooks';
import { D } from '../../engine/decimal';

/** Cost chips: icon plus amount. A chip the player cannot cover yet is dimmer and not bold. */
export function CostChips({ costs, showHave }: { costs: SnapCost[]; showHave?: boolean }) {
  const { pack, icons } = useBundle();
  const format = useFormat();
  const have = useSnap((s) =>
    costs.map((c) => s.resources[c.resource]?.amount ?? '0').join('|'),
  ).split('|');
  return (
    <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5">
      {costs.map((c, i) => {
        const def: ResourceDef | undefined = pack.resources.find((r) => r.id === c.resource);
        const Icon = def ? icons[def.icon] : undefined;
        const kind = resourceKind(def);
        const enough = D(have[i] ?? '0').gte(c.amount);
        return (
          <span
            key={c.resource}
            className={`num inline-flex items-center gap-1 text-xs ${enough ? 'font-bold text-ink' : 'text-dim'}`}
            title={def?.name}
          >
            {Icon && kind !== 'money' && <Icon size={14} />}
            <span className="sr-only">{def?.name}: </span>
            {showHave && `${format(have[i] ?? '0', kind)} / `}
            {format(c.amount, kind)}
            {def?.unit && kind !== 'money' ? ` ${def.unit}` : ''}
          </span>
        );
      })}
    </span>
  );
}
