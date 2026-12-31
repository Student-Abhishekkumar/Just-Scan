import { StyleSheet, View } from 'react-native';
import { SegmentedButtons, Surface, Text, useTheme } from '@/components/ui-app';

import type { PageSize, PdfQuality } from '@/services/images';
import { radius, spacing } from '@/theme/paperTheme';

const QUALITY_HELP: Record<PdfQuality, string> = {
  small: 'Smallest file — good for email and messaging. Text may soften when zoomed.',
  medium: 'Recommended — a balance of file size and readability.',
  original: 'Original resolution — largest file, best for printing.',
};

const SIZE_HELP: Record<PageSize, string> = {
  a4: 'A4 — 210 × 297 mm.',
  letter: 'Letter — 8.5 × 11 in.',
  fit: "Fit to image — page matches the first page's proportions. Mixed sizes are letterboxed.",
};

interface Props {
  quality: PdfQuality;
  pageSize: PageSize;
  disabled: boolean;
  onQualityChange: (q: PdfQuality) => void;
  onPageSizeChange: (s: PageSize) => void;
}

export function PdfOptions({ quality, pageSize, disabled, onQualityChange, onPageSizeChange }: Props) {
  const theme = useTheme();
  return (
    <Surface
      elevation={0}
      style={[
        styles.card,
        { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface },
      ]}>
      <Text variant="titleMedium">PDF quality</Text>
      <SegmentedButtons
        value={quality}
        onValueChange={(v) => onQualityChange(v as PdfQuality)}
        buttons={[
          { value: 'small', label: 'Small', disabled, accessibilityLabel: 'Small PDF quality' },
          { value: 'medium', label: 'Medium', disabled, accessibilityLabel: 'Medium PDF quality' },
          { value: 'original', label: 'Original', disabled, accessibilityLabel: 'Original PDF quality' },
        ]}
      />
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {QUALITY_HELP[quality]}
      </Text>

      <View style={styles.spacer} />
      <Text variant="titleMedium">Page size</Text>
      <SegmentedButtons
        value={pageSize}
        onValueChange={(v) => onPageSizeChange(v as PageSize)}
        buttons={[
          { value: 'a4', label: 'A4', disabled, accessibilityLabel: 'A4 page size' },
          { value: 'letter', label: 'Letter', disabled, accessibilityLabel: 'Letter page size' },
          { value: 'fit', label: 'Fit', disabled, accessibilityLabel: 'Fit to image page size' },
        ]}
      />
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {SIZE_HELP[pageSize]}
      </Text>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  spacer: {
    height: spacing.sm,
  },
});
