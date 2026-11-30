import { Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/constants/theme';

const background = require('../assets/images/login-bg.jpg');

/** Фон онбординга: фото заката над горным озером со светлой подложкой под заголовком */
export function SunsetScene() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={background}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        accessible
        accessibilityLabel="Закат над горным озером"
      />
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id="loginScrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.bgCream} stopOpacity={0.92} />
            <Stop offset="0.3" stopColor={colors.bgCream} stopOpacity={0.75} />
            <Stop offset="0.55" stopColor={colors.bgCream} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.deepInk} stopOpacity={0.25} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={1} height={1} fill="url(#loginScrim)" />
      </Svg>
    </View>
  );
}
