'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { initialsOf, useAuth } from '@/lib/auth';
import { removeAvatarFiles, uploadAvatar } from '@/lib/avatar';
import { PHONE_RE } from '@/lib/contact';
import { AGE_RANGES, GENDERS, type AgeRange, type Gender } from '@/lib/audience';

/* ---------- Фото профиля в кружке ---------- */
export function AvatarPicker() {
  const { profile, user, updateProfile } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uid = user?.id ?? profile?.id ?? '';
  const box = useRef<HTMLDivElement>(null);

  // меню фото закрывается нажатием в любом другом месте или клавишей Esc
  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  const pick = async (file: File | undefined) => {
    if (!file || !uid) return;
    setBusy(true);
    setError(null);
    setMenu(false);
    const r = await uploadAvatar(file, uid);
    if (r.url) {
      const s = await updateProfile({ avatar_url: r.url });
      if (s.error) setError(s.error);
    } else setError(r.error ?? 'Не удалось загрузить фото');
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    setMenu(false);
    await removeAvatarFiles(uid);
    const s = await updateProfile({ avatar_url: null });
    if (s.error) setError(s.error);
    setBusy(false);
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        onClick={() => (profile?.avatar_url ? setMenu((m) => !m) : input.current?.click())}
        aria-label={profile?.avatar_url ? 'Изменить фото профиля' : 'Добавить фото профиля'}
        className="group relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-sand font-display text-3xl font-bold"
      >
        {profile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          initialsOf(profile?.full_name, '☺')
        )}
        {busy && <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs font-semibold text-white">Загрузка…</span>}
      </button>
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-cream bg-teal text-white">
        <CameraIcon />
      </span>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0]).then(() => (e.target.value = ''))} />
      {menu && (
        <div className="absolute left-0 top-[88px] z-20 w-48 overflow-hidden rounded-card border border-line bg-white shadow-soft">
          <button type="button" onClick={() => { setMenu(false); input.current?.click(); }} className="block w-full px-4 py-3 text-left text-sm font-semibold hover:bg-cream">
            Загрузить новое фото
          </button>
          <button type="button" onClick={() => void remove()} className="block w-full border-t border-line px-4 py-3 text-left text-sm font-semibold text-coral-text hover:bg-coral-soft">
            Удалить фото
          </button>
        </div>
      )}
      {error && <p role="alert" className="absolute left-0 top-[88px] z-20 w-60 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-coral-text shadow-soft">{error}</p>}
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

/* ---------- Личные данные (имя и почта — из входа, не меняются) ---------- */
export function ProfileDetails() {
  const { profile, updateProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [about, setAbout] = useState(profile?.about ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!profile) return null;

  const phoneClean = phone.trim();
  const phoneOk = !phoneClean || PHONE_RE.test(phoneClean);
  const changed = phoneClean !== (profile.phone ?? '') || about.trim() !== (profile.about ?? '');

  const save = async () => {
    if (!phoneOk || busy) return;
    setBusy(true);
    setMsg(null);
    const r = await updateProfile({ phone: phoneClean || null, about: about.trim() || null });
    setBusy(false);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: 'Сохранено' });
  };

  const login = profile.auth_provider === 'telegram' ? `Telegram${profile.telegram_username ? ` · @${profile.telegram_username}` : ''}` : profile.email ?? '—';

  return (
    <section aria-labelledby="details-title" className="mt-6 rounded-card bg-white p-5 shadow-soft">
      <h2 id="details-title" className="font-semibold">
        Личные данные
      </h2>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Имя</dt>
          <dd className="font-medium">{profile.full_name || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{profile.auth_provider === 'telegram' ? 'Вход' : 'Почта'}</dt>
          <dd className="truncate font-medium">{login}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-muted">Имя и почта берутся из входа и не меняются</p>

      <div className="mt-4 space-y-4 border-t border-line pt-4">
        <label className="block">
          <span className="text-sm font-semibold">Телефон</span>
          <span className="ml-2 text-xs text-muted">необязательно</span>
          <span className="mt-0.5 block text-xs text-muted">Увидит только тот, с кем у вас подтверждена бронь, — чтобы созвониться о заезде. В объявлениях и поиске номера нет.</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value.slice(0, 20))}
            placeholder="+996 555 123 456"
            className={`mt-1.5 h-12 w-full rounded-btn border bg-white px-4 text-base outline-none focus:border-teal ${phoneOk ? 'border-line' : 'border-coral'}`}
          />
          {!phoneOk && <span className="mt-1 block text-xs text-coral-text">Цифры, пробелы и «+», от 6 до 20 символов</span>}
        </label>
        <label className="block">
          <span className="text-sm font-semibold">О себе</span>
          <span className="ml-2 text-xs text-muted">необязательно</span>
          <textarea
            value={about}
            onChange={(e) => setAbout(e.target.value.slice(0, 500))}
            rows={3}
            placeholder={profile.role === 'host' ? 'Пара слов о вас как о хозяине: давно ли сдаёте, чем поможете гостям' : 'Пара слов о себе: с кем путешествуете, что любите'}
            className="mt-1.5 w-full rounded-btn border border-line bg-white px-4 py-3 text-base outline-none focus:border-teal"
          />
          <span className="block text-right text-xs text-muted">{about.length} / 500</span>
        </label>
        <div className="flex items-center gap-3">
          <button type="button" disabled={!changed || !phoneOk || busy} onClick={() => void save()} className="btn-3d h-11 rounded-btn bg-coral px-6 font-semibold text-white disabled:opacity-50">
            {busy ? 'Сохраняем…' : 'Сохранить'}
          </button>
          {msg && <span className={`text-sm font-medium ${msg.ok ? 'text-teal-text' : 'text-coral-text'}`}>{msg.ok ? '✓ ' : ''}{msg.text}</span>}
        </div>
      </div>

      {/* возраст и пол — тут же, сохраняются сразу при нажатии */}
      <div className="mt-5 border-t border-line pt-4">
        <h3 className="mb-1 text-sm font-semibold">
          Возраст и пол <span className="ml-1 text-xs font-normal text-muted">необязательно</span>
        </h3>
        <AudienceSection />
      </div>
    </section>
  );
}

/* ---------- Безопасность: выйти на всех устройствах ---------- */
export function SecuritySection() {
  const { signOutEverywhere, configured } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!configured) return null;
  return (
    <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-card bg-white p-5 shadow-soft">
      <div>
        <h2 className="font-semibold">Выйти на всех устройствах</h2>
        <p className="text-xs text-muted">Если входили с чужого телефона или компьютера — завершите все входы разом</p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await signOutEverywhere();
          router.replace('/login');
        }}
        className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-ink disabled:opacity-50"
      >
        Выйти везде
      </button>
    </section>
  );
}

/* ---------- Удалить профиль (в самом конце, с подтверждением) ---------- */
export function DeleteAccount() {
  const { profile, deleteAccount } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!profile || profile.role === 'admin') return null;
  const ok = word.trim().toUpperCase() === 'УДАЛИТЬ';

  const run = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError(null);
    const r = await deleteAccount();
    setBusy(false);
    if (r.error) return setError(r.error);
    router.replace('/login');
  };

  return (
    <section aria-labelledby="delete-title" className="mt-10 rounded-card border border-coral/30 bg-white p-5">
      <h2 id="delete-title" className="flex items-center gap-2 font-semibold text-coral-text">
        <Icon name="close" size={18} />
        Удалить профиль
      </h2>
      {!open ? (
        <>
          <p className="mt-1 text-sm text-muted">Аккаунт удалится навсегда. Восстановить его будет нельзя.</p>
          <button type="button" onClick={() => setOpen(true)} className="mt-3 h-10 rounded-full border border-coral/40 px-4 text-sm font-semibold text-coral-text hover:bg-coral-soft">
            Удалить профиль
          </button>
        </>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          <p>Будут удалены навсегда:</p>
          <ul className="list-disc space-y-0.5 pl-5 text-ink/80">
            <li>профиль и фото</li>
            {profile.role === 'host' && <li>все ваши объявления, их фото и запросы гостей</li>}
            <li>брони, переписка, избранное, радары и уведомления</li>
          </ul>
          <label className="block">
            <span className="font-semibold">Чтобы подтвердить, напишите УДАЛИТЬ</span>
            <input
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              className="mt-1.5 h-11 w-full rounded-btn border border-line bg-white px-4 text-base uppercase outline-none focus:border-coral"
            />
          </label>
          {error && <p className="font-medium text-coral-text">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={!ok || busy} onClick={() => void run()} className="btn-3d-danger h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
              {busy ? 'Удаляем…' : 'Удалить навсегда'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setWord('');
                setError(null);
              }}
              className="btn-3d-light h-11 rounded-btn border border-line px-4 font-semibold"
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- Возраст и пол — по желанию, для подходящей рекламы ---------- */
export function AudienceSection() {
  const { profile, updateProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!profile) return null;

  const save = async (patch: { age_range?: AgeRange | null; gender?: Gender | null }) => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await updateProfile(patch);
    setBusy(false);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: 'Сохранено' });
  };

  const chip = (active: boolean) =>
    `h-10 rounded-full border-2 px-3 text-sm font-semibold transition disabled:opacity-60 ${active ? 'border-teal bg-teal/10 text-teal-text' : 'border-line bg-white text-ink hover:border-ink/30'}`;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/80">Поможет показывать акции кафе и развлечений, которые подойдут именно вам.</p>
      <fieldset>
        <legend className="text-sm font-semibold">Возраст</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {AGE_RANGES.map((a) => (
            <button key={a.id} type="button" aria-pressed={profile.age_range === a.id} disabled={busy} onClick={() => void save({ age_range: profile.age_range === a.id ? null : a.id })} className={chip(profile.age_range === a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">Пол</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <button key={g.id} type="button" aria-pressed={profile.gender === g.id} disabled={busy} onClick={() => void save({ gender: profile.gender === g.id ? null : g.id })} className={chip(profile.gender === g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="flex gap-2 rounded-btn border border-teal/30 bg-white p-3 text-sm font-medium leading-5 text-ink">
        <Icon name="shield" size={18} className="mt-px shrink-0 text-teal-text" />
        <span>Конфиденциально: хозяева, гости и рекламодатели не видят ваш возраст и пол. Партнёры получают только общие цифры, без имён. Повторное нажатие снимает выбор.</span>
      </p>
      {(profile.age_range || profile.gender) && (
        <button type="button" disabled={busy} onClick={() => void save({ age_range: null, gender: null })} className="text-sm font-semibold text-coral-text hover:underline disabled:opacity-60">
          Стереть возраст и пол
        </button>
      )}
      {msg && <p className={`text-sm font-medium ${msg.ok ? 'text-teal-text' : 'text-coral-text'}`} role="status">{msg.ok ? '✓ ' : ''}{msg.text}</p>}
    </div>
  );
}
