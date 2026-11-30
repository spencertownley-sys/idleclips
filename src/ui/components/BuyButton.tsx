import type { SnapCost } from '../../engine/types';
import { useHoldRepeat } from '../hooks';
import { CostChips } from './CostChips';

export interface BuyButtonProps {
  name: string;
  owned?: number;
  /** How many one press buys, when more than one. */
  amount?: number;
  detail?: string;
  cost: SnapCost[];
  affordable: boolean;
  locked?: boolean;
  /** 0..1 saved toward the cost. */
  progress: number;
  onBuy(): void;
  testId?: string;
}

/**
 * Three states. Locked: dim. Unaffordable: normal, with a slim bar showing how much is saved.
 * Affordable: glow and a bold label (never colour alone). Hold to repeat-buy.
 */
export function BuyButton({
  name,
  owned,
  amount,
  detail,
  cost,
  affordable,
  locked,
  progress,
  onBuy,
  testId,
}: BuyButtonProps) {
  const hold = useHoldRepeat(() => {
    if (affordable && !locked) onBuy();
  });
  return (
    <button
      type="button"
      {...hold}
      aria-disabled={!affordable || locked}
      data-testid={testId}
      data-affordable={affordable && !locked}
      className={[
        'relative flex min-h-[48px] w-full select-none items-center gap-3 overflow-hidden rounded-theme border px-3 py-2 text-left',
        'transition-[transform,box-shadow,border-color,opacity] duration-theme ease-theme active:scale-[0.98]',
        locked
          ? 'border-line opacity-40'
          : affordable
            ? 'border-accent bg-raised shadow-glow'
            : 'border-line bg-raised',
      ].join(' ')}
    >
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-sm ${affordable && !locked ? 'font-bold text-ink' : 'text-ink'}`}
        >
          {name}
          {amount !== undefined && amount > 1 && (
            <span className="num ml-1 text-xs text-accent">+{amount}</span>
          )}
        </span>
        {detail && <span className="block truncate text-xs text-dim">{detail}</span>}
      </span>
      {owned !== undefined && <span className="num shrink-0 text-sm text-dim">x{owned}</span>}
      <span className="shrink-0">
        <CostChips costs={cost} />
      </span>
      {!affordable && !locked && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-line">
          <span
            className="block h-full origin-left bg-accent2 transition-transform duration-200"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }}
          />
        </span>
      )}
    </button>
  );
}
