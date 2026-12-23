import type { GoalView } from '../../engine/modules/goals';
import type { OpportunityView } from '../../engine/modules/opportunities';
import { useFormat, useSnap } from '../hooks';
import { HelpButton } from './HelpButton';

/** "4,210 / 7,000 clips", "$2.10 / $4", "37% / 100%". */
export function useGoalNumbers(): (have: number, need: number, unit: string) => string {
  const format = useFormat();
  return (have, need, unit) => {
    if (unit === '$') return `${format(have, 'money')} / ${format(need, 'money')}`;
    if (unit === '%') return `${have}% / ${need}%`;
    return `${format(Math.floor(have), 'int')} / ${format(need, 'int')}${unit ? ` ${unit}` : ''}`;
  };
}

export function useGoal(): GoalView | null {
  return useSnap((s) => (s.minigames.goals as GoalView | null | undefined) ?? null);
}

export function useOffer(): OpportunityView | null {
  return useSnap((s) => (s.minigames.opportunities as OpportunityView | null | undefined) ?? null);
}

/** The next goal as one slim line with a progress bar. */
export function GoalLine() {
  const goal = useGoal();
  const numbers = useGoalNumbers();
  if (!goal) return null;
  return (
    <div
      className="rounded-theme border border-line bg-panel px-3 py-2"
      data-testid="goal"
      aria-label={`Next goal: ${goal.text}`}
    >
      <div className="flex items-baseline gap-2">
        <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
          Next
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-ink">{goal.text}</span>
        <span className="num shrink-0 text-xs text-dim">
          {numbers(goal.have, goal.need, goal.unit)}
        </span>
        {goal.hint && (
          <HelpButton
            topic="your next goal"
            lines={[goal.text, goal.hint, 'Every box has its own ? with directions.']}
          />
        )}
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div
          className="h-full origin-left bg-accent transition-transform duration-200"
          style={{ transform: `scaleX(${goal.fraction})` }}
        />
      </div>
    </div>
  );
}

/** A running opportunity: what to do, how far along, the time left and the reward. */
export function OfferBanner() {
  const offer = useOffer();
  const format = useFormat();
  if (!offer) return null;
  return (
    <div
      className="rounded-theme border-2 border-accent2 bg-raised px-3 py-2"
      role="status"
      data-testid="opportunity"
    >
      <div className="flex items-baseline gap-2">
        <span className="font-heading text-xs font-bold uppercase tracking-[0.18em] text-accent2">
          {offer.title}
        </span>
        <span className="num ml-auto text-xs text-dim">{Math.ceil(offer.left)} s left</span>
      </div>
      <p className="mt-0.5 text-sm text-ink">{offer.text}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-dim">
        <span className="num">
          {format(Math.floor(offer.have), 'int')} / {format(offer.need, 'int')}
        </span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel" aria-hidden="true">
          <span
            className="block h-full origin-left bg-accent2 transition-transform duration-200"
            style={{ transform: `scaleX(${offer.fraction})` }}
          />
        </span>
        <span>Reward: {offer.reward}</span>
      </div>
    </div>
  );
}
