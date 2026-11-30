import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/Text';

const H = 60;
const EDGE = 6;

/**
 * «Тактильная» кнопка: коралловая капсула с терракотовой нижней гранью и бликом.
 * При нажатии лицевая часть опускается на грань.
 */
export function TactileButton({
  title,
  onPress,
  disabled,
  accessibilityLabel,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [pressed, setPressed] = useState(false);
  const shift = pressed ? EDGE - 1 : 0;

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        onPress();
      }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? title}
      style={[styles.wrap, disabled ? { opacity: 0.5 } : null, style]}
    >
      {/* Нижняя терракотовая грань */}
      <View style={styles.edge} />
      {/* Лицевая часть */}
      <View style={[styles.face, { transform: [{ translateY: shift }] }]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 60" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="tactileFace" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FF8A6C" />
              <Stop offset="1" stopColor="#F4603F" />
            </LinearGradient>
            <LinearGradient id="tactileGloss" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={60} rx={30} ry={30} fill="url(#tactileFace)" />
          <Rect x={7} y={4} width={86} height={24} rx={12} ry={12} fill="url(#tactileGloss)" />
        </Svg>
        <Text style={styles.label} numberOfLines={1}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: H + EDGE,
    borderRadius: H / 2,
    shadowColor: '#C4532F',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: H, borderRadius: H / 2, backgroundColor: '#C4532F' },
  face: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: H,
    borderRadius: H / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  label: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
    textShadowColor: 'rgba(150,40,15,0.3)',
    textShadowRadius: 1,
    textShadowOffset: { width: 0, height: 1 },
  },
});
