/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F8F8F7',
        surface: '#FFFFFF',
        border: '#E2E2E0',
        primary: '#0A0A0A',
        secondary: '#6B6B6B',
        accent: '#0052CC',
        warning: '#D97706',
        danger: '#DC2626',
        success: '#16A34A',
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
