import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { IconButton, Surface, Text, useTheme } from '@/components/ui-app';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import type { SessionPage } from '@/state/scanSession';
import { radius, spacing } from '@/theme/paperTheme';

interface Props {
  page: SessionPage;
  index: number;
  count: number;
  busy: boolean;
  onMove: (id: string, dir: -1 | 1) => void;
  onRotate: (id: string) => void;
  onCrop: (id: string) => void;
  onFilter: (id: string) => void;
  onRetake: (id: string) => void;
  onDelete: (id: string) => void;
}

export function PageCard({ page, index, count, busy, onMove, onRotate, onCrop, onFilter, onRetake, onDelete }: Props) {
  const theme = useTheme();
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
      icon: 'crop',
      label: page.cropPercent > 0 ? `Crop ${page.cropPercent}%` : 'Crop',
      a11y: `Crop page ${pageNum} of ${count}${page.cropPercent ? `, currently ${page.cropPercent} percent from each edge` : ''}`,
      disabled: busy,
      onPress: () => onCrop(page.id),
    },
    {
      icon: 'contrast',
      label: page.filter === 'gray' ? 'Gray' : page.filter === 'bw' ? 'B&W' : 'Filter',
      a11y: `Filter page ${pageNum} of ${count}${page.filter !== 'none' ? `, currently ${page.filter === 'gray' ? 'grayscale' : 'black and white'}` : ''}`,
      disabled: busy,
      onPress: () => onFilter(page.id),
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
      color: theme.colors.error,
    },
  ];

  return (
    <Animated.View
      entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
      style={styles.animatedWrap}>
    <Surface
      elevation={1}
      style={[
        styles.card,
        { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface },
      ]}>
      <View style={styles.row}>
        <View style={[styles.thumbCell, { backgroundColor: theme.colors.surfaceVariant }]}>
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
          <Text variant="titleSmall">{`Page ${pageNum} of ${count}`}</Text>
          {page.rotation !== 0 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {`Rotated ${page.rotation}°`}
            </Text>
          ) : null}
          {page.cropPercent > 0 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {`Cropped ${page.cropPercent}%`}
            </Text>
          ) : null}
          {count === 1 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Keep at least one page
            </Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.actions, { borderTopColor: theme.colors.outlineVariant }]}>
        {actions.map((a) => (
          <View key={a.label} style={styles.actionCol}>
            <IconButton
              icon={a.icon}
              size={22}
              onPress={a.onPress}
              disabled={a.disabled}
              iconColor={a.color}
              accessibilityLabel={a.a11y}
              accessibilityRole="button"
              style={styles.actionBtn}
            />
            <Text variant="labelSmall" style={a.color ? { color: a.color } : undefined}>
              {a.label}
            </Text>
          </View>
        ))}
      </View>
    </Surface>
    </Animated.View>
  );
}

export function PageCardIcon({ name, size = 24 }: { name: string; size?: number }) {
  const theme = useTheme();
  return <MaterialCommunityIcons name={name as never} size={size} color={theme.colors.onSurfaceVariant} />;
}

const styles = StyleSheet.create({
  animatedWrap: {
    marginBottom: spacing.md,
  },
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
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
  actionBtn: {
    margin: 0,
  },
});
