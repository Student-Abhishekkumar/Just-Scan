import { Appearance } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { PaperProvider, Portal } from 'react-native-paper';

import { darkPaperTheme, lightPaperTheme } from '@/theme/paperTheme';

export default function RootLayout() {
  const scheme = Appearance.getColorScheme();
  const theme = scheme === 'dark' ? darkPaperTheme : lightPaperTheme;

  return (
    <PaperProvider theme={theme}>
      <Portal.Host>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Just Scan' }} />
          <Stack.Screen name="scan-session" options={{ title: 'Review pages', headerShown: false }} />
          <Stack.Screen name="document/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="document/[id]/edit" options={{ headerShown: false }} />
        </Stack>
      </Portal.Host>
    </PaperProvider>
  );
}
