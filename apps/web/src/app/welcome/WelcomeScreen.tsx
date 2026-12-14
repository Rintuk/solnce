'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { KapiStage } from '@/components/kapi/KapiStage';
import { useAuth } from '@/lib/auth';
import { PasswordField, passwordReady } from '@/components/PasswordField';
import { safeNext } from '@/lib/supabase/config';
import { PHONE_RE } from '@/lib/contact';
import { AGE_RANGES, GENDERS, type AgeRange, type Gender } from '@/lib/audience';
import { track } from '@/lib/track';

/**
 * Знакомство с Капи после регистрации (на странице входа Капи нет):
 * Капи представляется и спрашивает имя → телефон (по желанию) → гость или хозяин → возраст и пол (по желанию) → готово.
 */
type Step = 'name' | 'phone' | 'role' | 'about' | 'password' | 'done';
type Role = 'guest' | 'host';

export function WelcomeScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { loading, signedIn, profile, user, updateProfile, setPassword, hasPassword } = useAuth();
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('');
  const [role, setRoleChoice] = useState<Role | null>(null);
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState<AgeRange | null>(null);
  const [gender, setGender] = useState<Gender | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [password, setPasswordValue] = useState('');
  const [password2, setPassword2] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  // Пароль предлагаем только тем, кто вошёл по почте и ещё не задал его (Google и Telegram — без пароля)
  // решение фиксируем один раз, когда профиль загрузился, — чтобы шаг не исчез после сохранения пароля
  const [offer, setOffer] = useState<boolean | null>(null);
  useEffect(() => {
    if (offer === null && profile) setOffer(profile.auth_provider === 'email' && !hasPassword);
  }, [offer, profile, hasPassword]);
  const offerPassword = offer === true;
  const ORDER: Step[] = offerPassword ? ['name', 'phone', 'role', 'about', 'password', 'done'] : ['name', 'phone', 'role', 'about', 'done'];

  // Не вошли — на вход; регистрация уже пройдена — дальше (кроме момента, когда сами только что её завершили)
  useEffect(() => {
    if (loading || finished) return;
    if (!signedIn) router.replace(`/login?next=${encodeURIComponent(next)}`);
    else if (profile?.onboarded) router.replace(next);
  }, [loading, signedIn, profile?.onboarded, finished, next, router]);

  // Имя из Google/Telegram подставляем, пока человек не начал печатать
  useEffect(() => {
    const fromProvider = profile?.full_name || (user?.user_metadata?.full_name as string | undefined) || '';
    if (fromProvider) setName((n) => n || fromProvider);
  }, [profile?.full_name, user]);

  // Телефон из профиля (если уже был) подставляем один раз
  useEffect(() => {
    if (profile?.phone) setPhone((v) => v || profile.phone || '');
  }, [profile?.phone]);
  const phoneClean = phone.trim();
  const phoneOk = !phoneClean || PHONE_RE.test(phoneClean);

  const trimmed = name.trim().replace(/\s+/g, ' ');
  const firstName = trimmed.split(' ')[0] ?? '';
  const nameValid = trimmed.length >= 2 && trimmed.length <= 60;
  const idx = ORDER.indexOf(step);
  // после сохранения профиля (шаги «пароль» и «готово») назад не ведём
  const back = idx > 0 && step !== 'done' && step !== 'password' ? () => setStep(ORDER[idx - 1]) : undefined;

  /** skip — «Пропустить»: возраст и пол не сохраняем, даже если что-то успели выбрать */
  const finish = async (skip = false) => {
    if (saving || !role) return;
    setSaving(true);
    setError(null);
    setFinished(true);
    const { error: e } = await updateProfile({ full_name: trimmed, role, onboarded: true, phone: phoneOk && phoneClean ? phoneClean : null, ...(skip ? {} : { age_range: age, gender }) });
    setSaving(false);
    if (e) {
      setFinished(false);
      return setError(e);
    }
    track('signup', { props: { role } });
    setStep(offerPassword ? 'password' : 'done');
  };

  const leave = () => router.replace(role === 'host' && next === '/' ? '/host' : next);

  // уже прошёл знакомство — уводим дальше, первый шаг не показываем
  if (loading || !signedIn || (profile?.onboarded && !finished)) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted">Загружаем…</div>;
  }

  const isHost = role === 'host';

  const scene: Record<Step, { pose: KapiPose; say: ReactNode }> = {
    name: { pose: 'welcome', say: 'Привет, я Капи! Помогу найти жильё для отдыха или сдать своё — у воды, в горах или в городе. Как тебя зовут?' },
    phone: {
      pose: 'phone',
      say: `${firstName}, оставишь номер? Когда бронь подтвердят, вы сможете созвониться или списаться в WhatsApp — о заезде договориться быстрее, чем в чате`,
    },
    role: {
      pose: role === 'host' ? 'host' : role === 'guest' ? 'search' : 'map',
      say: `Приятно познакомиться, ${firstName}! Ты ищешь жильё или сдаёшь своё?`,
    },
    about: {
      pose: 'discount',
      say: saving ? 'Сохраняю…' : 'И чуть-чуть о тебе — только если хочешь. Так я буду показывать акции кафе и развлечений, которые подойдут именно тебе',
    },
    password: {
      pose: 'verify',
      say: saving ? 'Сохраняю…' : 'Последний штрих: придумай пароль, чтобы входить без писем. Можно пропустить',
    },
    done: {
      pose: 'success',
      say: passwordSaved ? `Готово, ${firstName}! Пароль сохранён — входи по почте и паролю или по коду` : isHost ? `Готово, ${firstName}! Теперь добавь своё жильё — гости уже ищут` : `Готово, ${firstName}! Ключ от отпуска у тебя — пошли выбирать`,
    },
  };
  const { pose, say } = error ? { pose: 'empty' as KapiPose, say: error } : scene[step];

  return (
    <KapiStage pose={pose} say={say} step={idx + 1} total={ORDER.length} onBack={back}>
      {step === 'name' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (nameValid) setStep('phone');
          }}
        >
          <label htmlFor="name" className="block font-semibold">
            Имя
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoFocus
            maxLength={60}
            placeholder="Например, Айгуль"
            className="mt-2 h-14 w-full short:h-12 rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-teal"
          />
          <p className="mt-2 text-xs text-ink/80">Имя увидят хозяева и гости в чате и в запросах на бронь</p>
          <button type="submit" disabled={!nameValid} className="btn-3d mt-4 h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            Дальше
          </button>
        </form>
      )}

      {step === 'phone' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (phoneOk) setStep('role');
          }}
        >
          <label htmlFor="phone" className="block font-semibold">
            Телефон <span className="text-sm font-normal text-ink/70">— по желанию</span>
          </label>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            autoFocus
            value={phone}
            onChange={(e) => setPhone(e.target.value.slice(0, 20))}
            placeholder="+996 555 123 456"
            className={`mt-2 h-14 w-full short:h-12 rounded-btn border bg-white px-4 text-base outline-none focus:border-teal ${phoneOk ? 'border-line' : 'border-coral'}`}
          />
          {!phoneOk && <p className="mt-1 text-xs text-coral-text">Цифры, пробелы и «+», от 6 до 20 символов</p>}
          <p className="mt-3 flex gap-2 rounded-btn border border-teal/30 bg-white p-3 text-sm font-medium leading-5 text-ink">
            <Icon name="shield" size={18} className="mt-px shrink-0 text-teal-text" />
            <span>Номера нет в объявлениях и поиске. Его увидит только тот, с кем у тебя подтверждена бронь. Изменить или убрать — в профиле</span>
          </p>
          <button type="submit" disabled={!phoneClean || !phoneOk} className="btn-3d mt-4 h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            Дальше
          </button>
          <button type="button" onClick={() => { setPhone(''); setStep('role'); }} className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-ink/70 hover:bg-white/60">
            Пропустить — пока хватит чата
          </button>
        </form>
      )}

      {step === 'role' && (
        <div className="flex flex-col gap-3 short:gap-2">
          {(
            [
              { id: 'guest', pose: 'search', title: 'Ищу жильё', note: 'Смотрю объявления и пишу хозяевам' },
              { id: 'host', pose: 'host', title: 'Сдаю жильё', note: 'Размещаю объект и принимаю гостей' },
            ] as const
          ).map((r) => (
            <Choice key={r.id} active={role === r.id} pose={r.pose} title={r.title} note={r.note} onClick={() => setRoleChoice(r.id)} />
          ))}
          <button type="button" disabled={!role} onClick={() => setStep('about')} className="btn-3d mt-1 h-13 short:h-11 rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            Дальше
          </button>
          <p className="text-center text-xs text-ink/80 short:hidden">От выбора зависит, что будет в приложении: поиск жилья или панель хозяина</p>
        </div>
      )}

      {step === 'about' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <fieldset>
            <legend className="font-semibold">Возраст</legend>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Возраст">
              {AGE_RANGES.map((a) => (
                <Chip key={a.id} active={age === a.id} onClick={() => setAge(age === a.id ? null : a.id)}>
                  {a.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold">Пол</legend>
            <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Пол">
              {GENDERS.map((g) => (
                <Chip key={g.id} active={gender === g.id} onClick={() => setGender(gender === g.id ? null : g.id)}>
                  {g.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <p className="flex gap-2 rounded-btn border border-teal/30 bg-white p-3 text-sm font-medium leading-5 text-ink">
            <Icon name="shield" size={18} className="mt-px shrink-0 text-teal-text" />
            <span>Это конфиденциально: хозяева, гости и рекламодатели не видят твой возраст и пол. Партнёрам — только общие цифры, без имён. Изменить или стереть можно в профиле</span>
          </p>
          <button type="button" disabled={saving || (!age && !gender)} onClick={() => void finish()} className="btn-3d h-13 short:h-11 rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            {saving ? 'Сохраняем…' : 'Готово'}
          </button>
          <button type="button" disabled={saving} onClick={() => void finish(true)} className="h-11 rounded-full text-sm font-semibold text-ink/70 hover:bg-white/60">
            Пропустить — расскажу потом
          </button>
        </div>
      )}

      {step === 'password' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!passwordReady(password, password2) || saving) return;
            setSaving(true);
            setError(null);
            const { error: pe } = await setPassword(password);
            setSaving(false);
            if (pe) return setError(pe);
            setPasswordSaved(true);
            setStep('done');
          }}
        >
          {/* скрытое поле с почтой — чтобы менеджер паролей сохранил пароль к нужному аккаунту */}
          <input type="email" name="username" autoComplete="username" value={profile?.email ?? user?.email ?? ''} readOnly hidden />
          <PasswordField id="new-password" value={password} onChange={setPasswordValue} mode="new" autoFocus label="Новый пароль" repeat={password2} onRepeat={setPassword2} />
          <button
            type="submit"
            disabled={!passwordReady(password, password2) || saving}
            className="btn-3d mt-4 h-13 short:h-11 w-full rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50"
          >
            {saving ? 'Сохраняем…' : 'Сохранить пароль'}
          </button>
          <button type="button" disabled={saving} onClick={() => { setError(null); setStep('done'); }} className="mt-2 h-11 w-full rounded-full text-sm font-semibold text-ink/70 hover:bg-white/60">
            Пропустить — буду входить по коду
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-teal-text">
            <Icon name="check" size={18} /> Аккаунт готов
          </p>
          <button type="button" onClick={leave} className="btn-3d h-13 short:h-11 rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark">
            {isHost ? 'В панель хозяина' : next === '/' ? 'Поехали!' : 'Продолжить'}
          </button>
        </div>
      )}
    </KapiStage>
  );
}

function Choice({ active, pose, title, note, onClick }: { active: boolean; pose: KapiPose; title: string; note: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-card border-2 bg-white p-3 text-left short:py-1.5 transition ${active ? 'border-teal shadow-soft' : 'border-transparent hover:border-ink/20'}`}
    >
      <span className="flex h-14 w-16 shrink-0 items-center justify-center short:h-11">
        <Kapi pose={pose} height={56} className="short:h-11 short:w-auto" />
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="text-sm text-ink/70 short:text-xs [@media(max-height:600px)]:hidden">{note}</span>
      </span>
      <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${active ? 'border-teal bg-teal text-white' : 'border-line'}`}>{active && <Icon name="check" size={14} />}</span>
    </button>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`h-11 rounded-full border-2 bg-white text-sm font-semibold transition short:h-10 ${active ? 'border-teal text-teal-text shadow-soft' : 'border-transparent text-ink hover:border-ink/20'}`}
    >
      {children}
    </button>
  );
}
