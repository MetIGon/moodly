/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        surface2: 'rgb(var(--c-surface-2) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        soft: 'rgb(var(--c-ink-soft) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        brand: 'rgb(var(--c-brand) / <alpha-value>)',
        'brand-soft': 'rgb(var(--c-brand-soft) / <alpha-value>)',
        'brand-deep': 'rgb(var(--c-brand-deep) / <alpha-value>)',
        onbrand: 'rgb(var(--c-on-brand) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        good: 'rgb(var(--c-good) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        ondanger: 'rgb(var(--c-on-danger) / <alpha-value>)',
        structure: 'rgb(var(--c-structure) / <alpha-value>)',
        'on-structure': 'rgb(var(--c-on-structure) / <alpha-value>)',
        // Палитра брендбука (фиксированные цвета)
        lavender: '#8E7CC3',
        sand: '#F7F1E8',
        plum: '#3B2F4A',
        peach: '#FF9E7D',
        sage: '#7FB6A4',
        mist: '#D9D2E9',
      },
      fontFamily: {
        display: ['Nunito', 'Segoe UI', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      // Иерархия из брендбука: H1 40/48 Bold · H2 30/38 Bold · H3 22/30 SemiBold ·
      // Body L 17/27 · Body M 15/23 · Caption 12/17 Medium
      fontSize: {
        h1: ['40px', { lineHeight: '48px', letterSpacing: '-0.01em', fontWeight: '700' }],
        h2: ['30px', { lineHeight: '38px', letterSpacing: '-0.01em', fontWeight: '700' }],
        h3: ['22px', { lineHeight: '30px', fontWeight: '600' }],
        'body-l': ['17px', { lineHeight: '27px', fontWeight: '400' }],
        'body-m': ['15px', { lineHeight: '23px', fontWeight: '400' }],
        caption: ['12px', { lineHeight: '17px', fontWeight: '500' }],
      },
      borderRadius: {
        card: '24px',
        '4xl': '28px',
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
        lift: 'var(--shadow-lift)',
      },
    },
  },
  plugins: [],
};
