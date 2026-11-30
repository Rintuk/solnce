import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleLogo, BackIcon, ChevronDownIcon, GoogleLogo, MailIcon, PhoneIcon, TelegramLogo } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { SunsetScene } from '@/components/SunsetScene';
import { Text } from '@/components/Text';
import { Button, Checkbox, IconButton, Segmented } from '@/components/ui';
import { colors, extra, font, HIT, radius } from '@/constants/theme';
import { useApp } from '@/context/AppState';

const COUNTRIES = [
  { code: '+996', name: 'Кыргызстан' },
  { code: '+7', name: 'Казахстан' },
  { code: '+7', name: 'Россия' },
  { code: '+375', name: 'Беларусь' },
  { code: '+998', name: 'Узбекистан' },
  { code: '+90', name: 'Турция' },
  { code: '+62', name: 'Индонезия' },
  { code: '+66', name: 'Таиланд' },
];

type Mode = 'phone' | 'email';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { logIn } = useApp();
  const [mode, setMode] = useState<Mode>('phone');
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [agree, setAgree] = useState(false);
  const [step, setStep] = useState<'enter' | 'code'>('enter');
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(59);
  const [showAgreeHint, setShowAgreeHint] = useState(false);
  const codeRef = useRef<TextInputInstance>(null);

  const digits = phone.replace(/\D/g, '');
  const valid = mode === 'phone' ? digits.length >= 9 : /^\S+@\S+\.\S{2,}$/.test(email.trim());
  const target = mode === 'phone' ? `${country.code} ${phone}` : email.trim();

  useEffect(() => {
    if (step !== 'code' || seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, seconds]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const finish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    logIn();
    close();
  };

  const proceed = () => {
    if (!agree) {
      setShowAgreeHint(true);
      return;
    }
    setStep('code');
    setSeconds(59);
    setCode('');
    setTimeout(() => codeRef.current?.focus(), 250);
  };

  const onCode = (v: string) => {
    const c = v.replace(/\D/g, '').slice(0, 4);
    setCode(c);
    if (c.length === 4) setTimeout(finish, 250);
  };

  const social = () => {
    if (!agree) {
      setShowAgreeHint(true);
      return;
    }
    finish();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#C9A27E' }}>
      <SunsetScene />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            {step === 'code' ? (
              <IconButton label="Назад к вводу номера" variant="filled" onPress={() => setStep('enter')}>
                <BackIcon size={22} />
              </IconButton>
            ) : (
              <View />
            )}
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Пропустить и смотреть каталог без регистрации" style={styles.skip}>
              <Text variant="label">Пропустить</Text>
            </Pressable>
          </View>

          <View style={styles.hero}>
            <Logo />
            <Text variant="display" align="center" style={{ marginTop: 18 }}>
              Найди свой уединённый рай у моря
            </Text>
            <Text variant="body" align="center" style={{ marginTop: 8, color: '#3E5558' }}>
              Виллы у пляжа, серф-лоджи и бунгало на берегу по всему миру
            </Text>
          </View>

          <View style={styles.card}>
            {step === 'enter' ? (
              <>
                <Segmented
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'phone', label: 'Телефон', icon: <PhoneIcon size={16} color={mode === 'phone' ? colors.deepInk : colors.textMuted} /> },
                    { value: 'email', label: 'Email', icon: <MailIcon size={16} color={mode === 'email' ? colors.deepInk : colors.textMuted} /> },
                  ]}
                />
                {mode === 'phone' ? (
                  <View>
                    <View style={styles.inputRow}>
                      <Pressable
                        onPress={() => setPickerOpen((v) => !v)}
                        accessibilityRole="button"
                        accessibilityLabel={`Код страны ${country.code}, ${country.name}. Изменить`}
                        style={styles.codeBtn}
                      >
                        <Text variant="label">{country.code}</Text>
                        <ChevronDownIcon size={16} color={colors.textMuted} />
                      </Pressable>
                      <TextInput
                        value={phone}
                        onChangeText={setPhone}
                        placeholder="555 123 456"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="phone-pad"
                        style={styles.input}
                        accessibilityLabel="Номер телефона"
                        autoComplete="tel"
                      />
                    </View>
                    {pickerOpen ? (
                      <View style={styles.picker}>
                        {COUNTRIES.map((c) => (
                          <Pressable
                            key={c.name}
                            onPress={() => {
                              setCountry(c);
                              setPickerOpen(false);
                            }}
                            accessibilityRole="button"
                            style={[styles.pickerRow, c.name === country.name ? { backgroundColor: colors.tealSoft } : null]}
                          >
                            <Text variant="label" style={{ width: 56 }}>
                              {c.code}
                            </Text>
                            <Text variant="body">{c.name}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.inputRow}>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="you@example.ru"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      style={[styles.input, { paddingLeft: 16 }]}
                      accessibilityLabel="Электронная почта"
                    />
                  </View>
                )}

                <Button title="Продолжить" onPress={proceed} disabled={!valid} full />

                <View style={styles.orRow}>
                  <View style={styles.orLine} />
                  <Text variant="small" color={colors.deepInk}>или войти через</Text>
                  <View style={styles.orLine} />
                </View>
                <View style={styles.socialRow}>
                  <SocialButton label="Apple ID" onPress={social}>
                    <AppleLogo size={22} />
                  </SocialButton>
                  <SocialButton label="Google" onPress={social}>
                    <GoogleLogo size={22} />
                  </SocialButton>
                  <SocialButton label="Telegram" onPress={social}>
                    <TelegramLogo size={24} />
                  </SocialButton>
                </View>

                <Checkbox
                  checked={agree}
                  onChange={(v) => {
                    setAgree(v);
                    if (v) setShowAgreeHint(false);
                  }}
                  accessibilityLabel="Согласен с правилами сервиса и политикой конфиденциальности"
                >
                  <Text variant="caption" color={colors.deepInk}>
                    Продолжая, я принимаю <Text variant="caption" color={colors.tealText} style={{ fontFamily: font.semibold }}>правила сервиса</Text> и{' '}
                    <Text variant="caption" color={colors.tealText} style={{ fontFamily: font.semibold }}>политику конфиденциальности</Text>
                  </Text>
                </Checkbox>
                {showAgreeHint ? (
                  <Text variant="small" color={colors.danger}>
                    Отметьте согласие с правилами, чтобы продолжить
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <Text variant="h2" align="center">
                  Введите код
                </Text>
                <Text variant="caption" align="center" color={colors.deepInk}>
                  Мы отправили 4-значный код на {target}
                </Text>
                <Pressable onPress={() => codeRef.current?.focus()} style={styles.codeBoxes} accessible={false}>
                  {[0, 1, 2, 3].map((i) => (
                    <View key={i} style={[styles.codeBox, code.length === i ? styles.codeBoxActive : null, code[i] ? styles.codeBoxFilled : null]}>
                      <Text style={styles.codeDigit}>{code[i] ?? ''}</Text>
                    </View>
                  ))}
                </Pressable>
                <TextInput
                  ref={codeRef}
                  value={code}
                  onChangeText={onCode}
                  keyboardType="number-pad"
                  maxLength={4}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  style={styles.hiddenInput}
                  accessibilityLabel="Код подтверждения из 4 цифр"
                />
                <Text variant="small" align="center" color={colors.deepInk}>
                  Для демо подойдёт любой код
                </Text>
                {seconds > 0 ? (
                  <Text variant="caption" align="center" color={colors.deepInk}>
                    Отправить код повторно через 0:{String(seconds).padStart(2, '0')}
                  </Text>
                ) : (
                  <Button title="Отправить код ещё раз" variant="ghost" onPress={() => setSeconds(59)} />
                )}
                <Button title="Войти" onPress={finish} disabled={code.length < 4} full />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function SocialButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Войти через ${label}`} style={styles.social}>
      {children}
      <Text variant="small" color={colors.deepInk}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 16, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skip: { minHeight: HIT, paddingHorizontal: 16, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.75)', justifyContent: 'center' },
  hero: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 16 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.sheet,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.15,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.input, borderWidth: 1, borderColor: colors.borderSand, minHeight: 54 },
  codeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, minHeight: 54, borderRightWidth: 1, borderRightColor: colors.borderSand },
  input: { flex: 1, minHeight: 54, paddingHorizontal: 12, fontFamily: font.medium, fontSize: 16, color: colors.deepInk },
  picker: { marginTop: 6, backgroundColor: colors.surface, borderRadius: radius.input, borderWidth: 1, borderColor: colors.borderSand, overflow: 'hidden' },
  pickerRow: { flexDirection: 'row', alignItems: 'center', minHeight: HIT, paddingHorizontal: 14 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#FFFFFF', opacity: 0.8 },
  socialRow: { flexDirection: 'row', gap: 10 },
  social: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 64, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSand },
  codeBoxes: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 4 },
  codeBox: { width: 58, height: 64, borderRadius: 14, borderWidth: 1.5, borderColor: colors.borderSand, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  codeBoxActive: { borderColor: colors.oceanTeal },
  codeBoxFilled: { borderColor: colors.deepInk },
  codeDigit: { fontFamily: font.bold, fontSize: 26, color: colors.deepInk },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
