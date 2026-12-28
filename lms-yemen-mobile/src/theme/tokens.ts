// LMS Yemen Mobile — elevated design tokens (ocean/navy/sky/gold philosophy from logo.svg)
export const colors = {
  navy: '#032D67',
  navyDeep: '#061A38',
  navyAbyss: '#041227',
  surface: '#0B1E3B',
  surface2: '#10284D',
  surfaceElevated: '#13315C',
  surfaceGlass: 'rgba(11, 30, 59, 0.88)',
  ocean: '#0EA5E9',
  sky: '#38BDF8',
  skySoft: 'rgba(56, 189, 248, 0.14)',
  skyBorder: 'rgba(56, 189, 248, 0.36)',
  gold: '#FBBF24',
  goldSoft: 'rgba(251, 191, 36, 0.14)',
  goldBorder: 'rgba(251, 191, 36, 0.38)',
  success: '#10B981',
  successLight: '#34D399',
  successSoft: 'rgba(16, 185, 129, 0.14)',
  successBorder: 'rgba(16, 185, 129, 0.38)',
  danger: '#F43F5E',
  dangerSoft: 'rgba(244, 63, 94, 0.14)',
  dangerBorder: 'rgba(244, 63, 94, 0.38)',
  violet: '#A78BFA',
  violetSoft: 'rgba(167, 139, 250, 0.14)',
  text: '#F1F5F9',
  textSoft: '#CFE3F7',
  textDim: '#94A3B8',
  textMuted: '#64748B',
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(148, 197, 255, 0.22)',
  track: 'rgba(255, 255, 255, 0.09)',
  overlay: 'rgba(2, 10, 24, 0.68)',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  headerSpace: 118,
  navClearance: 108,
} as const;

export const radii = {
  sm: 10,
  control: 14,
  card: 20,
  hero: 24,
  sheet: 26,
  pill: 999,
} as const;

export const font = {
  family: 'Tajawal',
  weights: { regular: '400', medium: '500', bold: '700', black: '800' },
  sizes: { micro: 12, small: 13, body: 14, title: 16, section: 18, hero: 22, display: 28 },
} as const;

export const touch = { min: 44 } as const;

export const shadows = {
  card: {
    shadowColor: '#020B1C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  hero: {
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 8,
  },
  nav: {
    shadowColor: '#010814',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 12,
  },
  goldGlow: {
    shadowColor: '#FBBF24',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
} as const;
