import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Appbar,
  Button,
  Dialog,
  Divider,
  List,
  Portal,
  Snackbar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';

import {
  canUseBiometrics,
  disableAppLock,
  hasPinSet,
  isAppLockEnabled,
  setPin,
} from '@/services/appLock';
import { currentVersion } from '@/services/appUpdate';
import { CURRENT_BUILD_NUMBER } from '@/services/appUpdateVersion';
import { pickBackupZip } from '@/services/gallery';
import { restoreBackup, shareBackup } from '@/services/backup';
import { spacing } from '@/theme/paperTheme';

export default function SettingsScreen() {
  const [lockEnabled, setLockEnabled] = useState(false);
  const [pinSet, setPinSet] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [pinDialog, setPinDialog] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [restoreUri, setRestoreUri] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLockEnabled(await isAppLockEnabled().catch(() => false));
    setPinSet(await hasPinSet().catch(() => false));
    setBiometric(await canUseBiometrics().catch(() => false));
  }, []);

  useEffect(() => {
    Promise.resolve().then(refresh);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const onToggleLock = async (value: boolean) => {
    if (value) {
      if (await hasPinSet()) {
        await setPinDialogOpen(true);
      } else {
        setPinDialogOpen(true);
      }
    } else {
      setBusy(true);
      try {
        await disableAppLock();
        setLockEnabled(false);
        setPinSet(false);
        setSnackbar('App lock off');
      } catch (e) {
        setSnackbar(e instanceof Error ? e.message : 'Could not turn off app lock.');
      } finally {
        setBusy(false);
      }
    }
  };

  const setPinDialogOpen = (open: boolean) => {
    setPin1('');
    setPin2('');
    setPinDialog(open);
    return Promise.resolve();
  };

  const onSavePin = async () => {
    if (pin1.length < 4) {
      setSnackbar('PIN must be at least 4 digits.');
      return;
    }
    if (pin1 !== pin2) {
      setSnackbar('PINs do not match.');
      return;
    }
    setBusy(true);
    try {
      await setPin(pin1);
      setPinDialog(false);
      setLockEnabled(true);
      setPinSet(true);
      setSnackbar('App lock on. You will be asked for this PIN on open.');
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not set PIN.');
    } finally {
      setBusy(false);
    }
  };

  const onExport = async () => {
    setBusy(true);
    try {
      await shareBackup();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Backup export failed.');
    } finally {
      setBusy(false);
    }
  };

  const onPickRestore = async () => {
    try {
      const uri = await pickBackupZip();
      if (uri) setRestoreUri(uri);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not open the backup file.');
    }
  };

  const onRestoreConfirm = async () => {
    if (!restoreUri) return;
    setBusy(true);
    try {
      const message = await restoreBackup(restoreUri);
      setRestoreUri(null);
      setSnackbar(message);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Restore failed. Nothing was changed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Appbar.Header>
        <Appbar.Content title="Settings" />
      </Appbar.Header>
      <ScrollView contentContainerStyle={styles.body}>
        <Text variant="titleMedium" style={styles.section}>
          Security
        </Text>
        <List.Item
          title="App lock (PIN / fingerprint)"
          description={
            biometric
              ? 'On open, unlock with fingerprint or PIN.'
              : 'On open, unlock with your PIN. (No fingerprint enrolled on this device.)'
          }
          right={() => (
            <Switch value={lockEnabled} onValueChange={onToggleLock} disabled={busy} accessibilityLabel="App lock" />
          )}
        />
        <List.Item
          title={pinSet ? 'Change PIN' : 'Set PIN'}
          description={pinSet ? 'Update the PIN used to unlock the app.' : 'Choose a PIN before turning the lock on.'}
          left={(props) => <List.Icon {...props} icon="key-variant" />}
          onPress={() => setPinDialogOpen(true)}
          disabled={busy}
        />
        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.section}>
          Backup
        </Text>
        <List.Item
          title="Export backup"
          description="One ZIP with all documents, pages and details. Keep it somewhere safe."
          left={(props) => <List.Icon {...props} icon="archive-arrow-up-outline" />}
          onPress={onExport}
          disabled={busy}
        />
        <List.Item
          title="Restore backup"
          description="Replaces current data with the backup’s content. A safety copy is kept first."
          left={(props) => <List.Icon {...props} icon="archive-arrow-down-outline" />}
          onPress={onPickRestore}
          disabled={busy}
        />
        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.section}>
          About
        </Text>
        <List.Item
          title={`Just Scan ${currentVersion()}`}
          description={`Test build ${CURRENT_BUILD_NUMBER}. Updates are checked automatically from GitHub Releases when a newer published release exists.`}
          left={(props) => <List.Icon {...props} icon="information-outline" />}
        />
        <List.Item
          title="On-device only"
          description="No account, no ads, no tracking. Documents never leave this phone except when you share them."
          left={(props) => <List.Icon {...props} icon="shield-check-outline" />}
        />
      </ScrollView>

      <Portal>
        <Dialog visible={pinDialog} onDismiss={() => setPinDialogOpen(false)}>
          <Dialog.Title>{pinSet ? 'Change PIN' : 'Set PIN'}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              label="New PIN (at least 4 digits)"
              value={pin1}
              onChangeText={setPin1}
              secureTextEntry
              keyboardType="number-pad"
              autoFocus
              accessibilityLabel="New PIN"
            />
            <TextInput
              mode="outlined"
              label="Confirm PIN"
              value={pin2}
              onChangeText={setPin2}
              secureTextEntry
              keyboardType="number-pad"
              style={{ marginTop: 8 }}
              accessibilityLabel="Confirm PIN"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPinDialogOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button mode="contained" onPress={onSavePin} loading={busy} disabled={busy || !pin1 || !pin2}>
              Save PIN
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog visible={restoreUri !== null} onDismiss={() => setRestoreUri(null)}>
          <Dialog.Title>Restore this backup?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Your current documents will be replaced by the backup. A safety copy of the current data is kept in the
              app cache first. This cannot be undone from inside the app.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRestoreUri(null)} disabled={busy}>
              Cancel
            </Button>
            <Button mode="contained" onPress={onRestoreConfirm} loading={busy} disabled={busy}>
              Restore
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={snackbar !== null} onDismiss={() => setSnackbar(null)} duration={6000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  section: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  divider: {
    marginVertical: spacing.md,
  },
});
