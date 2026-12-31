import { useEffect, useRef, type ReactNode } from 'react';
import {
  ActivityIndicator as RNActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  useColorScheme,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button as RButton } from '@/components/ui/button';
import { Input as RInput } from '@/components/ui/input';
import { Progress as RProgress } from '@/components/ui/progress';
import { Switch as RSwitch } from '@/components/ui/switch';
import { Separator as RSeparator } from '@/components/ui/separator';
import { Text as RText } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { darkColors, lightColors, type ThemeColors } from '@/theme/paperTheme';

/**
 * Paper-shaped adapter over React Native Reusables (shadcn-style)
 * components + NativeWind tokens. Screens keep their familiar
 * props (mode/icon/variant/visible…) while rendering the new
 * design system. Icon names remain MaterialCommunityIcons strings,
 * exactly as the screens already pass them.
 */

export interface Theme {
  colors: ThemeColors;
  dark: boolean;
}

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return { colors: dark ? darkColors : lightColors, dark };
}

function usePalette(): ThemeColors {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}

/* ---------------- Text ---------------- */

export type TextVariant =
  | 'displaySmall'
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

const TEXT_CLASSES: Record<TextVariant, string> = {
  displaySmall: 'text-4xl font-bold tracking-tight',
  headlineSmall: 'text-2xl font-semibold tracking-tight',
  titleLarge: 'text-xl font-semibold tracking-tight',
  titleMedium: 'text-lg font-medium',
  titleSmall: 'text-base font-medium',
  bodyLarge: 'text-base leading-6',
  bodyMedium: 'text-[15px] leading-6',
  bodySmall: 'text-[13px] leading-5',
  labelLarge: 'text-sm font-medium',
  labelMedium: 'text-xs font-medium',
  labelSmall: 'text-[11px] font-medium',
};

interface TextProps {
  variant?: TextVariant;
  style?: StyleProp<TextStyle>;
  className?: string;
  numberOfLines?: number;
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityLiveRegion?: 'polite' | 'assertive' | 'none';
  selectable?: boolean;
  children?: ReactNode;
}

export function Text({ variant = 'bodyMedium', style, className, children, ...rest }: TextProps) {
  return (
    <RText className={cn(TEXT_CLASSES[variant], className)} style={style} {...rest}>
      {children}
    </RText>
  );
}

/* ---------------- Button ---------------- */

type ButtonMode = 'contained' | 'outlined' | 'text';

interface ButtonProps {
  mode?: ButtonMode;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  buttonColor?: string;
  textColor?: string;
  compact?: boolean;
  accessibilityLabel?: string;
  children?: ReactNode;
}

export function Button({
  mode = 'text',
  icon,
  loading,
  disabled,
  onPress,
  style,
  contentStyle,
  buttonColor,
  textColor,
  compact,
  accessibilityLabel,
  children,
}: ButtonProps) {
  const colors = usePalette();
  const variant = mode === 'contained' ? 'default' : mode === 'outlined' ? 'outline' : 'ghost';
  const labelColor =
    textColor ?? (mode === 'contained' ? (buttonColor ? '#FFFFFF' : colors.onPrimary) : colors.primary);
  const extraStyle: Record<string, unknown> =
    buttonColor && mode === 'contained' ? { backgroundColor: buttonColor } : {};
  // Paper's contentStyle only ever sets height here; honour that.
  const flatContent = StyleSheet.flatten(contentStyle);
  if (flatContent?.height) extraStyle.height = flatContent.height;
  return (
    <RButton
      variant={variant}
      size={compact ? 'sm' : 'lg'}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      className="min-h-12 rounded-full px-5"
      style={[extraStyle as ViewStyle, style] as StyleProp<ViewStyle>}>
      {loading ? (
        <RNActivityIndicator size="small" color={labelColor} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon as never} size={18} color={labelColor} />
      ) : null}
      {typeof children === 'string' ? (
        <RNText style={{ color: labelColor, fontSize: 15, fontWeight: '600' }}>{children}</RNText>
      ) : (
        children
      )}
    </RButton>
  );
}

/* ---------------- IconButton ---------------- */

interface IconButtonProps {
  icon: string;
  size?: number;
  iconColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityState?: { disabled?: boolean; selected?: boolean; expanded?: boolean };
  accessibilityRole?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  mode?: string;
}

export function IconButton({ icon, size = 24, iconColor, onPress, accessibilityLabel, accessibilityState, style, disabled }: IconButtonProps) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={accessibilityState}
      className={cn('items-center justify-center rounded-full active:bg-accent', disabled && 'opacity-40')}
      style={[{ width: Math.max(48, size + 24), height: Math.max(48, size + 24) }, style]}>
      <MaterialCommunityIcons name={icon as never} size={size} color={iconColor ?? colors.onSurface} />
    </Pressable>
  );
}

/* ---------------- ActivityIndicator / Divider / Surface ---------------- */

export function ActivityIndicator({
  size = 'small',
  color,
  style,
}: {
  size?: 'small' | 'large' | number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  return (
    <View style={style}>
      <RNActivityIndicator size={size} color={color ?? colors.primary} />
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <RSeparator className="bg-border" style={style as never} />;
}

export function Surface({
  style,
  children,
  elevation,
}: {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  elevation?: number;
}) {
  return (
    <View className="bg-card" style={[elevation ? { elevation } : null, style]}>
      {children}
    </View>
  );
}

/* ---------------- Card ---------------- */

interface CardProps {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  mode?: string;
  accessibilityRole?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

function CardRoot({ style, children, onPress, accessibilityLabel, accessibilityHint }: CardProps) {
  const cls = 'rounded-2xl border border-border bg-card shadow-sm shadow-black/5';
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        className={cn(cls, 'overflow-hidden active:bg-accent/60')}
        style={style}>
        {children}
      </Pressable>
    );
  }
  return (
    <View className={cls} style={style}>
      {children}
    </View>
  );
}

function CardContent({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <View className="px-4 py-4" style={style}>
      {children}
    </View>
  );
}

export const Card = Object.assign(CardRoot, { Content: CardContent });

/* ---------------- Checkbox ---------------- */

interface CheckboxProps {
  status: 'checked' | 'unchecked' | 'indeterminate';
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
}

function CheckboxRoot({ status, onPress, disabled, color }: CheckboxProps) {
  const colors = usePalette();
  const checked = status !== 'unchecked';
  const box = (
    <View
      className={cn(
        'h-6 w-6 items-center justify-center rounded-md border-2',
        checked ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent',
        disabled && 'opacity-40',
      )}>
      {checked ? <MaterialCommunityIcons name="check" size={16} color={color ?? colors.onPrimary} /> : null}
    </View>
  );
  if (!onPress) return box;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked }} className="h-11 w-11 items-center justify-center">
      {box}
    </Pressable>
  );
}

function CheckboxItem({
  label,
  status,
  onPress,
  disabled,
}: {
  label: string;
  status: 'checked' | 'unchecked' | 'indeterminate';
  onPress?: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: status === 'checked' }}
      className={cn('min-h-12 flex-row items-center gap-1 py-1', disabled && 'opacity-40')}>
      <CheckboxRoot status={status} />
      <Text variant="bodyMedium" className="flex-1">
        {label}
      </Text>
    </Pressable>
  );
}

export const Checkbox = Object.assign(CheckboxRoot, { Item: CheckboxItem });

/* ---------------- Switch ---------------- */

export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <RSwitch
      checked={value}
      onCheckedChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      className="h-7 w-12"
    />
  );
}

/* ---------------- TextInput ---------------- */

interface TextInputProps {
  label?: string;
  mode?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: React.ComponentProps<typeof RNTextInput>['keyboardType'];
  autoFocus?: boolean;
  editable?: boolean;
  onSubmitEditing?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<TextStyle>;
  placeholder?: string;
  error?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  maxLength?: number;
  disabled?: boolean;
  selectTextOnFocus?: boolean;
  blurOnSubmit?: boolean;
  returnKeyType?: React.ComponentProps<typeof RNTextInput>['returnKeyType'];
}

export function TextInput({
  label,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  autoFocus,
  editable,
  onSubmitEditing,
  accessibilityLabel,
  style,
  placeholder,
  error,
  multiline,
  numberOfLines,
  maxLength,
  disabled,
  selectTextOnFocus,
  blurOnSubmit,
  returnKeyType,
}: TextInputProps) {
  return (
    <View style={style}>
      {label ? (
        <Text variant="labelLarge" className="mb-1.5 text-muted-foreground">
          {label}
        </Text>
      ) : null}
      <RInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoFocus={autoFocus}
        editable={disabled ? false : editable}
        selectTextOnFocus={selectTextOnFocus}
        blurOnSubmit={blurOnSubmit}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel}
        placeholder={placeholder}
        multiline={multiline}
        numberOfLines={numberOfLines}
        maxLength={maxLength}
        returnKeyType={returnKeyType}
        aria-invalid={error || undefined}
        className={cn(
          'h-12 rounded-xl px-3.5 text-base',
          multiline && 'min-h-24 py-3',
          error && 'border-destructive',
        )}
      />
    </View>
  );
}

/* ---------------- Searchbar ---------------- */

interface SearchbarProps {
  placeholder?: string;
  icon?: string;
  clearIcon?: string | ReactNode;
  onClearIconPress?: () => void;
  value: string;
  onChangeText: (text: string) => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function Searchbar({ placeholder, icon = 'magnify', clearIcon, onClearIconPress, value, onChangeText, accessibilityLabel, accessibilityHint, style }: SearchbarProps) {
  const colors = usePalette();
  return (
    <View
      className="h-14 flex-row items-center gap-3 rounded-full border border-border bg-card px-4 shadow-sm shadow-black/5"
      style={style}>
      <MaterialCommunityIcons name={icon as never} size={22} color={colors.onSurfaceVariant} />
      <RNTextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        className="flex-1 text-base text-foreground"
        returnKeyType="search"
      />
      {clearIcon && value.length > 0 ? (
        <Pressable onPress={onClearIconPress} accessibilityRole="button" accessibilityLabel="Clear search" className="h-11 w-11 items-center justify-center">
          <MaterialCommunityIcons name="close-circle" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------- Chip ---------------- */

interface ChipProps {
  icon?: string;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children?: ReactNode;
}

export function Chip({ icon, selected, onPress, style, accessibilityLabel, children }: ChipProps) {
  const colors = usePalette();
  const fg = selected ? colors.onPrimary : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected }}
      className={cn(
        'h-10 flex-row items-center justify-center gap-1.5 rounded-full border px-4',
        selected ? 'border-primary bg-primary' : 'border-border bg-card active:bg-accent',
      )}
      style={style}>
      {icon ? <MaterialCommunityIcons name={icon as never} size={17} color={selected ? colors.onPrimary : colors.primary} /> : null}
      <RNText style={{ color: fg, fontSize: 14, fontWeight: '600' }}>{children}</RNText>
    </Pressable>
  );
}

/* ---------------- FAB ---------------- */

interface FABProps {
  icon: string;
  label?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  color?: string;
  accessibilityLabel?: string;
  visible?: boolean;
}

export function FAB({ icon, label, onPress, style, color, accessibilityLabel, visible = true }: FABProps) {
  const colors = usePalette();
  if (!visible) return null;
  const fg = color ?? colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className="h-14 flex-row items-center gap-2 rounded-full bg-primary px-5 shadow-lg shadow-black/25 active:bg-primary/90"
      style={style}>
      <MaterialCommunityIcons name={icon as never} size={24} color={fg} />
      {label ? <RNText style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{label}</RNText> : null}
    </Pressable>
  );
}

/* ---------------- Banner ---------------- */

interface BannerProps {
  visible?: boolean;
  icon?: string;
  actions?: { label: string; onPress: () => void }[];
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Banner({ visible = true, icon, actions, style, children }: BannerProps) {
  const colors = usePalette();
  if (!visible) return null;
  return (
    <View className="rounded-2xl border border-border bg-card p-4 shadow-sm shadow-black/5" style={style}>
      <View className="flex-row items-start gap-3">
        {icon ? (
          <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary">
            <MaterialCommunityIcons name={icon as never} size={20} color={colors.primary} />
          </View>
        ) : null}
        <Text variant="bodyMedium" className="flex-1 pt-1">
          {children}
        </Text>
      </View>
      {actions && actions.length > 0 ? (
        <View className="mt-1 flex-row flex-wrap justify-end gap-1">
          {actions.map((a) => (
            <Button key={a.label} mode="text" compact onPress={a.onPress}>
              {a.label}
            </Button>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- Appbar ---------------- */

function AppbarHeader({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row items-center border-b border-border bg-card px-1"
      style={[{ height: 56 + insets.top, paddingTop: insets.top }, style]}>
      {children}
    </View>
  );
}

function AppbarBackAction({
  onPress,
  accessibilityLabel,
  disabled,
}: {
  onPress?: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return <IconButton icon="arrow-left" onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel ?? 'Back'} />;
}

function AppbarAction({
  icon,
  onPress,
  accessibilityLabel,
  disabled,
  loading,
  color,
}: {
  icon: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  color?: string;
}) {
  const colors = usePalette();
  if (loading) {
    return (
      <View className="h-12 w-12 items-center justify-center">
        <RNActivityIndicator size="small" color={color ?? colors.primary} />
      </View>
    );
  }
  return <IconButton icon={icon} onPress={onPress} disabled={disabled} iconColor={color} accessibilityLabel={accessibilityLabel} />;
}

function AppbarContent({ title, subtitle, color }: { title: string; subtitle?: string; color?: string }) {
  return (
    <View className="flex-1 justify-center px-1">
      <Text variant="titleLarge" numberOfLines={1} style={color ? { color } : undefined}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodySmall" className="text-muted-foreground" numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export const Appbar = Object.assign(
  function Appbar() {
    return null;
  },
  { Header: AppbarHeader, BackAction: AppbarBackAction, Content: AppbarContent, Action: AppbarAction },
);

/* ---------------- List ---------------- */

interface ListItemProps {
  title: string;
  description?: string | ReactNode;
  left?: (props: { color: string; style: object }) => ReactNode;
  right?: (props: { color: string; style: object }) => ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

function ListItem({ title, description, left, right, onPress, disabled, style }: ListItemProps) {
  const colors = usePalette();
  const row = (
    <>
      {left ? <View className="mr-1">{left({ color: colors.onSurfaceVariant, style: {} })}</View> : null}
      <View className="flex-1 py-1">
        <Text variant="bodyLarge" numberOfLines={2}>
          {title}
        </Text>
        {typeof description === 'string' && description ? (
          <Text variant="bodySmall" className="text-muted-foreground">
            {description}
          </Text>
        ) : description ? (
          (description as ReactNode)
        ) : null}
      </View>
      {right ? <View className="ml-2 justify-center">{right({ color: colors.onSurfaceVariant, style: {} })}</View> : null}
    </>
  );
  const cls = cn('min-h-[3.25rem] flex-row items-center px-4 py-2', disabled && 'opacity-50');
  if (onPress) {
    return (
      <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" className={cn(cls, 'active:bg-accent')} style={style}>
        {row}
      </Pressable>
    );
  }
  return (
    <View className={cls} style={style}>
      {row}
    </View>
  );
}

function ListIcon({ icon, color, size = 24 }: { icon: string; color?: string; size?: number }) {
  const colors = usePalette();
  return (
    <View className="h-10 w-10 items-center justify-center">
      <MaterialCommunityIcons name={icon as never} size={size} color={color ?? colors.onSurfaceVariant} />
    </View>
  );
}

function ListSection({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

export const List = Object.assign(
  function List() {
    return null;
  },
  { Item: ListItem, Icon: ListIcon, Section: ListSection },
);

/* ---------------- SegmentedButtons ---------------- */

interface SegmentedButtonsProps {
  value: string;
  onValueChange: (value: string) => void;
  buttons: { value: string; label: string; icon?: string; disabled?: boolean; accessibilityLabel?: string }[];
  density?: string;
}

export function SegmentedButtons({ value, onValueChange, buttons }: SegmentedButtonsProps) {
  const colors = usePalette();
  return (
    <View className="flex-row rounded-full border border-border bg-muted p-1">
      {buttons.map((b) => {
        const selected = b.value === value;
        return (
          <Pressable
            key={b.value}
            disabled={b.disabled}
            onPress={() => onValueChange(b.value)}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !!b.disabled }}
            className={cn(
              'min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-3',
              selected ? 'bg-card shadow-sm shadow-black/10' : 'active:bg-accent/70',
              b.disabled && 'opacity-40',
            )}>
            {b.icon ? (
              <MaterialCommunityIcons name={b.icon as never} size={17} color={selected ? colors.primary : colors.onSurfaceVariant} />
            ) : null}
            <RNText
              style={{ color: selected ? colors.primary : colors.onSurfaceVariant, fontSize: 14, fontWeight: '600' }}
              numberOfLines={1}>
              {b.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- Dialog ---------------- */

interface DialogProps {
  visible?: boolean;
  onDismiss?: () => void;
  dismissable?: boolean;
  children?: ReactNode;
}

function DialogRoot({ visible, onDismiss, children }: DialogProps) {
  return (
    <Modal visible={!!visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View className="flex-1 items-center justify-center bg-black/50 p-5">
        <Pressable className="absolute inset-0" onPress={onDismiss} accessibilityLabel="Dismiss" />
        <View className="w-full max-w-md rounded-3xl border border-border bg-card p-5 shadow-xl shadow-black/30">
          {children}
        </View>
      </View>
    </Modal>
  );
}

function DialogTitle({ children, style }: { children?: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text variant="titleLarge" style={style} className="mb-2">
      {children}
    </Text>
  );
}

function DialogContent({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}

function DialogActions({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View className="mt-4 flex-row flex-wrap items-center justify-end gap-1" style={style}>
      {children}
    </View>
  );
}

function DialogIcon({ icon, color, size = 28 }: { icon: string; color?: string; size?: number }) {
  const colors = usePalette();
  return (
    <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-secondary">
      <MaterialCommunityIcons name={icon as never} size={size} color={color ?? colors.primary} />
    </View>
  );
}

export const Dialog = Object.assign(DialogRoot, {
  Title: DialogTitle,
  Content: DialogContent,
  Actions: DialogActions,
  Icon: DialogIcon,
});

/* ---------------- Portal (passthrough: dialogs use Modal) ---------------- */

export function Portal({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
(Portal as typeof Portal & { Host: typeof Portal }).Host = function PortalHost({ children }: { children?: ReactNode }) {
  return <>{children}</>;
};

/* ---------------- Snackbar ---------------- */

interface SnackbarProps {
  visible: boolean;
  onDismiss: () => void;
  duration?: number;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Snackbar({ visible, onDismiss, duration = 4000, action, style, children }: SnackbarProps) {
  const colors = usePalette();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(onDismiss, duration);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [visible, duration, onDismiss]);

  if (!visible) return null;
  return (
    <View
      className="absolute inset-x-4 bottom-6 z-50 flex-row items-center gap-3 rounded-2xl bg-inverse_surface px-4 py-3 shadow-xl shadow-black/30"
      style={[{ backgroundColor: colors.inverseSurface }, style]}
      accessibilityLiveRegion="polite">
      <Text variant="bodyMedium" className="flex-1" style={{ color: colors.inverseOnSurface }}>
        {children}
      </Text>
      {action ? (
        <Pressable
          onPress={() => {
            action.onPress();
            onDismiss();
          }}
          accessibilityRole="button"
          className="min-h-11 items-center justify-center rounded-full px-3">
          <RNText style={{ color: colors.inversePrimary, fontSize: 14, fontWeight: '700' }}>{action.label}</RNText>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------- Menu ---------------- */

interface MenuProps {
  visible: boolean;
  onDismiss: () => void;
  anchor: ReactNode;
  anchorPosition?: 'bottom' | 'top';
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

function MenuRoot({ visible, onDismiss, anchor, children }: MenuProps) {
  return (
    <View>
      {anchor}
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
        <View className="flex-1 items-center justify-center bg-black/40 p-5">
          <Pressable className="absolute inset-0" onPress={onDismiss} accessibilityLabel="Close menu" />
          <View className="w-full max-w-sm rounded-3xl border border-border bg-card p-2 shadow-xl shadow-black/30">
            {children}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function MenuItem({
  title,
  titleStyle,
  leadingIcon,
  onPress,
  disabled,
}: {
  title: string;
  titleStyle?: StyleProp<TextStyle>;
  leadingIcon?: string | ReactNode;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="menuitem"
      className={cn('min-h-12 flex-row items-center gap-3 rounded-2xl px-3 active:bg-accent', disabled && 'opacity-40')}>
      {typeof leadingIcon === 'string' ? (
        <MaterialCommunityIcons name={leadingIcon as never} size={20} color={colors.primary} />
      ) : leadingIcon ? (
        leadingIcon
      ) : (
        <View className="w-5" />
      )}
      <Text variant="bodyLarge" className="flex-1" style={titleStyle}>
        {title}
      </Text>
    </Pressable>
  );
}

export const Menu = Object.assign(MenuRoot, { Item: MenuItem });

/* ---------------- ProgressBar ---------------- */

export function ProgressBar({
  progress = 0,
  indeterminate,
  visible = true,
  style,
}: {
  progress?: number;
  indeterminate?: boolean;
  color?: string;
  visible?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  if (!visible) return null;
  return (
    <View style={style}>
      <RProgress
        value={indeterminate ? undefined : Math.round(Math.min(1, Math.max(0, progress)) * 100)}
        className="h-2.5"
      />
    </View>
  );
}

/* ---------------- Misc exports used by screens ---------------- */

export const MD3LightTheme = {};
export const MD3DarkTheme = {};

export { StyleSheet };

export type { TextStyle, ViewStyle };
