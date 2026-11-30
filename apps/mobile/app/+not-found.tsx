import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream, padding: 24, justifyContent: 'center', gap: 16 }}>
      <PhotoArt tone="sand" variant={2} style={{ height: 180, borderRadius: 20 }} caption="Здесь только песок и волны" />
      <Text variant="h1" align="center">
        Такой страницы нет
      </Text>
      <Text variant="body" align="center" color={colors.textMuted}>
        Похоже, ссылка устарела. Вернитесь к поиску — там много мест у моря.
      </Text>
      <Button title="К поиску" onPress={() => router.replace('/')} />
    </View>
  );
}
