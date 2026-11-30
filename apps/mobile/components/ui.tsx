import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Text } from '@/components/Text';
import { BackIcon, CheckIcon, MinusIcon, PlusIcon, StarIcon } from '@/components/icons';
import { card, colors, font, HIT, radius } from '@/constants/theme';

/* ---------- Кнопки ---------- */

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark';
  size?: 'md' | 'sm';
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  full?: boolean;
};

export function Button({ title, variant = 'primary', size = 'md', icon, style, full, disabled, ...rest }: ButtonProps) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' ? styles.buttonSm : null,
        { backgroundColor: v.bg, borderColor: v.border },
        full ? { alignSelf: 'stretch' } : null,
        pressed ? { opacity: 0.85, transform: [{ scale: 0.99 }] } : null,
        disabled ? { opacity: 0.45 } : null,
        style,
      ]}
    >
      {icon}
      <Text style={[styles.buttonText, size === 'sm' ? { fontSize: 14 } : null, { color: v.fg }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

const buttonVariants = {
  primary: { bg: colors.sunsetCoral, fg: '#FFFFFF', border: colors.sunsetCoral },
  secondary: { bg: colors.surface, fg: colors.deepInk, border: colors.borderSand },
  ghost: { bg: 'transparent', fg: colors.tealText, border: 'transparent' },
  dark: { bg: colors.deepInk, fg: '#FFFFFF', border: colors.deepInk },
};

export function IconButton({
  label,
  children,
  onPress,
  style,
  variant = 'plain',
  size = HIT,
}: {
  label: string;
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  variant?: 'plain' | 'filled' | 'soft';
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={size < HIT ? (HIT - size) / 2 : 0}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        variant === 'filled' ? styles.iconFilled : null,
        variant === 'soft' ? { backgroundColor: colors.bgCream } : null,
        pressed ? { opacity: 0.6 } : null,
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/* ---------- Заголовок экрана ---------- */

export function ScreenHeader({ title, subtitle, right, back = true, onBack }: { title: string; subtitle?: string; right?: ReactNode; back?: boolean; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
      <View style={styles.headerSide}>
        {back ? (
          <IconButton label="Назад" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}>
            <BackIcon size={24} />
          </IconButton>
        ) : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="title" numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/** Заголовок вкладки: крупный, слева */
export function TabTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabTitle, { paddingTop: insets.top + 12 }]}>
      <View style={{ flex: 1 }}>
        <Text variant="h1" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/* ---------- Карточки и мелкие элементы ---------- */

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[card, padded ? { padding: 16 } : null, style]}>{children}</View>;
}

export function SectionTitle({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionTitle, style]}>
      <Text variant="h2" style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" style={{ minHeight: HIT, justifyContent: 'center' }}>
          <Text variant="label" color={colors.tealText}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  style,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.chipSelected : null,
        pressed ? { opacity: 0.75 } : null,
        style,
      ]}
    >
      {icon}
      <Text style={[styles.chipText, selected ? { color: colors.deepInk, fontFamily: font.semibold } : null]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, tone = 'teal' }: { label: string; tone?: 'teal' | 'sand' | 'coral' | 'ink' }) {
  const t = {
    teal: { bg: colors.tealSoft, fg: colors.tealText },
    sand: { bg: colors.sandSoft, fg: '#7A5A16' },
    coral: { bg: colors.coralSoft, fg: colors.coralText },
    ink: { bg: colors.deepInk, fg: '#FFFFFF' },
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]}>
      <Text style={[styles.tagText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Avatar({ initials, size = 44, tone = 'sand' }: { initials: string; size?: number; tone?: 'sand' | 'teal' | 'coral' }) {
  const bg = { sand: colors.warmSand, teal: colors.tealSoft, coral: colors.coralSoft }[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font.display, fontSize: size * 0.42, lineHeight: size * 0.55, color: colors.deepInk }}>{initials}</Text>
    </View>
  );
}

export function Rating({ value, count, size = 14 }: { value: number; count?: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`Рейтинг ${value.toFixed(2)}${count != null ? `, отзывов: ${count}` : ''}`}>
      <StarIcon size={size} />
      <Text variant="label" style={{ fontSize: size }}>
        {value.toFixed(2).replace('.', ',')}
      </Text>
      {count != null ? <Text variant="caption">({count})</Text> : null}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSand }, style]} />;
}

export function Counter({ label, hint, value, min = 0, max = 10, onChange }: { label: string; hint?: string; value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <View style={styles.counterRow}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium">{label}</Text>
        {hint ? <Text variant="caption">{hint}</Text> : null}
      </View>
      <IconButton label={`Уменьшить: ${label}`} onPress={() => value > min && onChange(value - 1)} style={[styles.counterBtn, value <= min && { opacity: 0.35 }]}>
        <MinusIcon size={18} />
      </IconButton>
      <Text variant="title" style={{ width: 32, textAlign: 'center' }} accessibilityLabel={`${label}: ${value}`}>
        {value}
      </Text>
      <IconButton label={`Увеличить: ${label}`} onPress={() => value < max && onChange(value + 1)} style={[styles.counterBtn, value >= max && { opacity: 0.35 }]}>
        <PlusIcon size={18} />
      </IconButton>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange, style }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.segmented, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active ? styles.segmentActive : null]}
          >
            {o.icon}
            <Text style={[styles.segmentText, active ? { color: colors.deepInk, fontFamily: font.semibold } : null]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({ checked, onChange, children, accessibilityLabel }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; accessibilityLabel?: string }) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: HIT }}
    >
      <View style={[styles.checkbox, checked ? styles.checkboxOn : null]}>{checked ? <CheckIcon size={16} color="#FFFFFF" strokeWidth={2.6} /> : null}</View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

export function ProgressBar({ value, color = colors.oceanTeal, height = 8 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.tealSoft, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

/** Липкий нижний футер с учётом safe area */
export function StickyFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: radius.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSm: { minHeight: HIT, paddingHorizontal: 14 },
  buttonText: { fontFamily: font.semibold, fontSize: 16, lineHeight: 21 },
  iconFilled: { backgroundColor: 'rgba(255,255,255,0.94)', shadowColor: colors.deepInk, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8, backgroundColor: colors.bgCream },
  headerSide: { width: 92, flexDirection: 'row' },
  tabTitle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, minHeight: HIT },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSand,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipSelected: { backgroundColor: colors.tealSoft, borderColor: colors.oceanTeal },
  chipText: { fontFamily: font.medium, fontSize: 14, color: colors.textMuted },
  tag: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
  counterRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 4 },
  counterBtn: { borderWidth: 1, borderColor: colors.borderSand, backgroundColor: colors.surface },
  segmented: { flexDirection: 'row', backgroundColor: '#EFE9DF', borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, paddingHorizontal: 10 },
  segmentActive: { backgroundColor: colors.surface, shadowColor: colors.deepInk, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmentText: { fontFamily: font.medium, fontSize: 14, color: colors.textMuted },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.textMuted, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  checkboxOn: { backgroundColor: colors.tealText, borderColor: colors.tealText },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSand,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
});
