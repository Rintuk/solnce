import { conversations } from '@solnce/api-client';
import type { Conversation } from '@solnce/types';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ChatToneIcon } from '@/components/icons';
import { Text } from '@/components/Text';
import { Avatar, Card, TabTitle } from '@/components/ui';
import { resolveConversation } from '@/constants/chat';
import { colors, font } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export default function MessagesScreen() {
  const router = useRouter();
  const { sentMessages } = useApp();

  const extra = Object.keys(sentMessages)
    .filter((id) => !conversations.some((c) => c.id === id))
    .map((id) => resolveConversation(id))
    .filter((c): c is Conversation => !!c);
  const list = [...extra, ...conversations];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      <TabTitle title="Сообщения" subtitle="Чаты с хозяевами по вашим бронированиям" />
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 10 }}
        renderItem={({ item }) => {
          const msgs = [...item.messages, ...(sentMessages[item.id] ?? [])];
          const last = msgs[msgs.length - 1];
          const unread = sentMessages[item.id]?.length ? 0 : item.unread;
          const preview = last ? (last.attachment ? `Вложение: ${last.attachment.name}` : last.translation ?? last.text) : 'Новый диалог';
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Чат с ${item.withName}, ${item.bookingLabel}${unread ? `, непрочитанных: ${unread}` : ''}`}
              style={({ pressed }) => [styles.row, pressed ? { opacity: 0.85 } : null]}
            >
              <Avatar initials={item.withInitials} size={52} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text variant="title" style={{ flex: 1 }} numberOfLines={1}>
                    {item.withName}
                  </Text>
                  <Text variant="small">{last?.time ?? ''}</Text>
                </View>
                <Text variant="small" color={colors.tealText} numberOfLines={1}>
                  {item.bookingLabel}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text variant="caption" numberOfLines={1} style={[{ flex: 1 }, unread ? { color: colors.deepInk, fontFamily: font.semibold } : null]}>
                    {last?.from === 'me' ? 'Вы: ' : ''}
                    {preview}
                  </Text>
                  {unread ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{unread}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', gap: 8 }}>
            <ChatToneIcon size={44} />
            <Text variant="title">Сообщений пока нет</Text>
          </Card>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.sunsetCoral, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 12 },
});
