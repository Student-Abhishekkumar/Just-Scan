import { useState } from 'react';
import { View } from 'react-native';

import { AppButton, AppDialog, AppTextField } from '@/components/ui';
import { INVALID_NAME_CHARS } from '@/services/suggestedName';
import { spacing } from '@/theme/paperTheme';

interface RenameDialogProps {
  visible: boolean;
  initialName: string;
  busy: boolean;
  onDismiss: () => void;
  onSave: (name: string) => void;
}

export function RenameDialog({ visible, initialName, busy, onDismiss, onSave }: RenameDialogProps) {
  // Callers render with a key tied to the target document, so the
  // field resets to initialName on each new dialog target.
  const [value, setValue] = useState(initialName);

  const trimmed = value.trim();
  const invalidChars = INVALID_NAME_CHARS.test(trimmed);
  const errorText =
    trimmed.length === 0
      ? "Name can't be empty."
      : invalidChars
        ? "Those characters can't be used in a name."
        : null;
  const canSave = !busy && trimmed.length > 0 && !invalidChars && trimmed !== initialName;

  return (
    <AppDialog visible={visible} title="Rename document" onDismiss={busy ? undefined : onDismiss}>
      <AppTextField
        label="Document name"
        value={value}
        onChangeText={setValue}
        autoFocus
        selectTextOnFocus
        maxLength={80}
        disabled={busy}
        errorText={errorText}
        onSubmitEditing={() => canSave && onSave(trimmed)}
        accessibilityLabel="Document name"
      />
      <View style={styles.actions}>
        <AppButton variant="text" onPress={onDismiss} disabled={busy}>
          Cancel
        </AppButton>
        <AppButton variant="contained" onPress={() => onSave(trimmed)} disabled={!canSave} loading={busy}>
          Save
        </AppButton>
      </View>
    </AppDialog>
  );
}

interface DeleteDialogProps {
  visible: boolean;
  documentName: string;
  pageCount: number;
  busy: boolean;
  onDismiss: () => void;
  onConfirm: () => void;
}

export function DeleteDialog({
  visible,
  documentName,
  pageCount,
  busy,
  onDismiss,
  onConfirm,
}: DeleteDialogProps) {
  return (
    <AppDialog
      visible={visible}
      title="Delete this document?"
      description={`“${documentName}” and its ${pageCount} page${pageCount === 1 ? '' : 's'} will be permanently deleted from this device. This can't be undone.`}
      onDismiss={busy ? undefined : onDismiss}>
      <View style={styles.actions}>
        <AppButton variant="text" onPress={onDismiss} disabled={busy}>
          Cancel
        </AppButton>
        <AppButton variant="danger" icon="delete" onPress={onConfirm} disabled={busy} loading={busy}>
          Delete
        </AppButton>
      </View>
    </AppDialog>
  );
}

const styles = {
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: spacing.sm,
  },
};
