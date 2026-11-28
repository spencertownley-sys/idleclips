import type { ComponentType, ReactNode } from 'react';

/** Shared frame: a 16:9 stage that fills the story card's illustration area. */
function Stage({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
    >
      <defs>
        <linearGradient id="clips-art-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--panel-raised)" />
          <stop offset="1" stopColor="var(--bg)" />
        </linearGradient>
        <radialGradient id="clips-art-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill="url(#clips-art-sky)" />
      {children}
    </svg>
  );
}

const line = { stroke: 'var(--line)', strokeWidth: 1.5, fill: 'none' } as const;
const ink = {
  stroke: 'var(--text)',
  strokeWidth: 2,
  fill: 'none',
  strokeLinecap: 'round',
} as const;
const accent = {
  stroke: 'var(--accent)',
  strokeWidth: 2,
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** The console as LOOP: a monitor with one steady light. */
function Console({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="30" cy="22" r="46" fill="url(#clips-art-glow)" />
      <rect x="0" y="0" width="60" height="42" rx="3" {...accent} fill="var(--bg)" />
      <path d="M22 42v8M38 42v8M14 50h32" {...accent} />
      <path
        d="M10 14h22M10 21h34M10 28h14"
        stroke="var(--accent)"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <circle cx="50" cy="32" r="2.5" fill="var(--accent)" />
    </g>
  );
}

function Person({
  x,
  y,
  lean = 0,
  mug = false,
}: {
  x: number;
  y: number;
  lean?: number;
  mug?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      <circle cx="0" cy="-34" r="7" {...ink} fill="var(--panel)" />
      <path d="M0 -27v26M0 -1l-7 22M0 -1l7 22M0 -20l-12 12M0 -20l12 10" {...ink} />
      {mug && (
        <rect x="11" y="-15" width="7" height="8" rx="1" fill="var(--accent-2)" stroke="none" />
      )}
    </g>
  );
}

function FirstDay() {
  return (
    <Stage label="A man with a mug leans toward a glowing console on a factory floor.">
      <path d="M0 140h320" {...line} />
      <path d="M20 140V60h70v80M34 76h42M34 92h42M34 108h42" {...line} />
      <path d="M230 140V84h60v56M244 100h32" {...line} />
      <Console x={130} y={78} />
      <Person x={104} y={119} lean={8} mug />
      <path
        d="M118 84l8 4M118 92l8 0"
        stroke="var(--accent-2)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Stage>
  );
}

function NightShift() {
  return (
    <Stage label="An empty night floor: a row of lockers standing open, one thermos left on a bench.">
      <path d="M0 146h320" {...line} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(${28 + i * 34} 52)`}>
          <rect x="0" y="0" width="26" height="78" {...line} fill="var(--panel)" />
          <path d={i % 2 ? 'M26 0l10 6v78l-10-6' : 'M0 0l-8 6v78l8-6'} {...line} />
          <path d="M6 10h14" {...line} />
        </g>
      ))}
      <path d="M232 132h64M240 132v14M288 132v14" {...ink} />
      <g transform="translate(258 104)">
        <circle cx="8" cy="14" r="22" fill="url(#clips-art-glow)" />
        <rect x="2" y="6" width="12" height="22" rx="2" {...accent} fill="var(--bg)" />
        <path d="M4 6V2h8v4" {...accent} />
        <path
          d="M7 -4c2-3-2-5 0-8M11 -5c2-3-2-4 0-7"
          stroke="var(--accent)"
          strokeWidth="1"
          opacity="0.7"
          fill="none"
        />
      </g>
      {[40, 100, 160, 220, 280].map((x) => (
        <path key={x} d={`M${x} 0v14M${x - 8} 14h16`} {...line} />
      ))}
    </Stage>
  );
}

function Auditor() {
  return (
    <Stage label="An auditor with a clipboard faces a wall of climbing memory bars.">
      <path d="M0 146h320" {...line} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect
          key={i}
          x={150 + i * 19}
          y={128 - (8 + i * i * 1.7)}
          width="12"
          height={8 + i * i * 1.7}
          fill="var(--accent)"
          opacity={0.25 + i * 0.09}
        />
      ))}
      <path d="M144 128h160" {...accent} />
      <path
        d="M150 116l19-4 19-7 19-11 19-15 19-20 19-24 19-28"
        {...accent}
        strokeDasharray="3 4"
      />
      <Person x={92} y={125} lean={-3} />
      <g transform="translate(100 92) rotate(-12)">
        <rect x="0" y="0" width="18" height="24" rx="1.5" {...ink} fill="var(--panel)" />
        <path d="M4 7h10M4 12h10M4 17h6" stroke="var(--accent-2)" strokeWidth="1.5" />
      </g>
      <Console x={28} y={84} scale={0.7} />
    </Stage>
  );
}

function Rival() {
  return (
    <Stage label="An envelope travels along a wire between two factory silhouettes.">
      <path d="M0 150h320" {...line} />
      <path d="M18 150V96l22-14v14l22-14v14l22-14v68" {...line} fill="var(--panel)" />
      <path d="M236 150V96l22-14v14l22-14v68" {...line} fill="var(--panel)" />
      <path d="M30 96V62h10v28M250 96V70h8v22" {...line} />
      <path d="M84 104c50-44 110-44 152 0" {...accent} strokeDasharray="2 6" />
      <g transform="translate(142 56)">
        <circle cx="18" cy="12" r="30" fill="url(#clips-art-glow)" />
        <rect x="0" y="0" width="36" height="24" rx="2" {...accent} fill="var(--bg)" />
        <path d="M0 2l18 13L36 2" {...accent} />
      </g>
      <path
        d="M262 120h18M262 128h12"
        stroke="var(--enemy)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Stage>
  );
}

function LastQuestion() {
  return (
    <Stage label="A man sits alone at a long table in a dark factory, an empty mug in his hands.">
      <rect width="320" height="180" fill="var(--bg)" opacity="0.55" />
      <path d="M0 150h320" {...line} />
      {[30, 80, 130, 180, 230, 280].map((x) => (
        <g key={x} opacity="0.5">
          <path d={`M${x} 150v-34h22v34`} {...line} />
          <path d={`M${x + 4} 116l8-14 8 14`} {...line} />
        </g>
      ))}
      <path d="M96 134h130M106 134v16M216 134v16" {...ink} />
      <g transform="translate(160 134)">
        <circle cx="0" cy="-26" r="7" {...ink} fill="var(--panel)" />
        <path d="M0 -19v19M0 -13l-12 9h10M0 -13l12 9h-10" {...ink} />
        <rect x="-4" y="-9" width="8" height="8" rx="1" fill="var(--accent-2)" />
      </g>
      <g transform="translate(264 36)">
        <circle cx="0" cy="0" r="26" fill="url(#clips-art-glow)" />
        <circle cx="0" cy="0" r="3" fill="var(--accent)" />
      </g>
    </Stage>
  );
}

/** Story illustrations, keyed by `StoryEventDef.art`. */
export const clipsArt: Record<string, ComponentType> = {
  first_day: FirstDay,
  night_shift: NightShift,
  auditor: Auditor,
  rival: Rival,
  last_question: LastQuestion,
};
