/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0b0f1a',
        panel: '#121827',
        panel2: '#1a2233',
        line: '#263049',
        brand: '#6d5efc',
        cyan: '#22d3ee',
        pink: '#f472b6',
      },
    },
  },
  plugins: [],
};
