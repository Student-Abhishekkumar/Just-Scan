import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

/**
 * Just Scan design tokens ("Ink & Paper"): warm paper surfaces,
 * deep green ink. Screens import these — never hard-code colours.
 */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, round: 999 } as const;
export const touch = { min: 48 } as const;

const fontOverrides = (base: MD3Theme['fonts']): MD3Theme['fonts'] => ({
  ...base,
  headlineSmall: { ...base.headlineSmall, letterSpacing: 0 },
  titleLarge: { ...base.titleLarge, letterSpacing: 0 },
});

export const lightPaperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 4,
  fonts: fontOverrides(MD3LightTheme.fonts),
  colors: {
    ...MD3LightTheme.colors,
    primary: '#0C5B45', primaryContainer: '#CDE8DD',
    onPrimary: '#FFFFFF', onPrimaryContainer: '#07392B',
    secondary: '#3E5C6B', secondaryContainer: '#D7E6EC',
    onSecondary: '#FFFFFF', onSecondaryContainer: '#16303C',
    tertiary: '#7A4A00', tertiaryContainer: '#FBE8C3',
    onTertiary: '#FFFFFF', onTertiaryContainer: '#5C4300',
    background: '#F7F5F0', surface: '#FFFEFA',
    surfaceVariant: '#E9E4D8', onSurfaceVariant: '#46554F',
    onSurface: '#1C2B26', onBackground: '#1C2B26',
    surfaceDisabled: 'rgba(28, 43, 38, 0.12)',
    onSurfaceDisabled: 'rgba(28, 43, 38, 0.38)',
    outline: '#7A8880', outlineVariant: '#D8D2C4',
    error: '#B3261E', errorContainer: '#F9DEDC',
    onError: '#FFFFFF', onErrorContainer: '#410E0B',
    inverseSurface: '#1C2B26', inverseOnSurface: '#F7F5F0', inversePrimary: '#8ED4B8',
    shadow: '#101613', scrim: '#101613', backdrop: 'rgba(29, 26, 34, 0.4)',
    elevation: {
      level0: 'transparent', level1: '#FFFFFF', level2: '#FBF9F4',
      level3: '#F6F2EA', level4: '#F1ECE2', level5: '#EDE6D8',
    },
  },
};

export const darkPaperTheme: MD3Theme = {
  ...MD3DarkTheme,
  roundness: 4,
  fonts: fontOverrides(MD3DarkTheme.fonts),
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#8ED4B8', primaryContainer: '#0C5B45',
    onPrimary: '#063327', onPrimaryContainer: '#BFE9D8',
    secondary: '#9FC6D6', secondaryContainer: '#294855',
    onSecondary: '#0F2E3A', onSecondaryContainer: '#D7E6EC',
    tertiary: '#EBBE6A', tertiaryContainer: '#4A3600',
    onTertiary: '#3A2A00', onTertiaryContainer: '#FFEFC2',
    background: '#101613', surface: '#171F1B',
    surfaceVariant: '#252E28', onSurfaceVariant: '#A8B8B0',
    onSurface: '#E4EAE6', onBackground: '#E4EAE6',
    surfaceDisabled: 'rgba(228, 234, 230, 0.12)',
    onSurfaceDisabled: 'rgba(228, 234, 230, 0.38)',
    outline: '#6B7D73', outlineVariant: '#3A463F',
    error: '#FFB4AB', errorContainer: '#93000A',
    onError: '#690005', onErrorContainer: '#FFDAD6',
    inverseSurface: '#E4EAE6', inverseOnSurface: '#1C2B26', inversePrimary: '#0C5B45',
    shadow: '#000000', scrim: '#000000', backdrop: 'rgba(16, 22, 19, 0.4)',
    elevation: {
      level0: 'transparent', level1: '#1B241F', level2: '#212B25',
      level3: '#26312A', level4: '#2A352E', level5: '#2F3A32',
    },
  },
};

/** Back-compat aliases. Root layout picks by colour scheme. */
export const paperTheme = lightPaperTheme;
export const paperDarkTheme = darkPaperTheme;
