/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        charcoal: {
          950: '#0c0d11', // Deepest background
          900: '#111217', // Canvas background (matte, sleek)
          850: '#15161c', // Sidebar & elevated container
          800: '#191a22', // Primary card surface
          750: '#20212b', // Hovered / elevated cards
          700: '#2a2b37', // Hairline borders
          600: '#383a49', // Subdued divider / active borders
          500: '#525466',
          400: '#7e8299', // Linear-style muted label text
          300: '#a6a9be', // Secondary body text
          200: '#cfd2e3',
          100: '#f1f2f8',
        },
        lavender: {
          DEFAULT: '#A5A8FF',
          hover: '#9396fa',
          light: '#C4C6FF',
          dark: '#7A7DF5',
          glow: 'rgba(165, 168, 255, 0.12)',
        },
        peach: {
          DEFAULT: '#FF9B70',
          hover: '#f58758',
          light: '#FFB899',
          dark: '#E5794B',
          glow: 'rgba(255, 155, 112, 0.12)',
        },
        cyber: {
          green: '#10B981',
          greenGlow: 'rgba(16, 185, 129, 0.18)',
          amber: '#F59E0B',
          amberGlow: 'rgba(245, 158, 11, 0.18)',
          red: '#F43F5E',
          redGlow: 'rgba(244, 63, 94, 0.18)',
          purple: '#C084FC',
        }
      },
      borderRadius: {
        'xl': '14px',
        '2xl': '18px',
        '3xl': '22px',
      },
      boxShadow: {
        'card': '0 2px 12px rgba(0, 0, 0, 0.35)',
        'card-elevated': '0 8px 30px rgba(0, 0, 0, 0.45)',
        'card-glow': '0 0 20px rgba(165, 168, 255, 0.10)',
        'peach-glow': '0 0 20px rgba(255, 155, 112, 0.12)',
        'modal': '0 24px 60px rgba(0, 0, 0, 0.7)',
        'inner-light': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"Fira Code"',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
}
