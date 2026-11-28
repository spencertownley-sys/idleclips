import { useHoldRepeat } from '../hooks';

export interface StepperProps {
  label: string;
  display: string;
  onStep(direction: 1 | -1): void;
  canDown?: boolean;
  canUp?: boolean;
  testId?: string;
}

function StepButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress(): void;
  disabled?: boolean;
}) {
  const hold = useHoldRepeat(() => {
    if (!disabled) onPress();
  });
  return (
    <button
      type="button"
      {...hold}
      aria-label={label}
      aria-disabled={disabled}
      className={`num h-11 w-11 select-none rounded-theme border border-line bg-raised text-lg transition-transform active:scale-95 ${
        disabled ? 'opacity-40' : 'text-accent'
      }`}
    >
      {label.startsWith('Lower') ? '−' : '+'}
    </button>
  );
}

/** [-] value [+] with hold-to-repeat. Used for the price. */
export function Stepper({
  label,
  display,
  onStep,
  canDown = true,
  canUp = true,
  testId,
}: StepperProps) {
  return (
    <div className="flex items-center gap-2" data-testid={testId}>
      <span className="text-sm text-dim">{label}</span>
      <span className="ml-auto flex items-center gap-2">
        <StepButton label={`Lower ${label}`} onPress={() => onStep(-1)} disabled={!canDown} />
        <span
          className="num min-w-[64px] text-center text-ink"
          data-testid={testId ? `${testId}-value` : undefined}
        >
          {display}
        </span>
        <StepButton label={`Raise ${label}`} onPress={() => onStep(1)} disabled={!canUp} />
      </span>
    </div>
  );
}
