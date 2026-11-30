import { conversations } from '@solnce/api-client';
import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar } from '@/components/FloatingTabBar';
import { colors } from '@/constants/theme';

export default function TabLayout() {
  const unread = conversations.reduce((s, c) => s + c.unread, 0);
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgCream },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Поиск' }} />
      <Tabs.Screen name="favorites" options={{ title: 'Избранное' }} />
      <Tabs.Screen name="trips" options={{ title: 'Поездки' }} />
      <Tabs.Screen name="messages" options={{ title: 'Чат', tabBarBadge: unread || undefined }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}
