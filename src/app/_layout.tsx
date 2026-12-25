import { Stack } from 'expo-router';
import { PaperProvider } from 'react-native-paper';

import { paperTheme } from '@/theme/paperTheme';

export default function RootLayout() {
  return (
    <PaperProvider theme={paperTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Just Scan' }} />
      </Stack>
    </PaperProvider>
  );
}
