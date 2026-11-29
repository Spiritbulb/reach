// Reach UI kit. Small on purpose: every screen is built from these, so spacing, touch targets,
// feedback and states are consistent and fixed in one place.
import { Ionicons } from '@expo/vector-icons';
import { forwardRef, ReactNode, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text as RNText,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { useColors, useTheme } from './theme';
import { font, FontVariant, HIT, Palette, radius, space } from './tokens';

export { font, HIT, kes, radius, space } from './tokens';
export { DarkScope, useColors, useTheme } from './theme';
export { haptic } from './haptics';
export { Refresh } from './Refresh';

// ---------------------------------------------------------------- Text
export function Text({
  variant = 'body',
  tone = 'label',
  style,
  ...rest
}: TextProps & { variant?: FontVariant; tone?: 'label' | 'secondary' | 'tertiary' | 'tint' | 'danger' | 'success' | 'warning' }) {
  const c = useColors();
  return <RNText {...rest} style={[font[variant], { color: c[tone] }, style]} />;
}

// ---------------------------------------------------------------- Button
type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'destructive' | 'plain' | 'light';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Custom leading element (e.g. a logo); replaces `icon`. */
  leading?: ReactNode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, leading, compact, style }: ButtonProps) {
  const color = useColors();
  const styles = useStyles();
  const inactive = disabled || loading;
  const fill =
    variant === 'primary' ? color.tintFill : variant === 'secondary' ? color.surfaceRaised : variant === 'light' ? color.label : variant === 'destructive' ? color.dangerSoft : 'transparent';
  const text = variant === 'light' ? color.bg : variant === 'primary' ? color.onTint : variant === 'destructive' ? color.danger : variant === 'plain' ? color.tint : color.label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: fill, opacity: inactive ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={text} />
      ) : (
        <>
          {leading ? <View style={{ marginRight: 8 }}>{leading}</View> : icon && <Ionicons name={icon} size={18} color={text} style={{ marginRight: 6 }} />}
          <RNText style={[font.headline, { color: text }]}>{title}</RNText>
        </>
      )}
    </Pressable>
  );
}

// ---------------------------------------------------------------- Inset grouped list
export function Section({ title, footer, children, style }: { title?: string; footer?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <View style={[{ marginBottom: space.xl }, style]}>
      {title ? (
        <Text variant="footnote" tone="secondary" style={styles.sectionTitle}>
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View style={styles.group}>{children}</View>
      {footer ? (
        <Text variant="footnote" tone="secondary" style={styles.sectionFooter}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function Row({
  title,
  subtitle,
  value,
  left,
  right,
  onPress,
  chevron,
  destructive,
  last,
  selected,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  last?: boolean;
  selected?: boolean;
}) {
  const color = useColors();
  const styles = useStyles();
  const body = (
    <View style={styles.row}>
      {left ? <View style={{ marginRight: space.md }}>{left}</View> : null}
      <View style={{ flex: 1 }}>
        <Text variant="body" tone={destructive ? 'danger' : 'label'} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="secondary" numberOfLines={2} style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone="secondary" style={{ marginLeft: space.md }}>
          {value}
        </Text>
      ) : null}
      {right}
      {selected ? <Ionicons name="checkmark" size={20} color={color.tint} style={{ marginLeft: space.sm }} /> : null}
      {chevron ? <Ionicons name="chevron-forward" size={18} color={color.tertiary} style={{ marginLeft: space.sm }} /> : null}
    </View>
  );
  return (
    <View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onPress();
          }}
          style={({ pressed }) => pressed && { backgroundColor: color.surfaceRaised }}
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
      {!last && <View style={styles.rowSeparator} />}
    </View>
  );
}

// ---------------------------------------------------------------- Field
export const Field = forwardRef<
  TextInput,
  TextInputProps & { label: string; error?: string | null; hint?: string }
>(function Field({ label, error, hint, style, ...rest }, ref) {
  const color = useColors();
  const styles = useStyles();
  const { scheme } = useTheme();
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text variant="footnote" tone="secondary" style={{ marginBottom: space.xs, marginLeft: space.xs }}>
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={color.tertiary}
        selectionColor={color.tint}
        keyboardAppearance={scheme}
        {...rest}
        style={[styles.input, error ? { borderColor: color.danger } : null, style]}
      />
      {error ? (
        <Text variant="footnote" tone="danger" style={{ marginTop: space.xs, marginLeft: space.xs }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="footnote" tone="secondary" style={{ marginTop: space.xs, marginLeft: space.xs }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- Pill / Banner
export type Tone = 'neutral' | 'tint' | 'success' | 'warning' | 'danger';
const toneColors = (color: Palette): Record<Tone, { bg: string; fg: string }> => ({
  neutral: { bg: color.surfaceRaised, fg: color.secondary },
  tint: { bg: color.tintSoft, fg: color.tintOnSoft },
  success: { bg: color.successSoft, fg: color.success },
  warning: { bg: color.warningSoft, fg: color.warning },
  danger: { bg: color.dangerSoft, fg: color.danger },
});

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const color = useColors();
  const styles = useStyles();
  const t = toneColors(color)[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <RNText style={[font.caption, { color: t.fg, fontWeight: '600' }]}>{label}</RNText>
    </View>
  );
}

export function Banner({
  tone = 'neutral',
  icon,
  title,
  body,
  action,
}: {
  tone?: Tone;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const color = useColors();
  const styles = useStyles();
  const t = toneColors(color)[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]} accessibilityRole="summary">
      {icon ? <Ionicons name={icon} size={22} color={t.fg} style={{ marginRight: space.md, marginTop: 1 }} /> : null}
      <View style={{ flex: 1 }}>
        <Text variant="headline" style={{ color: tone === 'neutral' ? color.label : t.fg }}>
          {title}
        </Text>
        {body ? (
          <Text variant="subhead" tone="secondary" style={{ marginTop: 2 }}>
            {body}
          </Text>
        ) : null}
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={10} style={{ marginTop: space.sm }}>
            <Text variant="subhead" tone="tint" style={{ fontWeight: '600' }}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- Segmented control
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const color = useColors();
  const styles = useStyles();
  // Light mode uses the iOS look (grey track, white chip with a hairline edge): the dark-mode pairing
  // (white track, light grey chip) is only ~1.27:1 in light and the choice is hard to see.
  const isLight = useTheme().scheme === 'light';
  return (
    <View style={[styles.segmented, isLight && styles.segmentedLight]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              onChange(o.value);
            }}
            style={[styles.segment, active && (isLight ? styles.segmentActiveLight : styles.segmentActive)]}
          >
            <RNText style={[font.footnote, { fontWeight: '600', color: active ? color.label : color.secondary }]}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- States
export function EmptyState({
  icon = 'file-tray-outline',
  title,
  body,
  action,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const color = useColors();
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={44} color={color.tertiary} />
      <Text variant="title2" style={{ marginTop: space.md, textAlign: 'center' }}>
        {title}
      </Text>
      {body ? (
        <Text variant="callout" tone="secondary" style={{ marginTop: space.xs, textAlign: 'center' }}>
          {body}
        </Text>
      ) : null}
      {action ? <Button title={action.label} onPress={action.onPress} variant="secondary" compact style={{ marginTop: space.lg }} /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <EmptyState icon="cloud-offline-outline" title="Something went wrong" body={message} action={onRetry ? { label: 'Try again', onPress: onRetry } : undefined} />;
}

/** A pulsing placeholder block, so lists show their shape while loading instead of a lone spinner. */
export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const color = useColors();
  const o = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ height, width, borderRadius: radius.sm, backgroundColor: color.surfaceRaised, opacity: o }, style]} />;
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const styles = useStyles();
  return (
    <View style={{ paddingHorizontal: space.lg }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.group, { marginBottom: space.sm, padding: space.lg }]}>
          <Skeleton height={16} width="55%" />
          <Skeleton height={12} width="35%" style={{ marginTop: space.sm }} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = (color: Palette) =>
  StyleSheet.create({
    button: {
      minHeight: 50,
      borderRadius: radius.md,
      paddingHorizontal: space.xl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonCompact: { minHeight: HIT, paddingHorizontal: space.lg },
    sectionTitle: { marginLeft: space.lg + space.xs, marginBottom: space.sm, letterSpacing: 0.4 },
    sectionFooter: { marginHorizontal: space.lg + space.xs, marginTop: space.sm },
    group: { backgroundColor: color.surface, borderRadius: radius.lg, overflow: 'hidden' },
    row: { minHeight: HIT + 6, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center' },
    rowSeparator: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginLeft: space.lg },
    input: {
      minHeight: 50,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: color.surface,
      color: color.label,
      paddingHorizontal: space.lg,
      fontSize: 17,
    },
    pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
    banner: { flexDirection: 'row', borderRadius: radius.lg, padding: space.lg, marginBottom: space.xl },
    segmented: { flexDirection: 'row', backgroundColor: color.surface, borderRadius: radius.md, padding: 3 },
    segment: { flex: 1, minHeight: 34, borderRadius: radius.sm + 1, alignItems: 'center', justifyContent: 'center' },
    segmentActive: { backgroundColor: color.surfaceRaised },
    segmentedLight: { backgroundColor: color.surfaceRaised },
    segmentActiveLight: {
      backgroundColor: color.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: color.separator,
      boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
    },
    center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxl, paddingVertical: 64 },
  });

function useStyles() {
  const c = useColors();
  return useMemo(() => makeStyles(c), [c]);
}
