import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        panel: 'var(--panel)',
        raised: 'var(--panel-raised)',
        line: 'var(--line)',
        ink: 'var(--text)',
        dim: 'var(--text-dim)',
        accent: 'var(--accent)',
        accent2: 'var(--accent-2)',
        good: 'var(--good)',
        danger: 'var(--danger)',
        enemy: 'var(--enemy)',
      },
      borderRadius: { theme: 'var(--radius)' },
      boxShadow: { glow: 'var(--glow)' },
      fontFamily: {
        heading: ['"Chakra Petch"', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      transitionTimingFunction: { theme: 'var(--ease)' },
      transitionDuration: { theme: 'var(--dur)' },
    },
  },
  plugins: [],
};

export default config;
