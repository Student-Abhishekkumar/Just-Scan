import { useState } from 'react';
import { Button, Dialog, Portal, Text, TextInput, useTheme } from '@/components/ui-app';
import { INVALID_NAME_CHARS } from '@/services/suggestedName';

interface RenameDialogProps {
  visible: boolean;
  initialName: string;
  busy: boolean;
  onDismiss: () => void;
  onSave: (name: string) => void;
}

export function RenameDialog({ visible, initialName, busy, onDismiss, onSave }: RenameDialogProps) {
  const theme = useTheme();
  // Callers render this with a key tied to the target document, so
  // the field remounts (and resets to initialName) for each dialog.
  const [value, setValue] = useState(initialName);

  const trimmed = value.trim();
  const invalidChars = INVALID_NAME_CHARS.test(trimmed);
  const errorText = trimmed.length === 0 ? "Name can't be empty." : invalidChars ? "Those characters can't be used in a name." : null;
  const canSave = !busy && trimmed.length > 0 && !invalidChars && trimmed !== initialName;

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={busy ? undefined : onDismiss} dismissable={!busy}>
        <Dialog.Title>Rename document</Dialog.Title>
        <Dialog.Content>
          <TextInput
            mode="outlined"
            label="Document name"
            value={value}
            onChangeText={setValue}
            autoFocus
            selectTextOnFocus
            maxLength={80}
            error={errorText !== null}
            editable={!busy}
            onSubmitEditing={() => canSave && onSave(trimmed)}
            accessibilityLabel="Document name"
          />
          {errorText ? (
            <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: 8 }}>
              {errorText}
            </Text>
          ) : null}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={busy}>
            Cancel
          </Button>
          <Button mode="contained" onPress={() => onSave(trimmed)} disabled={!canSave} loading={busy}>
            Save
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

interface FolderNameDialogProps {
  visible: boolean;
  busy: boolean;
  onDismiss: () => void;
  onSave: (name: string) => void;
}

export function FolderNameDialog({ visible, busy, onDismiss, onSave }: FolderNameDialogProps) {
  const [value, setValue] = useState('');
  const trimmed = value.trim();
  const canSave = !busy && trimmed.length > 0 && !INVALID_NAME_CHARS.test(trimmed);
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={busy ? undefined : onDismiss} dismissable={!busy}>
        <Dialog.Title>New folder</Dialog.Title>
        <Dialog.Content>
          <TextInput
            mode="outlined"
            label="Folder name"
            value={value}
            onChangeText={setValue}
            autoFocus
            maxLength={40}
            editable={!busy}
            onSubmitEditing={() => canSave && onSave(trimmed)}
            accessibilityLabel="Folder name"
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={busy}>
            Cancel
          </Button>
          <Button
            mode="contained"
            onPress={() => {
              onSave(trimmed);
              setValue('');
            }}
            disabled={!canSave}
            loading={busy}>
            Create
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

interface FolderPickerDialogProps {
  visible: boolean;
  folders: { id: string; name: string }[];
  currentFolderId: string | null;
  onDismiss: () => void;
  onSelect: (folderId: string | null) => void;
}

export function FolderPickerDialog({
  visible,
  folders,
  currentFolderId,
  onDismiss,
  onSelect,
}: FolderPickerDialogProps) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Move to folder</Dialog.Title>
        <Dialog.Content>
          <Button
            mode={currentFolderId === null ? 'contained' : 'outlined'}
            icon={currentFolderId === null ? 'check' : undefined}
            onPress={() => onSelect(null)}
            style={{ marginBottom: 8 }}>
            No folder
          </Button>
          {folders.map((f) => (
            <Button
              key={f.id}
              mode={currentFolderId === f.id ? 'contained' : 'outlined'}
              icon={currentFolderId === f.id ? 'check' : 'folder-outline'}
              onPress={() => onSelect(f.id)}
              style={{ marginBottom: 8 }}>
              {f.name}
            </Button>
          ))}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancel</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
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
  const theme = useTheme();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={busy ? undefined : onDismiss} dismissable={!busy}>
        <Dialog.Title>Delete this document?</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">
            {`“${documentName}” and its ${pageCount} page${pageCount === 1 ? '' : 's'} will move to Trash. You can restore it from Settings, or delete it forever there.`}
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={busy}>
            Cancel
          </Button>
          <Button
            mode="contained"
            buttonColor={theme.colors.error}
            icon="delete"
            onPress={onConfirm}
            loading={busy}
            disabled={busy}>
            Delete
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
