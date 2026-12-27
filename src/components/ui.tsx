import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Appearance, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Button } from 'heroui-native/button';
import { Card } from 'heroui-native/card';
import { Description } from 'heroui-native/description';
import { Dialog } from 'heroui-native/dialog';
import { Input } from 'heroui-native/input';
import { Label } from 'heroui-native/label';
import { Menu } from 'heroui-native/menu';
import { SearchField } from 'heroui-native/search-field';
import { Separator } from 'heroui-native/separator';
import { Spinner } from 'heroui-native/spinner';
import { TextField } from 'heroui-native/text-field';
import { Typography } from 'heroui-native/text';
import { useToast } from 'heroui-native/toast';

import { radius, spacing } from '@/theme/paperTheme';

/**
 * HeroUI Native wrapper layer.
 * Screens use these App* components (Paper-shaped where handy);
 * HeroUI compound APIs stay in this file. Components HeroUI
 * doesn't ship (Appbar/FAB/Segmented/Snackbar/ProgressBar) are
 * small custom builds here on HeroUI tokens + RN primitives.
 */

function schemeColor(light: string, dark: string): string {
  return Appearance.getColorScheme() === 'dark' ? dark : light;
}

/* ---------------- Text ---------------- */

export type AppTextVariant =
  | 'headlineSmall'
  | 'titleLarge'
  | 'titleMedium'
  | 'titleSmall'
  | 'bodyLarge'
  | 'bodyMedium'
  | 'bodySmall'
  | 'labelLarge'
  | 'labelMedium'
  | 'labelSmall';

const TEXT_TYPE: Record<AppTextVariant, 'h2' | 'h4' | 'h6' | 'body' | 'body-sm' | 'body-xs'> = {
  headlineSmall: 'h2',
  titleLarge: 'h4',
  titleMedium: 'h6',
  titleSmall: 'body',
  bodyLarge: 'body',
  bodyMedium: 'body',
  bodySmall: 'body-sm',
  labelLarge: 'body-sm',
  labelMedium: 'body-xs',
  labelSmall: 'body-xs',
};

interface AppTextProps {
  variant?: AppTextVariant;
  style?: StyleProp<TextStyle>;
  muted?: boolean;
  numberOfLines?: number;
  ellipsizeMode?: 'tail' | 'head' | 'middle' | 'clip';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityLiveRegion?: 'polite' | 'assertive' | 'none';
  children?: ReactNode;
}

export function AppText({
  variant = 'bodyMedium',
  style,
  muted,
  numberOfLines,
  ellipsizeMode,
  accessibilityLabel,
  accessibilityHint,
  accessibilityLiveRegion,
  children,
}: AppTextProps) {
  const weight =
    variant === 'titleSmall' || variant.startsWith('label') ? 'medium' : undefined;
  return (
    <Typography
      type={TEXT_TYPE[variant]}
      weight={weight}
      color={muted ? 'muted' : undefined}
      style={style}
      numberOfLines={numberOfLines}
      ellipsizeMode={ellipsizeMode}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityLiveRegion={accessibilityLiveRegion}>
      {children}
    </Typography>
  );
}

/* ---------------- Button ---------------- */

export type AppButtonVariant = 'contained' | 'outlined' | 'text' | 'danger';

interface AppButtonProps {
  variant?: AppButtonVariant;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  className?: string;
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

const BUTTON_VARIANT: Record<AppButtonVariant, 'primary' | 'outline' | 'ghost' | 'danger'> = {
  contained: 'primary',
  outlined: 'outline',
  text: 'ghost',
  danger: 'danger',
};

export function AppButton({
  variant = 'contained',
  icon,
  loading,
  disabled,
  onPress,
  accessibilityLabel,
  style,
  className,
  children,
}: AppButtonProps) {
  const iconColor =
    variant === 'contained' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'outlined' || variant === 'text'
        ? schemeColor('#0C5B45', '#8ED4B8')
        : undefined;
  return (
    <Button
      variant={BUTTON_VARIANT[variant]}
      size="md"
      isDisabled={disabled || loading}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={style}
      className={className}>
      {loading ? <Spinner size="sm" /> : null}
      {icon ? (
        <MaterialCommunityIcons name={icon as never} size={20} color={iconColor} />
      ) : null}
      {typeof children === 'string' ? (
        <Button.Label>{children}</Button.Label>
      ) : (
        children
      )}
    </Button>
  );
}

/* ---------------- Icon button ---------------- */

interface AppIconButtonProps {
  icon: string;
  size?: number;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { expanded?: boolean; disabled?: boolean };
  onPress?: () => void;
}

export function AppIconButton({
  icon,
  size = 24,
  color,
  disabled,
  loading,
  accessibilityLabel,
  accessibilityState,
  onPress,
}: AppIconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, expanded: accessibilityState?.expanded }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconBtn,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabledIcon : null,
      ]}>
      {loading ? (
        <Spinner size="sm" />
      ) : (
        <MaterialCommunityIcons
          name={icon as never}
          size={size}
          color={color ?? schemeColor('#1C2B26', '#E4EAE6')}
        />
      )}
    </Pressable>
  );
}

/* ---------------- Card ---------------- */

interface AppCardProps {
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function AppCard({ onPress, accessibilityLabel, accessibilityHint, style, children }: AppCardProps) {
  const inner = <Card className="border border-border bg-surface">{children}</Card>;
  if (!onPress) {
    return <View style={style}>{inner}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [pressed ? styles.pressed : null, style]}>
      {inner}
    </Pressable>
  );
}

export function AppCardBody({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Card.Body style={style} className="flex-row items-center gap-3 p-3">
      {children}
    </Card.Body>
  );
}

/* ---------------- Dialog ---------------- */

interface AppDialogProps {
  visible: boolean;
  title: string;
  description?: string;
  onDismiss?: () => void;
  children?: ReactNode;
}

export function AppDialog({ visible, title, description, onDismiss, children }: AppDialogProps) {
  return (
    <Dialog
      isOpen={visible}
      onOpenChange={(open) => {
        if (!open) onDismiss?.();
      }}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-4">
          <Dialog.Title>{title}</Dialog.Title>
          {description ? <Dialog.Description>{description}</Dialog.Description> : null}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}

export function DialogActions({ children }: { children?: ReactNode }) {
  return <View style={styles.dialogActions}>{children}</View>;
}

/* ---------------- Menu ---------------- */

export interface AppMenuItem {
  icon?: string;
  title: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

interface AppMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  items: AppMenuItem[];
}

export function AppMenu({ open, onOpenChange, trigger, items }: AppMenuProps) {
  return (
    <Menu isOpen={open} onOpenChange={onOpenChange}>
      <Menu.Trigger>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content presentation="popover" className="min-w-[200px]">
          {items.map((item) => (
            <Menu.Item
              key={item.title}
              isDisabled={item.disabled}
              onPress={() => {
                onOpenChange(false);
                item.onPress();
              }}
              accessibilityLabel={item.title}>
              {item.icon ? (
                <MaterialCommunityIcons
                  name={item.icon as never}
                  size={20}
                  color={item.danger ? '#B3261E' : schemeColor('#1C2B26', '#E4EAE6')}
                />
              ) : null}
              <Menu.ItemTitle style={item.danger ? { color: '#B3261E' } : undefined}>
                {item.title}
              </Menu.ItemTitle>
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu>
  );
}

/* ---------------- Search ---------------- */

interface AppSearchFieldProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
}

export function AppSearchField({ value, onChangeText, placeholder, accessibilityLabel }: AppSearchFieldProps) {
  return (
    <SearchField value={value} onChange={onChangeText} accessibilityLabel={accessibilityLabel}>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={placeholder ?? 'Search documents'} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

/* ---------------- Text field ---------------- */

interface AppTextFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  errorText?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  selectTextOnFocus?: boolean;
  maxLength?: number;
  returnKeyType?: 'done' | 'next' | 'search';
  onSubmitEditing?: () => void;
  accessibilityLabel?: string;
}

export function AppTextField({
  label,
  value,
  onChangeText,
  placeholder,
  errorText,
  disabled,
  autoFocus,
  selectTextOnFocus,
  maxLength,
  returnKeyType,
  onSubmitEditing,
  accessibilityLabel,
}: AppTextFieldProps) {
  return (
    <TextField isInvalid={!!errorText} isDisabled={disabled} className="gap-1">
      <Label>{label}</Label>
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        editable={!disabled}
        autoFocus={autoFocus}
        selectTextOnFocus={selectTextOnFocus}
        maxLength={maxLength}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel}
      />
      {errorText ? <Description className="text-danger">{errorText}</Description> : null}
    </TextField>
  );
}

/* ---------------- Misc ---------------- */

export function AppDivider() {
  return <Separator />;
}

export function AppSpinner({ size = 'large' }: { size?: 'small' | 'large' }) {
  return <Spinner size={size === 'large' ? 'lg' : 'sm'} />;
}

export function AppProgressBar() {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.timing(anim, { toValue: 0, duration: 900, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const left = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '65%'] });
  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressBar, { left }]} />
    </View>
  );
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  backDisabled,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backDisabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={styles.header} className="bg-surface">
      {onBack ? (
        <AppIconButton icon="arrow-left" accessibilityLabel="Back" onPress={onBack} disabled={backDisabled} />
      ) : null}
      <View style={styles.headerTitle}>
        <AppText variant="titleMedium" numberOfLines={1} ellipsizeMode="tail">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="bodySmall" muted numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

interface AppSegmentedProps<T extends string> {
  options: { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}

export function AppSegmented<T extends string>({ options, value, onChange, disabled }: AppSegmentedProps<T>) {
  return (
    <View style={styles.segmented} className="border-border bg-surface">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            disabled={disabled}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={opt.accessibilityLabel ?? opt.label}
            style={({ pressed }) => [
              styles.segment,
              selected ? styles.segmentSelected : null,
              pressed && !disabled ? styles.pressed : null,
            ]}>
          <Text style={[styles.segmentText, selected ? styles.segmentTextSelected : styles.segmentTextDefault]}>
            {opt.label}
          </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface AppFabProps {
  label: string;
  icon?: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

export function AppFab({ label, icon = 'camera', onPress, accessibilityLabel }: AppFabProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.fab, pressed ? styles.pressed : null]}
      className="bg-accent">
      <MaterialCommunityIcons name={icon as never} size={22} color={schemeColor('#FFFFFF', '#063327')} />
      <Text style={styles.fabLabel}>{label}</Text>
    </Pressable>
  );
}

/* Toast helper (HeroUI useToast -> { toast: { show } }) */
export function useAppToast() {
  const { toast } = useToast();
  return (
    message: string,
    opts?: { actionLabel?: string; onActionPress?: () => void; duration?: number },
  ) => {
    toast.show({
      label: message,
      duration: opts?.duration ?? 4000,
      actionLabel: opts?.actionLabel,
      onActionPress: opts?.onActionPress ? () => opts.onActionPress?.() : undefined,
    });
  };
}

const styles = StyleSheet.create({
  iconBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
  disabledIcon: {
    opacity: 0.38,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#E9E4D8',
    overflow: 'hidden',
  },
  progressBar: {
    height: 4,
    width: '35%',
    backgroundColor: '#0C5B45',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    elevation: 2,
  },
  headerTitle: {
    flex: 1,
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  segmented: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.round,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  segmentSelected: {
    backgroundColor: '#CDE8DD',
  },
  segmentText: {
    fontSize: 14,
  },
  segmentTextDefault: {
    color: schemeColor('#1C2B26', '#E4EAE6'),
  },
  segmentTextSelected: {
    color: '#07392B',
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    elevation: 4,
  },
  fabLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
  },
});
