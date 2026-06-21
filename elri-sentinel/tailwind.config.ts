import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#002D72',
          mid: '#004AAD',
          light: '#0066CC',
          pale: '#E3EBF8',
        },
        customs: {
          green: '#00843D',
          'green-pale': '#E0F4EB',
          red: '#C8102E',
          'red-pale': '#FDECEA',
          amber: '#E65100',
          'amber-pale': '#FFF3E0',
          yellow: '#F39C12',
        },
        surface: '#EEF2F7',
        card: '#FFFFFF',
        border: '#E1E8F0',
        muted: '#6B7C93',
        faint: '#8A9BB0',
        ink: '#1a2744',
      },
      fontFamily: {
        sans: ['var(--font-noto)', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
