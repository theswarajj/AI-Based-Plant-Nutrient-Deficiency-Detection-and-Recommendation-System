/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'var(--paper)',
        mist: 'var(--mist)',
        line: 'var(--line)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        leaf: {
          50: 'var(--leaf-50)',
          200: 'var(--leaf-200)',
          400: 'var(--leaf-400)',
          500: 'var(--leaf-500)',
          600: 'var(--leaf-600)',
          700: 'var(--leaf-700)',
          900: 'var(--leaf-900)',
        },
        marigold: {
          DEFAULT: 'var(--marigold)',
          50: 'var(--marigold-50)',
          ink: 'var(--marigold-ink)',
        },
        danger: {
          DEFAULT: 'var(--danger)',
          50: 'var(--danger-50)',
        },
        nutrient: {
          n: 'var(--n)',
          p: 'var(--p)',
          k: 'var(--k)',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Hanken Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        chip: 'var(--r-chip)',
        control: 'var(--r-control)',
        card: 'var(--r-card)',
        panel: 'var(--r-panel)',
      },
      boxShadow: {
        floating: '0 12px 32px -12px rgb(16 40 28 / 0.18)',
        plate: '0 24px 48px -20px rgb(16 40 28 / 0.14)',
      },
    },
  },
  plugins: [],
};
