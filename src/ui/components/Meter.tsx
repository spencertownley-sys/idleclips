export interface MeterProps {
  /** 0..1. */
  value: number;
  label: string;
  /** Shown on the right, e.g. "640 / 1,000". */
  caption?: string;
  tone?: 'accent' | 'good' | 'danger';
  /** Extra fill beyond 100%, 0..1, drawn in the second accent. */
  over?: number;
  ticks?: number;
}

const TONES = { accent: 'bg-accent', good: 'bg-good', danger: 'bg-danger' };

/** Horizontal bar with ticks. Used for cycles, power, mood, season. */
export function Meter({
  value,
  label,
  caption,
  tone = 'accent',
  over = 0,
  ticks = 10,
}: MeterProps) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-dim">{label}</span>
        {caption && <span className="num text-ink">{caption}</span>}
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(v * 100)}
        className="relative h-3 overflow-hidden rounded-theme border border-line bg-bg"
      >
        <span
          className={`absolute inset-y-0 left-0 w-full origin-left ${TONES[tone]} transition-transform duration-100 ease-linear`}
          style={{ transform: `scaleX(${v})` }}
        />
        {over > 0 && (
          <span
            className="absolute inset-y-0 left-0 w-full origin-left bg-accent2 opacity-80"
            style={{ transform: `scaleX(${Math.min(1, over)})` }}
          />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: `repeating-linear-gradient(90deg, transparent 0, transparent calc(${100 / ticks}% - 1px), var(--panel) calc(${100 / ticks}% - 1px), var(--panel) ${100 / ticks}%)`,
          }}
        />
      </div>
    </div>
  );
}
