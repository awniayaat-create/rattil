import { useColorScheme } from 'react-native';
import { useSettings } from '../state/settings';

/** Rattil brand: deep teal ink on warm paper, with a restrained gold accent. */
const palette = {
  teal900: '#0B3A45',
  teal700: '#0F4C5C',
  teal500: '#1F7A8C',
  teal100: '#D7ECEF',
  sand50: '#FBF8F2',
  sand100: '#F4EDE1',
  sand300: '#E4D6BD',
  gold: '#C9A227',
  ink: '#1B1B1B',
  slate: '#5C6670',
  green: '#2E8B57',
  amber: '#D08C1F',
  red: '#C0392B',
  grey: '#9AA3AB',
  purple: '#7D5BA6',
};

export interface Theme {
  dark: boolean;
  colors: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    border: string;
    text: string;
    textMuted: string;
    primary: string;
    primaryText: string;
    accent: string;
    correct: string;
    close: string;
    wrong: string;
    missed: string;
    extra: string;
  };
  radius: { sm: number; md: number; lg: number };
  space: (n: number) => number;
  font: { quran: number; title: number; body: number; small: number };
}

const base = {
  radius: { sm: 8, md: 14, lg: 22 },
  space: (n: number) => n * 4,
  font: { quran: 26, title: 22, body: 16, small: 13 },
};

export const lightTheme: Theme = {
  ...base,
  dark: false,
  colors: {
    bg: palette.sand50,
    surface: '#FFFFFF',
    surfaceAlt: palette.sand100,
    border: palette.sand300,
    text: palette.ink,
    textMuted: palette.slate,
    primary: palette.teal700,
    primaryText: '#FFFFFF',
    accent: palette.gold,
    correct: palette.green,
    close: palette.amber,
    wrong: palette.red,
    missed: palette.grey,
    extra: palette.purple,
  },
};

export const darkTheme: Theme = {
  ...base,
  dark: true,
  colors: {
    bg: '#0E1416',
    surface: '#162024',
    surfaceAlt: '#1C2A2F',
    border: '#2A3A40',
    text: '#EDEAE4',
    textMuted: '#9DAAB0',
    primary: palette.teal500,
    primaryText: '#FFFFFF',
    accent: palette.gold,
    correct: '#4CC38A',
    close: '#F0B44C',
    wrong: '#FF6B5B',
    missed: '#7B868E',
    extra: '#B496E0',
  },
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const pref = useSettings((s) => s.theme);
  const dark = pref === 'system' ? scheme === 'dark' : pref === 'dark';
  return dark ? darkTheme : lightTheme;
}
