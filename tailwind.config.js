/** @type {import('tailwindcss').Config} */
export default {
  content: ['./sidepanel.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cyber: {
          bg: '#ffffff',
          surface: '#f8fafc',
          panel: '#f1f5f9',
          border: '#e2e8f0',
        },
      },
    },
  },
  plugins: [],
};
