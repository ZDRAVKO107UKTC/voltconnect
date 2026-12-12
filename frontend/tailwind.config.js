/** @type {import('tailwindcss').Config} */
// VoltGrid design tokens (UI_DESIGN.md):
// every colour is a semantic CSS variable (see src/index.css) so light and dark use tonal variants that pass WCAG AA.
const v = (name) => `hsl(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: v('border'),
        input: v('input'),
        ring: v('ring'),
        background: v('background'),
        foreground: v('foreground'),
        surface: v('surface'),
        elevated: v('elevated'),
        interactive: v('interactive'),
        volt: v('volt'),
        subtle: v('subtle-foreground'),
        primary: { DEFAULT: v('primary'), foreground: v('primary-foreground'), soft: v('primary-soft') },
        accent: { DEFAULT: v('accent'), foreground: v('accent-foreground') },
        success: v('success'),
        info: v('info'),
        warning: v('warning'),
        danger: v('danger'),
        muted: { DEFAULT: v('muted'), foreground: v('muted-foreground') },
        card: { DEFAULT: v('card'), foreground: v('foreground') },
      },
      // Restrained radii: precise, engineered surfaces rather than soft pills.
      borderRadius: { '3xl': '1.25rem', '2xl': '1rem', xl: '0.875rem', lg: '0.625rem', md: '0.5rem', sm: '0.3125rem' },
      fontFamily: {
        // Cyrillic glyphs fall back from Space Grotesk to Manrope, keeping the Bulgarian UI consistent.
        display: ['"Space Grotesk Variable"', '"Manrope Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Manrope Variable"', 'system-ui', '"Segoe UI"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', '"Cascadia Mono"', 'monospace'],
      },
      transitionTimingFunction: { apple: 'cubic-bezier(0.25, 0.1, 0.25, 1)' },
      fontSize: { '2xs': ['0.6875rem', { lineHeight: '1rem' }] },
      boxShadow: {
        card: '0 1px 0 0 hsl(var(--foreground) / 0.03)',
        pop: '0 20px 50px -12px rgb(0 0 0 / 0.22), 0 8px 20px -8px rgb(0 0 0 / 0.10)',
        glow: '0 0 0 1px hsl(var(--primary) / 0.5), 0 0 24px -4px hsl(var(--primary) / 0.45)',
      },
      keyframes: {
        pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        popIn: { from: { opacity: 0, transform: 'translate(-50%, -48%) scale(0.97)' }, to: { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' } },
        slideIn: { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        aurora: { '0%,100%': { transform: 'translate3d(0,0,0) scale(1)' }, '50%': { transform: 'translate3d(-4%,3%,0) scale(1.08)' } },
        ripple: { '0%': { transform: 'scale(1)', opacity: 0.6 }, '100%': { transform: 'scale(2.2)', opacity: 0 } },
      },
      animation: {
        'pulse-dot': 'pulseDot 1.6s ease-in-out infinite',
        'fade-in': 'fadeIn 160ms ease-out',
        'pop-in': 'popIn 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in': 'slideIn 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        aurora: 'aurora 14s ease-in-out infinite',
        ripple: 'ripple 1.8s ease-out infinite',
      },
    },
  },
  plugins: [],
};
