import { formatPrice, getProperty, quickTemplates } from '@solnce/api-client';
import type { Message } from '@solnce/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRightIcon, FileIcon, PaperclipIcon, PinIcon, SendIcon, TranslateIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { Avatar, Button, IconButton, ScreenHeader } from '@/components/ui';
import { nowTime, resolveConversation } from '@/constants/chat';
import { colors, font, HIT } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export default function ChatScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sentMessages, addMessage } = useApp();
  const conversation = resolveConversation(id);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const listRef = useRef<FlatList<Message>>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  if (!conversation) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title="Чат" />
        <View style={{ padding: 24, gap: 12 }}>
          <Text variant="h2">Диалог не найден</Text>
          <Button title="К сообщениям" onPress={() => router.replace('/messages')} />
        </View>
      </View>
    );
  }

  const convId = conversation.id;
  const messages = [...conversation.messages, ...(sentMessages[convId] ?? [])];
  const property = getProperty(conversation.propertyId);
  // Пришли из объявления — возвращаемся к нему, не открывая его второй раз
  const openProperty = () => {
    if (!property) return;
    if (from === property.id && router.canGoBack()) router.back();
    else router.push({ pathname: '/property/[id]', params: { id: property.id } });
  };

  const send = (body: string, attachment?: Message['attachment']) => {
    const trimmed = body.trim();
    if (!trimmed && !attachment) return;
    addMessage(convId, { id: `m${Date.now()}`, from: 'me', text: trimmed, time: nowTime(), attachment });
    setText('');
    setTyping(true);
    timers.current.push(
      setTimeout(() => {
        setTyping(false);
        addMessage(convId, {
          id: `r${Date.now()}`,
          from: 'them',
          text: 'Thank you for your message! I will reply very soon.',
          translation: 'Спасибо за сообщение! Отвечу совсем скоро.',
          time: nowTime(),
        });
      }, 1800),
    );
  };

  const attach = () =>
    Alert.alert('Отправить вложение', 'Выберите, что отправить хозяину', [
      { text: 'Фото', onPress: () => send('', { kind: 'photo', name: 'Фото с телефона.jpg' }) },
      { text: 'Геолокация', onPress: () => send('', { kind: 'location', name: 'Моё местоположение' }) },
      { text: 'PDF-документ', onPress: () => send('', { kind: 'pdf', name: 'Документ.pdf' }) },
      { text: 'Отмена', style: 'cancel' },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bgCream }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScreenHeader
        title={`Чат с хозяином — ${conversation.withName}`}
        subtitle={conversation.bookingLabel}
        right={<Avatar initials={conversation.withInitials} size={36} />}
      />
      {property ? (
        <Pressable onPress={openProperty} accessibilityRole="button" accessibilityLabel={`Объявление: ${property.title}. Открыть`} style={styles.listing}>
          <PhotoArt uri={property.images?.[0]} tone={property.photos[0]} caption={false} style={styles.listingPhoto} />
          <View style={{ flex: 1 }}>
            <Text variant="label" numberOfLines={1}>
              {property.title}
            </Text>
            <Text variant="small" numberOfLines={1}>
              {property.city} · {formatPrice(property.pricePerNight)} / сутки
            </Text>
          </View>
          <Text variant="label" color={colors.tealText} style={{ fontSize: 13 }}>
            Объявление
          </Text>
          <ChevronRightIcon size={16} color={colors.tealText} />
        </Pressable>
      ) : null}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <View style={styles.day}>
            <Text variant="small">Сегодня · сообщения переводятся автоматически</Text>
          </View>
        }
        ListEmptyComponent={
          <Text variant="caption" align="center" style={{ marginTop: 24 }}>
            Задайте вопрос хозяину — он обычно отвечает в течение часа.
          </Text>
        }
        ListFooterComponent={
          typing ? (
            <View style={[styles.bubble, styles.them, { alignSelf: 'flex-start', marginTop: 10 }]}>
              <Text variant="caption">{conversation.withName} печатает…</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const mine = item.from === 'me';
          const original = showOriginal[item.id];
          const body = item.translation && !original ? item.translation : item.text;
          return (
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
              {item.attachment ? (
                <Attachment kind={item.attachment.kind} name={item.attachment.name} mine={mine} />
              ) : (
                <View style={[styles.bubble, mine ? styles.mine : styles.them]}>
                  <Text variant="body" style={{ fontSize: 15 }}>
                    {body}
                  </Text>
                  {item.translation ? (
                    <Pressable
                      onPress={() => setShowOriginal((s) => ({ ...s, [item.id]: !s[item.id] }))}
                      accessibilityRole="button"
                      style={styles.translate}
                      hitSlop={8}
                    >
                      <TranslateIcon size={14} color={colors.tealText} />
                      <Text variant="small" color={colors.tealText} style={{ fontFamily: font.semibold }}>
                        {original ? 'Показать перевод' : 'Показать оригинал'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
              <Text variant="small" style={{ marginTop: 3, marginHorizontal: 6 }}>
                {mine ? 'Вы' : conversation.withName} · {item.time}
              </Text>
            </View>
          );
        }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templates} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
        {quickTemplates.map((t) => (
          <Pressable key={t} onPress={() => send(t)} accessibilityRole="button" style={styles.template}>
            <Text variant="label" style={{ fontSize: 13 }}>
              {t}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <IconButton label="Прикрепить файл, фото или геолокацию" onPress={attach} variant="soft">
          <PaperclipIcon size={22} />
        </IconButton>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Напишите сообщение…"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          multiline
          accessibilityLabel="Текст сообщения"
        />
        <IconButton label="Отправить сообщение" onPress={() => send(text)} style={[styles.send, !text.trim() ? { opacity: 0.5 } : null]}>
          <SendIcon size={20} color="#FFFFFF" />
        </IconButton>
      </View>
    </KeyboardAvoidingView>
  );
}

function Attachment({ kind, name, mine }: { kind: 'pdf' | 'photo' | 'location'; name: string; mine: boolean }) {
  const meta = kind === 'pdf' ? 'PDF · 240 КБ' : kind === 'photo' ? 'Фото · 1,2 МБ' : 'Геолокация';
  return (
    <Pressable
      onPress={() => Alert.alert(name, 'Просмотр вложений появится после подключения файлового хранилища.')}
      accessibilityRole="button"
      accessibilityLabel={`Вложение: ${name}`}
      style={[styles.attachment, mine ? { backgroundColor: colors.coralSoft } : null]}
    >
      <View style={styles.fileIcon}>{kind === 'location' ? <PinIcon size={22} color={colors.coralText} /> : <FileIcon size={22} color={colors.coralText} />}</View>
      <View style={{ flexShrink: 1 }}>
        <Text variant="label" numberOfLines={2}>
          {name}
        </Text>
        <Text variant="small">{meta}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  listing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginTop: 8,
    padding: 8,
    paddingRight: 12,
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSand,
  },
  listingPhoto: { width: 56, height: 48, borderRadius: 10 },
  day: { alignSelf: 'center', backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 6 },
  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { backgroundColor: colors.coralSoft, borderBottomRightRadius: 6 },
  them: { backgroundColor: colors.surface, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderSand },
  translate: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, minHeight: 24 },
  attachment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '82%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSand,
    minHeight: HIT,
  },
  fileIcon: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderSand },
  templates: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  template: { borderRadius: 999, borderWidth: 1, borderColor: colors.oceanTeal, backgroundColor: colors.tealSoft, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSand },
  input: {
    flex: 1,
    minHeight: HIT,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: colors.bgCream,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.deepInk,
  },
  send: { backgroundColor: colors.sunsetCoral },
});
