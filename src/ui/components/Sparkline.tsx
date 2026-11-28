import { useEffect, useRef, useState } from 'react';

/** Samples `value` once per second and draws the last `length` samples as tiny bars. */
export function Sparkline({
  value,
  length = 24,
  label,
}: {
  value: number;
  length?: number;
  label: string;
}) {
  const latest = useRef(value);
  latest.current = value;
  const [samples, setSamples] = useState<number[]>(() => [value]);
  useEffect(() => {
    const id = window.setInterval(() => {
      setSamples((prev) => [...prev.slice(-(length - 1)), latest.current]);
    }, 1000);
    return () => window.clearInterval(id);
  }, [length]);
  const max = Math.max(1e-9, ...samples);
  const w = 4;
  return (
    <svg
      role="img"
      aria-label={`${label} over the last ${samples.length} seconds`}
      width={length * w}
      height={20}
      viewBox={`0 0 ${length * w} 20`}
      className="text-accent"
    >
      {samples.map((s, i) => {
        const h = Math.max(1, (s / max) * 18);
        return (
          <rect
            key={i}
            x={(length - samples.length + i) * w}
            y={20 - h}
            width={w - 1}
            height={h}
            fill="currentColor"
            opacity={0.35 + 0.65 * (i / samples.length)}
          />
        );
      })}
    </svg>
  );
}
