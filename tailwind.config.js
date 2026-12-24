import defaultTheme from 'tailwindcss/defaultTheme'

// Colors are CSS variables (see src/index.css), so one class works in both light and dark mode
const themeColor = (name) => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: themeColor('paper'),
        card: themeColor('card'),
        ink: themeColor('ink'),
        muted: themeColor('muted'),
        line: themeColor('line'),
        accent: themeColor('accent'),
        forest: themeColor('forest'),
        mustard: themeColor('mustard'),
        danger: themeColor('danger'),
        pine: '#24493f',
        cream: '#fffaf1',
      },
      fontFamily: {
        sans: ['"DM Sans"', ...defaultTheme.fontFamily.sans],
        display: ['Fraunces', 'Georgia', ...defaultTheme.fontFamily.serif],
        mono: ['"JetBrains Mono"', ...defaultTheme.fontFamily.mono],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        marquee: 'marquee 32s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        marquee: {
          to: { transform: 'translateX(-50%)' },
        },
      },
    },
  },
  plugins: [],
}
