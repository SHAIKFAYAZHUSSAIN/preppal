/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        ink: '#3A1830',
        glass: 'rgba(255,255,255,0.16)',
        good: '#8CF0B4',
        warn: '#FFD66B',
        bad: '#FF8F8F',
        rec: '#FF4D6D',
      },
      fontFamily: {
        display: ['Archivo', 'sans-serif'],
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
