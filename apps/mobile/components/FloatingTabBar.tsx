import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ChatToneIcon, HeartToneIcon, ProfileToneIcon, SearchToneIcon, SuitcaseToneIcon } from '@/components/icons';
import { Text } from '@/components/Text';
import { colors, font } from '@/constants/theme';

const ICONS: Record<string, (size: number) => ReactNode> = {
  index: (s) => <SearchToneIcon size={s} />,
  favorites: (s) => <HeartToneIcon size={s} />,
  trips: (s) => <SuitcaseToneIcon size={s} />,
  messages: (s) => <ChatToneIcon size={s} />,
  profile: (s) => <ProfileToneIcon size={s} />,
};

/** «Парящий остров»: белая капсула с тенью, внутри круглые медальоны с цветными иконками */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.island}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const badge = options.tabBarBadge;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              navigateToTab(route.key);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={badge ? `${label}, непрочитанных: ${badge}` : label}
              style={styles.item}
            >
              <View style={[styles.medal, focused ? styles.medalActive : null]}>
                {ICONS[route.name]?.(24)}
                {badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{String(badge)}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.label, focused ? styles.labelActive : null]} numberOfLines={1}>
                {label}
              </Text>
              <View style={[styles.dot, focused ? null : { opacity: 0 }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.bgCream, paddingHorizontal: 12, paddingTop: 6 },
  island: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderRadius: 32,
    paddingTop: 10,
    paddingBottom: 6,
    paddingHorizontal: 4,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 44 },
  medal: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.1,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  medalActive: {
    borderColor: 'rgba(0,168,150,0.22)',
    shadowColor: colors.oceanTeal,
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  label: { fontFamily: font.medium, fontSize: 11, color: colors.deepInk },
  labelActive: { fontFamily: font.bold },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.sunsetCoral },
  badge: {
    position: 'absolute',
    top: -3,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.sunsetCoral,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: font.bold, fontSize: 10, color: '#FFFFFF' },
});
