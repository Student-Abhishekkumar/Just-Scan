import { StyleSheet, View } from 'react-native';

import { AppSegmented, AppText } from '@/components/ui';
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
  return (
    <View style={styles.card} className="border-border bg-surface">
      <AppText variant="titleMedium">PDF quality</AppText>
      <AppSegmented
        value={quality}
        onChange={onQualityChange}
        disabled={disabled}
        options={[
          { value: 'small', label: 'Small', accessibilityLabel: 'Small PDF quality' },
          { value: 'medium', label: 'Medium', accessibilityLabel: 'Medium PDF quality' },
          { value: 'original', label: 'Original', accessibilityLabel: 'Original PDF quality' },
        ]}
      />
      <AppText variant="bodySmall" muted>
        {QUALITY_HELP[quality]}
      </AppText>

      <View style={styles.spacer} />
      <AppText variant="titleMedium">Page size</AppText>
      <AppSegmented
        value={pageSize}
        onChange={onPageSizeChange}
        disabled={disabled}
        options={[
          { value: 'a4', label: 'A4', accessibilityLabel: 'A4 page size' },
          { value: 'letter', label: 'Letter', accessibilityLabel: 'Letter page size' },
          { value: 'fit', label: 'Fit', accessibilityLabel: 'Fit to image page size' },
        ]}
      />
      <AppText variant="bodySmall" muted>
        {SIZE_HELP[pageSize]}
      </AppText>
    </View>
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
