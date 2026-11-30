const OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'x1' },
  { value: 10, label: 'x10' },
  { value: 100, label: 'x100' },
  { value: -1, label: 'max' },
];

/** x1, x10, x100, max. One per panel; the engine remembers the choice in the save. */
export function BulkSelector({ value, onChange }: { value: number; onChange(v: number): void }) {
  return (
    <div
      role="radiogroup"
      aria-label="Buy amount"
      className="flex overflow-hidden rounded-theme border border-line"
    >
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`num min-h-[44px] min-w-[44px] px-2 text-xs ${
            value === o.value ? 'bg-accent font-bold text-bg' : 'text-dim hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
