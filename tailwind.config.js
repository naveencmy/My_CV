/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#050506',
        surface: '#121110',
        panel: '#121110',
        ink: '#F7F5F0',
        slateCopy: '#D8D1C7',
        muted: {
          DEFAULT: '#121110',
          foreground: '#9C8F7E',
        },
        dim: '#9C8F7E',
        cyanTelemetry: '#F5C982',
        cobaltDepth: '#6E3811',
        emeraldTelemetry: '#D9822B',
        violetLoom: '#D9822B',
        magentaLoom: '#6E3811',
        background: '#050506',
        foreground: '#F7F5F0',
        card: {
          DEFAULT: '#121110',
          foreground: '#F7F5F0',
        },
        border: '#2B2620',
        ring: '#D9822B',
        'chart-1': '#D9822B',
        'chart-2': '#F5C982',
        'chart-3': '#6E3811',
        'chart-4': '#9C8F7E',
        'chart-5': '#F7F5F0',
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderColor: {
        hairline: 'rgba(255, 255, 255, 0.08)',
        hairlineStrong: 'rgba(255, 255, 255, 0.16)',
      },
    },
  },
  plugins: [],
};
