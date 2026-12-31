import '../global.css';

import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LockScreen } from '@/components/LockScreen';
import { IconButton } from '@/components/ui-app';
import { isAppLockEnabled } from '@/services/appLock';
import { darkColors, lightColors } from '@/theme/paperTheme';

function RootContent() {
  // Reactive hook: re-renders when the system switches light/dark.
  // NativeWind tokens (src/global.css) follow the same system
  // scheme via their media-query definitions.
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // The whole app sits above the gesture/navigation bar. Some phones
  // report a smaller (or zero) bottom inset than the visible button
  // bar, so on Android always reserve at least 56dp — taller than any
  // standard 3-button or gesture bar — keeping bottom UI tappable.
  const bottomInset = Platform.OS === 'android' ? Math.max(insets.bottom, 56) : insets.bottom;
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
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingBottom: bottomInset,
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {locked === null ? (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.background,
          }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : locked ? (
        <LockScreen onUnlock={() => setLocked(false)} />
      ) : (
        <Stack
          screenOptions={{
            // Navigation headers do not follow the app theme by
            // default (white bar in dark mode) — theme them here.
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.onSurface,
            headerTitleStyle: { color: colors.onSurface },
          }}>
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
    </View>
  );
}

export default function RootLayout() {
  // Explicit provider with initial metrics so insets are correct from
  // the very first frame (avoids a flash of zero-inset layout).
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <RootContent />
    </SafeAreaProvider>
  );
}
