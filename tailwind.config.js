/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Palette tirée de annexes/Permis_Ivoire_logo.png
        navy: {
          DEFAULT: '#062A52',
          deep: '#041B35',
          night: '#08182B',
          elevated: '#0F345F',
          line: '#1F4B7A',
        },
        ivoire: {
          orange: '#FD8402',
          'orange-dark': '#D96B00',
          green: '#009940',
          'green-bright': '#0AB449',
          'green-dark': '#007530',
        },
        // Alias conservés pour compatibilité avec les pages existantes
        bitume: {
          DEFAULT: '#062A52',
          deep: '#071628',
          elevated: '#0F345F',
          line: '#1F4B7A',
        },
        marquage: {
          DEFAULT: '#F5F7FA',
          card: '#FFFFFF',
          muted: '#E8EEF5',
          border: '#C6D2E1',
        },
        signal: {
          red: '#D91E2A',
          'red-dark': '#A8121C',
          blue: '#0052A3',
          'blue-dark': '#003B75',
          yellow: '#FFC72C',
          'yellow-dark': '#D9A400',
          green: '#008A38',
          'green-bright': '#0AB449',
          orange: '#E06E00',
          'orange-bright': '#FD8402',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'system-ui', 'sans-serif'],
        sans: ['"Atkinson Hyperlegible"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        plaque: '0 2px 0 rgba(6, 42, 82, 0.12), 0 8px 20px -10px rgba(6, 42, 82, 0.22)',
        'plaque-hover': '0 4px 0 rgba(6, 42, 82, 0.16), 0 12px 26px -10px rgba(6, 42, 82, 0.28)',
        'plaque-dark': '0 2px 0 rgba(0, 0, 0, 0.55), 0 8px 20px -8px rgba(0, 0, 0, 0.7)',
      },
    },
  },
  plugins: [],
};
