/**
 * Design tokens. Do not import a palette directly: `useTheme` and
 * `useThemedStyles` re-render on a scheme change. The loading screen is the
 * exception, as it renders above ThemeProvider.
 */

export type ColorScheme = 'light' | 'dark';

export type CategoryName =
  | 'Transport'
  | 'Accommodation'
  | 'Activity'
  | 'Food'
  | 'Souvenir'
  | 'Material';

export interface Colors {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;

  text: string;
  textMuted: string;
  textFaint: string;

  accent: string;
  accentSoft: string;

  success: string;
  warning: string;
  danger: string;

  category: Record<CategoryName, string>;
}

/**
 * Identical in both schemes, because colour is how a category is tracked across
 * rows and charts. Fills only, never text.
 */
const category: Record<CategoryName, string> = {
  Transport: '#4F8DFF',
  Accommodation: '#A47CF3',
  Activity: '#3ECF8E',
  Food: '#F5B54B',
  Souvenir: '#F2545B',
  Material: '#4BC5D9',
};

const darkColors: Colors = {
  bg: '#0B0E14',
  surface: '#141924',
  surfaceRaised: '#1C2230',
  border: '#262E3D',

  text: '#F2F5FA',
  textMuted: '#93A0B5',
  textFaint: '#5E6B80',

  accent: '#4F8DFF',
  accentSoft: 'rgba(79, 141, 255, 0.14)',

  success: '#3ECF8E',
  warning: '#F5B54B',
  danger: '#F2545B',

  category,
};

/**
 * Accent and status colours are darker here: the dark-scheme tints fall to
 * between 1.8:1 and 3.4:1 on white, too faint for text.
 */
const lightColors: Colors = {
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceRaised: '#EEF2F8',
  border: '#DCE3ED',

  text: '#121826',
  textMuted: '#5A6779',
  textFaint: '#8B95A6',

  accent: '#2C67D6',
  accentSoft: 'rgba(44, 103, 214, 0.12)',

  success: '#12805A',
  warning: '#A96B00',
  danger: '#C8323F',

  category,
};

export const palettes: Record<ColorScheme, Colors> = {
  light: lightColors,
  dark: darkColors,
};

/** Near-black or white text, whichever suits the fill. */
export function onFill(fill: string): string {
  const hex = fill.replace('#', '');
  if (hex.length !== 6) return '#FFFFFF';
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance > 0.4 ? '#0B0E14' : '#FFFFFF';
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Milliseconds. A sheet deliberately leaves faster than it arrives. */
export const motion = {
  sheetIn: 260,
  sheetOut: 200,
} as const;

export const type = {
  display: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  label: { fontSize: 13, fontWeight: '600' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
} as const;
