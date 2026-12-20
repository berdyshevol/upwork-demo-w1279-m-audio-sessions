import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sky: '#e9eff3',
        paper: '#fbfcfd',
        ink: '#16233b',
        muted: '#51607a',
        line: '#c9d4de',
        sun: '#f6b73c',
        ember: '#a63d1c',
        // The session sheet runs from before dawn to full morning.
        dawn: { 1: '#16233b', 2: '#2f4a6d', 3: '#f3b79a', 4: '#fbe3a6' },
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'system-ui', 'sans-serif'],
        script: ['var(--font-script)', 'Georgia', 'serif'],
      },
    },
  },
} satisfies Config;
