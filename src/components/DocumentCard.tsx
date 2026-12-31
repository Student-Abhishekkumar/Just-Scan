import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Card, Checkbox, Divider, IconButton, Menu, Text, useTheme } from '@/components/ui-app';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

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
  index?: number;
  onOpen: (doc: DocumentSummary) => void;
  onShare: (doc: DocumentSummary) => void;
  onRename: (doc: DocumentSummary) => void;
  onDelete: (doc: DocumentSummary) => void;
  onToggleFavorite: (doc: DocumentSummary) => void;
  onMoveFolder: (doc: DocumentSummary) => void;
  selectionMode?: boolean;
  selected?: boolean;
}

export const DocumentCard = memo(function DocumentCard({
  doc,
  index = 0,
  onOpen,
  onShare,
  onRename,
  onDelete,
  onToggleFavorite,
  onMoveFolder,
  selectionMode = false,
  selected = false,
}: Props) {
  const theme = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const meta = `${formatDate(doc.createdAt)} • ${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'}`;

  return (
    <Animated.View
      entering={
        index < 8
          ? FadeInDown.duration(240).delay(index * 40).reduceMotion(ReduceMotion.System)
          : undefined
      }
      style={pressStyle}>
    <Card
      mode="outlined"
      style={[styles.card, { borderColor: theme.colors.outlineVariant }]}
      onPress={() => onOpen(doc)}
      onPressIn={() => {
        scale.value = withTiming(0.98, { duration: 120 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 120 });
      }}
      accessibilityRole="button"
      accessibilityLabel={`Open ${doc.name}, ${doc.pageCount} pages, scanned ${formatDate(doc.createdAt)}`}
      accessibilityHint="Opens the document">
      <Card.Content style={styles.content}>
        {selectionMode ? (
          <Checkbox status={selected ? 'checked' : 'unchecked'} />
        ) : null}
        {doc.thumbnailUri ? (
          <Image
            source={{ uri: doc.thumbnailUri }}
            style={[styles.thumb, { backgroundColor: theme.colors.surfaceVariant }]}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessibilityLabel=""
          />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder, { backgroundColor: theme.colors.surfaceVariant }]}>
            <MaterialCommunityIcons name="file-pdf-box" size={24} color={theme.colors.onSurfaceVariant} />
          </View>
        )}
        <View style={styles.textCol}>
          <Text variant="titleMedium" numberOfLines={1} ellipsizeMode="tail">
            {doc.name}
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {meta}
          </Text>
        </View>
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <IconButton
              icon="dots-vertical"
              size={24}
              accessibilityLabel={`More actions for ${doc.name}`}
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen(true)}
              style={styles.menuButton}
            />
          }
          anchorPosition="bottom"
          contentStyle={{ minWidth: 200 }}
        >
          <Menu.Item
            leadingIcon="folder-open-outline"
            title="Open"
            onPress={() => {
              setMenuOpen(false);
              onOpen(doc);
            }}
          />
          <Menu.Item
            leadingIcon="share-variant"
            title="Share"
            onPress={() => {
              setMenuOpen(false);
              onShare(doc);
            }}
          />
          <Menu.Item
            leadingIcon={doc.isFavorite ? 'star' : 'star-outline'}
            title={doc.isFavorite ? 'Remove favorite' : 'Favorite'}
            onPress={() => {
              setMenuOpen(false);
              onToggleFavorite(doc);
            }}
          />
          <Menu.Item
            leadingIcon="folder-outline"
            title="Move to folder…"
            onPress={() => {
              setMenuOpen(false);
              onMoveFolder(doc);
            }}
          />
          <Menu.Item
            leadingIcon="pencil-outline"
            title="Rename"
            onPress={() => {
              setMenuOpen(false);
              onRename(doc);
            }}
          />
          <Divider />
          <Menu.Item
            leadingIcon="trash-can-outline"
            title="Delete"
            titleStyle={{ color: theme.colors.error }}
            onPress={() => {
              setMenuOpen(false);
              onDelete(doc);
            }}
          />
        </Menu>
      </Card.Content>
    </Card>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  thumb: {
    width: 56,
    height: 72,
    borderRadius: radius.sm,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  menuButton: {
    marginRight: -spacing.sm,
  },
});
