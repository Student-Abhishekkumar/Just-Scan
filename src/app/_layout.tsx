import '../global.css';

import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { HeroUINativeProvider } from 'heroui-native/provider';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider>
        <StatusBar style="auto" />
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Just Scan' }} />
          <Stack.Screen name="scan-session" options={{ title: 'Review pages', headerShown: false }} />
          <Stack.Screen name="document/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="document/[id]/edit" options={{ headerShown: false }} />
        </Stack>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
