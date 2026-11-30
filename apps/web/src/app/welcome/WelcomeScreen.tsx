'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi, mountainPose, type KapiPose } from '@/components/kapi/Kapi';
import { KapiStage } from '@/components/kapi/KapiStage';
import { useAuth } from '@/lib/auth';
import { PasswordField, passwordProblems } from '@/components/PasswordField';
import { safeNext } from '@/lib/supabase/config';
import type { TravelStyle } from './steps';

/**
 * Знакомство с Капи после регистрации (на странице входа Капи нет):
 * Капи представляется и спрашивает имя → гость или хозяин → где отдыхать (Капи переодевается) → готово.
 */
type Step = 'name' | 'role' | 'style' | 'password' | 'done';
type Role = 'guest' | 'host';

export function WelcomeScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { loading, signedIn, profile, user, updateProfile, setPassword, hasPassword } = useAuth();
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('');
  const [role, setRoleChoice] = useState<Role | null>(null);
  const [style, setStyle] = useState<TravelStyle | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [password, setPasswordValue] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  // Пароль предлагаем только тем, кто вошёл по почте и ещё не задал его (Google и Telegram — без пароля)
  // решение фиксируем один раз, когда профиль загрузился, — чтобы шаг не исчез после сохранения пароля
  const [offer, setOffer] = useState<boolean | null>(null);
  useEffect(() => {
    if (offer === null && profile) setOffer(profile.auth_provider === 'email' && !hasPassword);
  }, [offer, profile, hasPassword]);
  const offerPassword = offer === true;
  const ORDER: Step[] = offerPassword ? ['name', 'role', 'style', 'password', 'done'] : ['name', 'role', 'style', 'done'];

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

  const trimmed = name.trim().replace(/\s+/g, ' ');
  const firstName = trimmed.split(' ')[0] ?? '';
  const nameValid = trimmed.length >= 2 && trimmed.length <= 60;
  const idx = ORDER.indexOf(step);
  // после сохранения профиля (шаги «пароль» и «готово») назад не ведём
  const back = idx > 0 && step !== 'done' && step !== 'password' ? () => setStep(ORDER[idx - 1]) : undefined;

  const finish = async (chosen: TravelStyle | null) => {
    if (saving || !role) return;
    setSaving(true);
    setError(null);
    setFinished(true);
    const { error: e } = await updateProfile({ full_name: trimmed, role, travel_style: chosen, onboarded: true });
    setSaving(false);
    if (e) {
      setFinished(false);
      return setError(e);
    }
    setStep(offerPassword ? 'password' : 'done');
  };

  const leave = () => router.replace(role === 'host' && next === '/' ? '/host' : next);

  if (loading || !signedIn) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted">Загружаем…</div>;
  }

  const stylePose: Record<TravelStyle, KapiPose> = { beach: 'beach', mountains: mountainPose(), city: 'city' };
  const isHost = role === 'host';

  const scene: Record<Step, { pose: KapiPose; say: ReactNode }> = {
    name: { pose: 'welcome', say: 'Привет, я Капи! Помогу найти или сдать жильё у моря. Как тебя зовут?' },
    role: {
      pose: role === 'host' ? 'host' : role === 'guest' ? 'search' : 'map',
      say: `Приятно познакомиться, ${firstName}! Ты ищешь жильё или сдаёшь своё?`,
    },
    style: {
      pose: style ? stylePose[style] : 'pointing',
      say: style ? STYLE_SAY[style] : isHost ? 'Где находится твоё жильё?' : 'А где ты любишь отдыхать? Я переоденусь 😉',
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
            if (nameValid) setStep('role');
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
          <button type="button" disabled={!role} onClick={() => setStep('style')} className="btn-3d mt-1 h-13 short:h-11 rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            Дальше
          </button>
          <p className="text-center text-xs text-ink/80 short:hidden">От выбора зависит, что будет в приложении: поиск жилья или панель хозяина</p>
        </div>
      )}

      {step === 'style' && (
        <div className="flex flex-col gap-3 short:gap-2">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={isHost ? 'Где жильё' : 'Где любишь отдыхать'}>
            {(Object.keys(STYLE_LABEL) as TravelStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={style === s}
                onClick={() => setStyle(s)}
                className={`flex flex-col items-center gap-1 rounded-card border-2 bg-white px-1 pb-2 pt-2 transition ${style === s ? 'border-teal shadow-soft' : 'border-transparent hover:border-ink/20'}`}
              >
                <span className="flex h-20 items-end short:h-14">
                  <Kapi pose={stylePose[s]} height={76} className="short:h-14 short:w-auto" />
                </span>
                <span className="text-sm font-semibold">{STYLE_LABEL[s]}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!style || saving}
            onClick={() => finish(style)}
            className="btn-3d mt-1 h-13 short:h-11 rounded-full bg-coral py-3.5 text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50"
          >
            {saving ? 'Сохраняем…' : 'Готово'}
          </button>
          <button type="button" disabled={saving} onClick={() => finish(null)} className="h-10 text-sm font-semibold text-ink/70 underline-offset-4 hover:underline">
            {isHost ? 'Укажу позже' : 'Везде понемногу'}
          </button>
        </div>
      )}

      {step === 'password' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (passwordProblems(password).length || saving) return;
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
          <PasswordField id="new-password" value={password} onChange={setPasswordValue} mode="new" autoFocus label="Новый пароль" />
          <button
            type="submit"
            disabled={passwordProblems(password).length > 0 || saving}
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

const STYLE_LABEL: Record<TravelStyle, string> = { beach: 'Пляж', mountains: 'Горы', city: 'Город' };
const STYLE_SAY: Record<TravelStyle, string> = {
  beach: 'Пляж! Шезлонг, Иссык-Куль и кокос — я уже готов 🌞',
  mountains: 'Горы! Рюкзак собран, тропы ждут ⛰️',
  city: 'Город! Кофе, уютные квартиры и всё рядом ☕',
};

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
