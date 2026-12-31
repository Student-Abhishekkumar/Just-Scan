import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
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
  useTheme,
} from '@/components/ui-app';

import {
  canUseBiometrics,
  disableAppLock,
  hasPinSet,
  isAppLockEnabled,
  setPin,
} from '@/services/appLock';
import { checkForUpdateNow, currentVersion } from '@/services/appUpdate';
import { CURRENT_BUILD_NUMBER } from '@/services/appUpdateVersion';
import { pickBackupZip } from '@/services/gallery';
import { clearCache, restoreBackup, shareBackup } from '@/services/backup';
import {
  listDeletedDocuments,
  permanentlyDeleteDocument,
  restoreDeletedDocument,
  listDocuments,
  type DocumentSummary,
} from '@/services/documents';
import { getSetting } from '@/db/database';

import { spacing } from '@/theme/paperTheme';

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [pinSet, setPinSet] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [pinDialog, setPinDialog] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [restoreUri, setRestoreUri] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<DocumentSummary[]>([]);
  const [storageBytes, setStorageBytes] = useState(0);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [foreverTarget, setForeverTarget] = useState<DocumentSummary | null>(null);

  const refresh = useCallback(async () => {
    setLockEnabled(await isAppLockEnabled().catch(() => false));
    setPinSet(await hasPinSet().catch(() => false));
    setBiometric(await canUseBiometrics().catch(() => false));
    setDeleted(await listDeletedDocuments().catch(() => []));
    const all = await listDocuments('', 'newest').catch(() => []);
    setStorageBytes(all.reduce((sum, d) => sum + d.sizeBytes, 0));
    const last = await getSetting('last_backup_at').catch(() => null);
    setLastBackupAt(last ? Number(last) : null);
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

  const onRestoreDeleted = async (doc: DocumentSummary) => {
    try {
      await restoreDeletedDocument(doc.id);
      setSnackbar('Restored');
      await refresh();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not restore.');
    }
  };

  const onDeleteForever = async () => {
    if (!foreverTarget) return;
    setBusy(true);
    try {
      await permanentlyDeleteDocument(foreverTarget.id);
      setForeverTarget(null);
      setSnackbar('Deleted forever');
      await refresh();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not delete forever.');
    } finally {
      setBusy(false);
    }
  };

  const onClearCache = async () => {
    setBusy(true);
    try {
      const removed = await clearCache();
      setClearConfirm(false);
      setSnackbar(`Cache cleared (${removed} item${removed === 1 ? '' : 's'} removed)`);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not clear cache.');
    } finally {
      setBusy(false);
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

  const onCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const result = await checkForUpdateNow();
      if (result.kind === 'update') {
        // Home re-checks on focus and shows the download banner.
        router.back();
      } else if (result.kind === 'latest') {
        setSnackbar(`You're up to date — Just Scan ${currentVersion()} (test build ${CURRENT_BUILD_NUMBER}).`);
      } else {
        setSnackbar("Couldn't check for updates. Internet connection needed.");
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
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
        <List.Item
          title="Last backup"
          description={
            lastBackupAt
              ? new Date(lastBackupAt).toLocaleDateString()
              : 'No backup exported yet from this device.'
          }
          left={(props) => <List.Icon {...props} icon="backup-restore" />}
        />
        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.section}>
          Trash
        </Text>
        {deleted.length === 0 ? (
          <List.Item
            title="Trash is empty"
            description="Deleted documents stay here until you delete them forever."
            left={(props) => <List.Icon {...props} icon="trash-can-outline" />}
          />
        ) : (
          deleted.map((doc) => (
            <List.Item
              key={doc.id}
              title={doc.name}
              description={`${doc.pageCount} pages`}
              left={(props) => <List.Icon {...props} icon="file-document-outline" />}
              right={() => (
                <View style={styles.trashActions}>
                  <Button compact icon="restore" onPress={() => onRestoreDeleted(doc)} disabled={busy}>
                    Restore
                  </Button>
                  <Button
                    compact
                    icon="delete-forever-outline"
                    textColor={theme.colors.error}
                    onPress={() => setForeverTarget(doc)}
                    disabled={busy}>
                    Forever
                  </Button>
                </View>
              )}
            />
          ))
        )}
        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.section}>
          Storage
        </Text>
        <List.Item
          title="Documents size"
          description={`PDF files total about ${(storageBytes / (1024 * 1024)).toFixed(1)} MB (page images are kept too).`}
          left={(props) => <List.Icon {...props} icon="database-outline" />}
        />
        <List.Item
          title="Clear cache"
          description="Removes temporary files. Your saved documents are not affected."
          left={(props) => <List.Icon {...props} icon="delete-sweep-outline" />}
          onPress={() => setClearConfirm(true)}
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
          title="Check for updates"
          description={checkingUpdate ? 'Checking GitHub Releases…' : 'Look for a newer test build right now.'}
          left={(props) => <List.Icon {...props} icon="cellphone-arrow-down" />}
          onPress={onCheckUpdates}
          disabled={checkingUpdate || busy}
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

      <Portal>
        <Dialog visible={foreverTarget !== null} onDismiss={() => setForeverTarget(null)}>
          <Dialog.Title>Delete forever?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {`“${foreverTarget?.name ?? ''}” will be permanently deleted from this device. This can't be undone.`}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setForeverTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button mode="contained" buttonColor={theme.colors.error} icon="delete-forever-outline" onPress={onDeleteForever} loading={busy} disabled={busy}>
              Delete forever
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog visible={clearConfirm} onDismiss={() => setClearConfirm(false)}>
          <Dialog.Title>Clear cache?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Temporary files will be removed. Saved documents, page images and settings are not affected.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setClearConfirm(false)} disabled={busy}>
              Cancel
            </Button>
            <Button mode="contained" onPress={onClearCache} loading={busy} disabled={busy}>
              Clear cache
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
  trashActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
