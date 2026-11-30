import { KGS_PER_USD } from '@solnce/api-client';
import type { Role } from '@solnce/types';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, LayoutAnimation, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AnalyticsIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  GlobeIcon,
  HeartIcon,
  HomeIcon,
  LifebuoyIcon,
  LogoutIcon,
} from '@/components/icons';
import { Text } from '@/components/Text';
import { Avatar, Button, Card, Chip, Divider, Segmented } from '@/components/ui';
import { colors, font } from '@/constants/theme';
import { type Currency, useApp } from '@/context/AppState';

const CURRENCIES: { value: Currency; label: string }[] = [
  { value: 'KGS', label: 'Сом (KGS)' },
  { value: 'USD', label: 'Доллар (USD)' },
];

/** Раскрыт ли блок «Язык и валюта» — переживает перемонтирование дерева при смене валюты */
let langOpenPersisted = false;

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, loggedIn, logOut, role, setRole, favorites, currency, setCurrency } = useApp();
  const [langOpen, setLangOpenState] = useState(langOpenPersisted);
  const toggleLang = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    langOpenPersisted = !langOpen;
    setLangOpenState(langOpenPersisted);
  };

  const switchRole = (r: Role) => {
    setRole(r);
    if (r === 'host') router.push('/host');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bgCream }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32, gap: 14 }}>
      <View style={styles.head}>
        <Avatar initials={user.initials} size={68} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="h1">{loggedIn ? `Привет, ${user.name}!` : 'Привет!'}</Text>
          {loggedIn ? <Text variant="caption">{user.phone}</Text> : null}
        </View>
      </View>

      {!loggedIn ? (
        <Card style={{ gap: 10 }}>
          <Text variant="title">Войдите в аккаунт</Text>
          <Text variant="caption">Чтобы сохранять избранное на всех устройствах, отправлять запросы на бронь и общаться с хозяевами.</Text>
          <Button title="Войти" onPress={() => router.push('/login')} />
        </Card>
      ) : null}

      <Segmented
        value={role}
        onChange={switchRole}
        options={[
          { value: 'guest', label: 'Гость' },
          { value: 'host', label: 'Хозяин' },
        ]}
      />
      {role === 'host' ? (
        <Pressable onPress={() => router.push('/host')} accessibilityRole="button" style={styles.hostLink}>
          <AnalyticsIcon size={26} />
          <View style={{ flex: 1 }}>
            <Text variant="title">Панель хозяина</Text>
            <Text variant="caption">Просмотры, запросы на бронь, календарь</Text>
          </View>
          <ChevronRightIcon size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}

      <Card padded={false}>
        <Row icon={<HeartIcon size={22} />} label="Избранные списки" value={String(favorites.length)} onPress={() => router.navigate('/favorites')} />
        <Divider style={styles.inset} />
        <Row icon={<HomeIcon size={22} />} label="Стать хозяином" onPress={() => Alert.alert('Стать хозяином', 'Мастер добавления объекта за 5 шагов появится на следующем этапе. Пока можно посмотреть панель хозяина в демо-режиме.', [{ text: 'Позже', style: 'cancel' }, { text: 'Открыть панель', onPress: () => switchRole('host') }])} />
        <Divider style={styles.inset} />
        <Row
          icon={<GlobeIcon size={22} />}
          label="Язык и валюта"
          value={`${user.language}, ${currency === 'KGS' ? 'сом' : 'доллар'}`}
          expanded={langOpen}
          onPress={toggleLang}
        />
        {langOpen ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
            <Text variant="small">Язык интерфейса</Text>
            <View style={{ flexDirection: 'row' }}>
              <Chip label="Русский" selected />
            </View>
            <Text variant="small">Валюта</Text>
            <Segmented value={currency} onChange={setCurrency} options={CURRENCIES} />
            <Text variant="small">Цены пересчитываются по курсу ~{KGS_PER_USD} сом за $1</Text>
          </View>
        ) : null}
        <Divider style={styles.inset} />
        <Row icon={<LifebuoyIcon size={22} />} label="Поддержка 24/7" onPress={() => Alert.alert('Поддержка 24/7', 'Мы на связи круглосуточно: чат в приложении, WhatsApp и Telegram.')} />
      </Card>

      {loggedIn ? (
        <Button title="Выйти из аккаунта" variant="secondary" icon={<LogoutIcon size={20} />} onPress={logOut} />
      ) : null}
      <Text variant="small" align="center">
        Солнце и Море · версия 1.0 (демо на моковых данных)
      </Text>
    </ScrollView>
  );
}

function Row({ icon, label, value, valueColor, onPress, expanded }: { icon: ReactNode; label: string; value?: string; valueColor?: string; onPress: () => void; expanded?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={expanded != null ? { expanded } : undefined}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: colors.bgCream } : null]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <Text variant="bodyMedium" style={{ flex: 1 }}>
        {label}
      </Text>
      {value ? (
        <Text variant="caption" color={valueColor} style={valueColor ? { fontFamily: font.semibold } : null}>
          {value}
        </Text>
      ) : null}
      {expanded != null ? (
        <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}>
          <ChevronDownIcon size={18} color={colors.textMuted} />
        </View>
      ) : (
        <ChevronRightIcon size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hostLink: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.tealSoft, borderRadius: 20, padding: 14, minHeight: 64 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56 },
  rowIcon: { width: 32, alignItems: 'center' },
  inset: { marginLeft: 60 },
});
