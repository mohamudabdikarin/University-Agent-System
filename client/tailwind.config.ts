import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx}',
    './lib/**/*.{js,ts,jsx,tsx}',
    './store/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // ─── Executive Slate & Sapphire Design Tokens ────────────
        'oxford-blue': '#0F172A',
        'oxford-blue-700': '#1E2A3B',
        'oxford-blue-600': '#273549',
        'sapphire': '#2563EB',
        'sapphire-600': '#1D4ED8',
        'sapphire-100': '#EFF6FF',
        'champagne': '#D4AF37',
        'champagne-100': '#FEF9E7',
        'ghost-white': '#F8F9FF',
        'slate-gray': '#64748B',

        // ─── Stitch Design System Named Colors ───────────────────
        'surface': '#F8F9FF',
        'surface-low': '#EFF4FF',
        'surface-container': '#E5EEFF',
        'surface-high': '#DCE9FF',
        'surface-highest': '#D3E4FE',
        'surface-lowest': '#FFFFFF',
        'on-surface': '#0B1C30',
        'on-surface-variant': '#45464D',
        'outline': '#76777D',
        'outline-variant': '#C6C6CD',
        'inverse-surface': '#213145',
        'inverse-primary': '#B4C5FF',
        'primary-container': '#00174B',
        'secondary': '#565E74',
        'secondary-container': '#DAE2FD',
        'tertiary': '#735C00',
        'tertiary-container': '#CBA72F',

        // ─── Status Colors ────────────────────────────────────────
        'status-pending': '#F59E0B',
        'status-active': '#10B981',
        'status-suspended': '#EF4444',
        'status-rejected': '#6B7280',
        'status-terminated': '#7C3AED',
        'status-review': '#3B82F6',
        'status-offer': '#8B5CF6',
        'status-enrolled': '#10B981',
      },
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['var(--font-plus-jakarta)', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        sc: ['Noto Sans SC', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['3.5rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '700' }],
        'display-md': ['2.5rem', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-lg': ['2rem', { lineHeight: '1.25', letterSpacing: '-0.015em', fontWeight: '600' }],
        'headline-md': ['1.5rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        'title-lg': ['1.125rem', { lineHeight: '1.4', fontWeight: '600' }],
        'title-md': ['1rem', { lineHeight: '1.5', fontWeight: '600' }],
        'body-lg': ['1rem', { lineHeight: '1.7', fontWeight: '400' }],
        'body-md': ['0.875rem', { lineHeight: '1.6', fontWeight: '400' }],
        'label-lg': ['0.875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.04em' }],
        'label-md': ['0.75rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.06em' }],
        'label-sm': ['0.6875rem', { lineHeight: '1.4', fontWeight: '700', letterSpacing: '0.08em' }],
      },
      borderRadius: {
        'ui': '0.375rem',   // 6px — buttons
        'card': '0.75rem',  // 12px — cards
        'panel': '1rem',    // 16px — panels
        'pill': '9999px',   // pill
      },
      boxShadow: {
        'ambient': '0 24px 48px -12px rgba(11, 28, 48, 0.08)',
        'ambient-sm': '0 8px 24px -4px rgba(11, 28, 48, 0.06)',
        'ambient-lg': '0 40px 80px -20px rgba(11, 28, 48, 0.12)',
        'glow-sapphire': '0 0 0 3px rgba(37, 99, 235, 0.15)',
      },
      backgroundImage: {
        'gradient-primary': 'linear-gradient(135deg, #000000, #00174B)',
        'gradient-sapphire': 'linear-gradient(135deg, #2563EB, #1D4ED8)',
        'gradient-champagne': 'linear-gradient(135deg, #D4AF37, #B8960C)',
        'gradient-surface': 'linear-gradient(180deg, #F8F9FF 0%, #EFF4FF 100%)',
      },
      backdropBlur: {
        'glass': '8px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-gentle': 'pulseGentle 2s ease-in-out infinite',
        'shimmer': 'shimmer 1.5s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(20px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulseGentle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
