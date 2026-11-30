import { getProperty, plural } from '@solnce/api-client';
import type { Property } from '@solnce/types';
import { useRouter } from 'expo-router';
import { FlatList, View, useWindowDimensions } from 'react-native';

import { HeartToneIcon } from '@/components/icons';
import { PropertyCard } from '@/components/PropertyCard';
import { Text } from '@/components/Text';
import { Button, Card, TabTitle } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export default function FavoritesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { favorites } = useApp();
  const list = favorites.map((id) => getProperty(id)).filter((p): p is Property => !!p);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      <TabTitle title="Избранное" subtitle={list.length ? `${list.length} ${plural(list.length, ['вариант', 'варианта', 'вариантов'])} в списке «Хочу к морю»` : 'Сохраняйте понравившиеся места'} />
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PropertyCard property={item} width={width - 32} />}
        ItemSeparatorComponent={() => <View style={{ height: 18 }} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 32 }}>
            <HeartToneIcon size={56} />
            <Text variant="h3" align="center">
              Здесь пока пусто
            </Text>
            <Text variant="caption" align="center">
              Нажмите на сердечко на карточке объекта, чтобы сохранить его в избранное.
            </Text>
            <Button title="Перейти к поиску" onPress={() => router.navigate('/')} style={{ marginTop: 6 }} />
          </Card>
        }
      />
    </View>
  );
}
