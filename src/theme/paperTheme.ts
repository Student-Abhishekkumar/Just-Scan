import { MD3LightTheme } from 'react-native-paper';

/** App theme. Colors/fonts live here so screens never hard-code them. */
export const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#1B5E20',
    secondary: '#EF6C00',
  },
};
