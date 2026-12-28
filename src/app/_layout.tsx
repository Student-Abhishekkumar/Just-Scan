import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Appearance, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack, useRouter } from 'expo-router';
import { IconButton, PaperProvider, Portal } from 'react-native-paper';

import { LockScreen } from '@/components/LockScreen';
import { isAppLockEnabled } from '@/services/appLock';
import { darkPaperTheme, lightPaperTheme } from '@/theme/paperTheme';

export default function RootLayout() {
  const scheme = Appearance.getColorScheme();
  const theme = scheme === 'dark' ? darkPaperTheme : lightPaperTheme;
  const router = useRouter();
  // null = still checking, true = locked, false = unlocked/no lock
  const [locked, setLocked] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    isAppLockEnabled()
      .then((enabled) => {
        if (!cancelled) setLocked(enabled);
      })
      .catch(() => {
        if (!cancelled) setLocked(false);
      });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        isAppLockEnabled()
          .then((enabled) => {
            if (enabled && !cancelled) setLocked(true);
          })
          .catch(() => undefined);
      }
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  return (
    <PaperProvider theme={theme}>
      <Portal.Host>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {locked === null ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : locked ? (
          <LockScreen onUnlock={() => setLocked(false)} />
        ) : (
          <Stack>
            <Stack.Screen
              name="index"
              options={{
                title: 'Just Scan',
                headerRight: () => (
                  <IconButton
                    icon="cog-outline"
                    accessibilityLabel="Settings"
                    onPress={() => router.push('/settings' as never)}
                  />
                ),
              }}
            />
            <Stack.Screen name="settings" options={{ title: 'Settings', headerShown: false }} />
            <Stack.Screen name="scan-session" options={{ title: 'Review pages', headerShown: false }} />
            <Stack.Screen name="document/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="document/[id]/edit" options={{ headerShown: false }} />
            <Stack.Screen name="document/[id]/signature" options={{ headerShown: false }} />
          </Stack>
        )}
      </Portal.Host>
    </PaperProvider>
  );
}
