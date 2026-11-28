import type { Config } from 'tailwindcss';

/** Theme colour from a CSS variable, with Tailwind opacity modifiers (`bg-accent/20`) working. */
const v = (name: string) =>
  `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('--bg'),
        panel: v('--panel'),
        raised: v('--panel-raised'),
        line: v('--line'),
        ink: v('--text'),
        dim: v('--text-dim'),
        accent: v('--accent'),
        accent2: v('--accent-2'),
        good: v('--good'),
        danger: v('--danger'),
        enemy: v('--enemy'),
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
