import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { AppCard, AppCardBody, AppIconButton, AppMenu, AppText } from '@/components/ui';
import type { DocumentSummary } from '@/services/documents';
import { radius, spacing } from '@/theme/paperTheme';

function formatDate(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}

interface Props {
  doc: DocumentSummary;
  onOpen: (doc: DocumentSummary) => void;
  onShare: (doc: DocumentSummary) => void;
  onRename: (doc: DocumentSummary) => void;
  onDelete: (doc: DocumentSummary) => void;
}

export const DocumentCard = memo(function DocumentCard({
  doc,
  onOpen,
  onShare,
  onRename,
  onDelete,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const meta = `${formatDate(doc.createdAt)} • ${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'}`;

  return (
    <AppCard
      onPress={() => onOpen(doc)}
      accessibilityLabel={`Open ${doc.name}, ${doc.pageCount} pages, scanned ${formatDate(doc.createdAt)}`}
      accessibilityHint="Opens the document">
      <AppCardBody>
        {doc.thumbnailUri ? (
          <Image
            source={{ uri: doc.thumbnailUri }}
            style={styles.thumb}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessibilityLabel=""
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <MaterialCommunityIcons name="file-pdf-box" size={24} color="#46554F" />
          </View>
        )}
        <View style={styles.textCol}>
          <AppText variant="titleMedium" numberOfLines={1} ellipsizeMode="tail">
            {doc.name}
          </AppText>
          <AppText variant="bodySmall" muted>
            {meta}
          </AppText>
        </View>
        <AppMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          trigger={
            <AppIconButton
              icon="dots-vertical"
              accessibilityLabel={`More actions for ${doc.name}`}
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen(true)}
            />
          }
          items={[
            { icon: 'folder-open-outline', title: 'Open', onPress: () => onOpen(doc) },
            { icon: 'share-variant', title: 'Share', onPress: () => onShare(doc) },
            { icon: 'pencil-outline', title: 'Rename', onPress: () => onRename(doc) },
            { icon: 'trash-can-outline', title: 'Delete', danger: true, onPress: () => onDelete(doc) },
          ]}
        />
      </AppCardBody>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  thumb: {
    width: 56,
    height: 72,
    borderRadius: radius.sm,
    backgroundColor: '#E9E4D8',
  },
  thumbPlaceholder: {
    width: 56,
    height: 72,
    borderRadius: radius.sm,
    backgroundColor: '#E9E4D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: spacing.xxs,
  },
});
