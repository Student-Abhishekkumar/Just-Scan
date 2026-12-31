import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text, TextInput, useTheme } from '@/components/ui-app';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { authenticateBiometric, canUseBiometrics, verifyPin } from '@/services/appLock';

import { spacing } from '@/theme/paperTheme';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const theme = useTheme();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    canUseBiometrics().then(setBiometricAvailable).catch(() => undefined);
  }, []);

  const tryPin = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await verifyPin(pin)) {
        onUnlock();
      } else {
        setError('Incorrect PIN. Try again.');
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  };

  const tryBiometric = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await authenticateBiometric()) {
        onUnlock();
      } else {
        setError('Fingerprint sign-in did not succeed. Use your PIN.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <MaterialCommunityIcons name="shield-lock-outline" size={64} color={theme.colors.primary} />
      <Text variant="headlineSmall">Just Scan is locked</Text>
      <Text variant="bodyMedium" style={styles.hint}>
        Enter your PIN to unlock your documents.
      </Text>
      <TextInput
        mode="outlined"
        label="PIN"
        value={pin}
        onChangeText={setPin}
        secureTextEntry
        keyboardType="number-pad"
        autoFocus
        editable={!busy}
        onSubmitEditing={tryPin}
        accessibilityLabel="PIN"
        style={styles.input}
      />
      {error ? (
        <Text variant="bodySmall" style={[styles.error, { color: theme.colors.error }]}>
          {error}
        </Text>
      ) : null}
      <Button mode="contained" onPress={tryPin} loading={busy} disabled={busy || pin.length === 0} style={styles.button}>
        Unlock
      </Button>
      {biometricAvailable ? (
        <Button mode="outlined" icon="fingerprint" onPress={tryBiometric} disabled={busy} style={styles.button}>
          Use fingerprint
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  hint: {
    textAlign: 'center',
    opacity: 0.75,
  },
  input: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  error: {},
  button: {
    alignSelf: 'stretch',
  },
});
