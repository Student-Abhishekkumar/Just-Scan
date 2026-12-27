import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { AppIconButton, AppText } from '@/components/ui';
import type { SessionPage } from '@/state/scanSession';
import { radius, spacing } from '@/theme/paperTheme';

const ERROR_RED = '#B3261E';

interface Props {
  page: SessionPage;
  index: number;
  count: number;
  busy: boolean;
  onMove: (id: string, dir: -1 | 1) => void;
  onRotate: (id: string) => void;
  onRetake: (id: string) => void;
  onDelete: (id: string) => void;
}

export function PageCard({ page, index, count, busy, onMove, onRotate, onRetake, onDelete }: Props) {
  const pageNum = index + 1;

  const actions = [
    {
      icon: 'chevron-up',
      label: 'Move up',
      a11y: `Move page ${pageNum} of ${count} up`,
      disabled: busy || index === 0,
      onPress: () => onMove(page.id, -1),
    },
    {
      icon: 'chevron-down',
      label: 'Move down',
      a11y: `Move page ${pageNum} of ${count} down`,
      disabled: busy || index === count - 1,
      onPress: () => onMove(page.id, 1),
    },
    {
      icon: 'rotate-right',
      label: 'Rotate',
      a11y: `Rotate page ${pageNum} of ${count}${page.rotation ? `, currently rotated ${page.rotation} degrees` : ''}`,
      disabled: busy,
      onPress: () => onRotate(page.id),
    },
    {
      icon: 'camera-retake-outline',
      label: 'Retake',
      a11y: `Retake page ${pageNum} of ${count}`,
      disabled: busy,
      onPress: () => onRetake(page.id),
    },
    {
      icon: 'trash-can-outline',
      label: 'Delete',
      a11y: `Delete page ${pageNum} of ${count}`,
      disabled: busy || count === 1,
      onPress: () => onDelete(page.id),
      color: ERROR_RED,
    },
  ];

  return (
    <View style={styles.card} className="border-border bg-surface">
      <View style={styles.row}>
        <View style={styles.thumbCell} className="bg-surface-secondary">
          <Image
            source={{ uri: page.thumbUri || page.uri }}
            style={[
              styles.thumb,
              page.rotation === 90 || page.rotation === 270 ? styles.thumbRotated : null,
              { transform: [{ rotate: `${page.rotation}deg` }] },
            ]}
            contentFit="contain"
            cachePolicy="memory-disk"
            accessibilityLabel={`Page ${pageNum} of ${count} thumbnail`}
          />
        </View>
        <View style={styles.labelCol}>
          <AppText variant="titleSmall">{`Page ${pageNum} of ${count}`}</AppText>
          {page.rotation !== 0 ? (
            <AppText variant="bodySmall" muted>
              {`Rotated ${page.rotation}°`}
            </AppText>
          ) : null}
          {count === 1 ? (
            <AppText variant="bodySmall" muted>
              Keep at least one page
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.actions} className="border-border">
        {actions.map((a) => (
          <View key={a.label} style={styles.actionCol}>
            <AppIconButton
              icon={a.icon}
              size={22}
              onPress={a.onPress}
              disabled={a.disabled}
              color={a.color}
              accessibilityLabel={a.a11y}
            />
            <AppText variant="labelSmall" style={a.color ? { color: a.color } : undefined}>
              {a.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  thumbCell: {
    width: 96,
    height: 96,
    borderRadius: radius.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: 72,
    height: 96,
  },
  thumbRotated: {
    width: 96,
    height: 72,
  },
  labelCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionCol: {
    flex: 1,
    minWidth: 56,
    minHeight: 52,
    alignItems: 'center',
  },
});
