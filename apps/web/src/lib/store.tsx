'use client';

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Booking, BookingStatus, Currency, HostListing } from '@solnce/types';
import { setDisplayCurrency, setLocalListings } from '@solnce/api-client';
import { useAuth } from '@/lib/auth';
import { dbOn, deleteListingDb, isShowcase, isTestBooking, fetchBookings, fetchFavorites, fetchListings, insertBooking, saveListingDb, sb, setFavoriteDb, updateBookingDb, patchBookingCancelDb } from '@/lib/db';
import { initFx } from '@/lib/fx';

interface AppState {
  bookings: Booking[];
  /** Решения хозяина по тестовым запросам (сохраняются, чтобы отменённые не возвращались) */
  requestStatus: Record<string, BookingStatus>;
  /** Валюта отображения цен (цены хранятся в сомах) */
  currency: Currency;
}

interface AppStore extends AppState {
  /** Избранное вошедшего пользователя; без входа — пусто */
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** Отправить запрос на бронь (в боевой версии — в базу; ошибка — текстом) */
  addBooking: (b: Booking) => Promise<{ error?: string }>;
  /** Хозяин подтверждает или отменяет бронь после договорённости в чате */
  updateBookingStatus: (id: string, status: Booking['status']) => void;
  /** Подтвердить или отменить тестовый запрос на панели хозяина */
  setRequestStatus: (id: string, status: BookingStatus) => void;
  /**
   * Отмена брони. Гость: withdraw — отозвать неподтверждённый запрос; ask — попросить отменить подтверждённую;
   * takeBack — забрать просьбу. Хозяин: accept — подтвердить отмену; keep — оставить бронь. Возвращает текст ошибки.
   */
  cancelBooking: (id: string, action: CancelAction, reason?: string) => Promise<string | null>;
  setCurrency: (c: Currency) => void;
  /** Объявления хозяев, созданные/изменённые в этом браузере (до подключения Supabase) */
  listings: HostListing[];
  /** Данные из браузера загружены (до этого новые объявления ещё неизвестны) */
  ready: boolean;
  saveListing: (l: HostListing) => void;
  removeListing: (id: string) => void;
}

export type CancelAction = 'withdraw' | 'ask' | 'takeBack' | 'accept' | 'keep';

const KEY = 'solnce-state-v2';
const LISTINGS_KEY = 'solnce-listings-v1';
/** Избранное по аккаунтам: id пользователя → id объектов */
const FAVORITES_KEY = 'solnce-favorites-v1';
const initial: AppState = { bookings: [], requestStatus: {}, currency: 'KGS' };
const NO_FAVORITES: string[] = [];

const Ctx = createContext<AppStore | null>(null);

/**
 * Данные из браузера и базы загружены — после этого AppProvider один раз перемонтирует всё дерево
 * (key ниже). Анимации, которые должны сыграть один раз (логотип на входе), ждут этого момента,
 * иначе перемонтирование запускает их второй раз.
 */
// курс доллара — как можно раньше, до первой отрисовки цен
initFx();

let appReadyFlag = false;
let resolveAppReady: () => void = () => undefined;
const appReadyPromise: Promise<void> | null = typeof window === 'undefined' ? null : new Promise<void>((r) => (resolveAppReady = r));
const markAppReady = () => {
  appReadyFlag = true;
  resolveAppReady();
};
export function whenAppReady(): Promise<void> {
  return appReadyPromise ?? Promise.resolve();
}
/**
 * true — данные загружены и дерево уже перемонтировано. Тяжёлое оформление (живой фон входа)
 * показываем только после этого: иначе оно появляется, исчезает при перемонтировании и появляется снова — моргание.
 */
export function useAppReady(): boolean {
  const [ok, setOk] = useState(appReadyFlag);
  useEffect(() => {
    if (!ok) void whenAppReady().then(() => setOk(true));
  }, [ok]);
  return ok;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initial);
  const [ready, setReady] = useState(false);
  const [listings, setListings] = useState<HostListing[]>([]);
  const [favByUser, setFavByUser] = useState<Record<string, string[]>>({});
  /** Старое общее избранное (до привязки к аккаунту) — отдадим первому, кто войдёт */
  const [legacyFav, setLegacyFav] = useState<string[] | null>(null);
  const { signedIn, user, profile } = useAuth();
  const owner = signedIn ? (user?.id ?? profile?.id ?? null) : null;
  // боевая версия: данные в базе Supabase, иначе — демо в браузере
  const db = dbOn();
  const [dbReady, setDbReady] = useState(false);
  const [dbFav, setDbFav] = useState<string[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  /** Объявления, правки которых ещё не дошли до базы (запись идёт с паузой) */
  const pending = useRef(new Set<string>());
  /** Когда объявление последний раз меняли в этом браузере — ответ базы, запрошенный раньше, его не затирает */
  const touched = useRef(new Map<string, number>());

  // загрузка из базы: при входе/выходе и смене роли
  const role = profile?.role;
  const reload = useCallback(async () => {
    if (!db) return;
    const started = Date.now();
    const [ls, bs, fs] = await Promise.all([fetchListings(owner, role), owner ? fetchBookings() : Promise.resolve([] as Booking[]), owner ? fetchFavorites() : Promise.resolve([] as string[])]);
    // правки, ещё не записанные в базу, не теряем: иначе только что созданный черновик
    // на мгновение пропадал и мелькал экран «Объявление не найдено»
    // и правки, сделанные, пока шёл запрос: ответ мог уйти из базы раньше, чем черновик в неё записался
    // (медленный интернет — черновик пропадал, и редактор писал «Объявление не найдено»)
    setListings((prev) => {
      const fresh = (id: string) => pending.current.has(id) || (touched.current.get(id) ?? 0) >= started;
      const keep = prev.filter((x) => fresh(x.id));
      return [...keep, ...ls.filter((x) => !fresh(x.id))];
    });
    setState((s) => ({ ...s, bookings: [...s.bookings.filter((b) => isTestBooking(b) && b.guestId === owner), ...bs] }));
    setDbFav(fs);
    setDbReady(true);
  }, [db, owner, role]);
  useEffect(() => {
    void reload();
  }, [reload]);

  // новые запросы и смена их статуса приходят сразу
  useEffect(() => {
    const c = db ? sb() : null;
    if (!c || !owner) return;
    const ch = c
      .channel(`bookings-${owner}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void fetchBookings().then((bs) => setState((s) => ({ ...s, bookings: [...s.bookings.filter(isTestBooking), ...bs] })));
      })
      .subscribe();
    return () => {
      void c.removeChannel(ch);
    };
  }, [db, owner]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const { favorites: old, ...rest } = JSON.parse(raw) as Partial<AppState> & { favorites?: string[] };
        setState({ ...initial, ...rest });
        if (Array.isArray(old) && old.length) setLegacyFav(old);
      }
      const rawF = localStorage.getItem(FAVORITES_KEY);
      if (rawF) setFavByUser(JSON.parse(rawF));
      const rawL = db ? null : localStorage.getItem(LISTINGS_KEY);
      if (rawL) setListings(JSON.parse(rawL));
    } catch {
      /* хранилище недоступно — работаем без него */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      // в боевой версии брони хранит база, в браузере — только валюта
      localStorage.setItem(KEY, JSON.stringify(db ? { ...state, bookings: state.bookings.filter(isTestBooking) } : state));
    } catch {
      /* игнорируем */
    }
  }, [state, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favByUser));
    } catch {
      /* игнорируем */
    }
  }, [favByUser, ready]);

  // Перенос старого общего избранного в аккаунт первого вошедшего
  useEffect(() => {
    if (!ready || !owner || !legacyFav) return;
    setFavByUser((m) => (m[owner] ? m : { ...m, [owner]: legacyFav }));
    setLegacyFav(null);
  }, [ready, owner, legacyFav]);

  // Сайт открыт в нескольких вкладках: подхватываем объявления, изменённые в соседней,
  // иначе вкладки затирали бы данные друг друга (одинаковое значение событие не вызывает — петли нет)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LISTINGS_KEY) return;
      try {
        setListings(e.newValue ? JSON.parse(e.newValue) : []);
      } catch {
        /* повреждённые данные — игнорируем */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready || db) return;
    try {
      localStorage.setItem(LISTINGS_KEY, JSON.stringify(listings));
    } catch {
      /* хранилище переполнено — объявления останутся до перезагрузки */
    }
  }, [listings, ready]);

  const favorites = db ? (owner ? dbFav : NO_FAVORITES) : (owner && favByUser[owner]) || NO_FAVORITES;
  const toggleFavorite = useCallback(
    (id: string) => {
      if (!owner) return; // без входа избранного нет — кнопка ведёт на вход
      if (db) {
        setDbFav((f) => {
          const on = !f.includes(id);
          void setFavoriteDb(id, on);
          return on ? [...f, id] : f.filter((x) => x !== id);
        });
        return;
      }
      setFavByUser((m) => {
        const list = m[owner] ?? [];
        return { ...m, [owner]: list.includes(id) ? list.filter((f) => f !== id) : [...list, id] };
      });
    },
    [owner, db],
  );

  // Стабильные функции: иначе каждое сохранение создавало бы новую функцию,
  // и подписанные на неё эффекты (автосохранение редактора) срабатывали бы по кругу
  const saveListing = useCallback(
    (l: HostListing) => {
      touched.current.set(l.id, Date.now());
      setListings((list) => (list.some((x) => x.id === l.id) ? list.map((x) => (x.id === l.id ? l : x)) : [l, ...list]));
      if (db) {
        // редактор сохраняет на каждое изменение — в базу пишем с паузой
        clearTimeout(timers.current[l.id]);
        pending.current.add(l.id);
        const t = setTimeout(() => {
          // «записано» — только если после этой записи не было новых правок
          // не записалось — оставляем в «ждущих», чтобы перезагрузка из базы не стёрла правки
          void saveListingDb(l).then((err) => {
            if (!err && timers.current[l.id] === t) pending.current.delete(l.id);
          });
        }, l.status === 'draft' ? 900 : 300);
        timers.current[l.id] = t;
      }
    },
    [db],
  );
  const removeListing = useCallback(
    (id: string) => {
      setListings((list) => {
        const l = list.find((x) => x.id === id);
        // отложенное сохранение этого объявления отменяем — иначе оно вернуло бы удалённое
        clearTimeout(timers.current[id]);
        delete timers.current[id];
        pending.current.delete(id);
        if (db && l) void deleteListingDb(l).then((err) => err && void reload());
        return list.filter((x) => x.id !== id);
      });
    },
    [db, reload],
  );

  const updateLocalBooking = (id: string, status: Booking['status']) =>
    setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));
  const allReady = ready && (!db || dbReady);
  useEffect(() => {
    if (allReady) markAppReady();
  }, [allReady]);

  const value = useMemo<AppStore>(
    () => ({
      ...state,
      favorites,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite,
      addBooking: async (b) => {
        // временно: бронь примера из витрины — тестовая, только в этом браузере
        if (db && isShowcase(b.propertyId)) {
          setState((s) => ({ ...s, bookings: [{ ...b, id: `test-${b.id}`, guestId: owner ?? b.guestId }, ...s.bookings] }));
          return {};
        }
        if (db) {
          const { booking, error } = await insertBooking(b);
          if (error || !booking) return { error: error ?? 'Не удалось отправить запрос' };
          setState((s) => ({ ...s, bookings: [booking, ...s.bookings] }));
          return {};
        }
        setState((s) => ({ ...s, bookings: [b, ...s.bookings] }));
        return {};
      },
      setRequestStatus: (id, status) => setState((s) => ({ ...s, requestStatus: { ...s.requestStatus, [id]: status } })),
      updateBookingStatus: (id, status) => {
        if (db && !id.startsWith('test-'))
          void updateBookingDb(id, status).then((err) => {
            if (!err) return;
            // база не дала подтвердить пересекающуюся бронь или отменить начавшуюся поездку — объясняем, а статус вернётся при перезагрузке
            if (/подтверждённая бронь|Даты заняты|Поездка уже началась/.test(err)) window.alert(err);
            void reload();
          });
        updateLocalBooking(id, status);
        if (status === 'cancelled') setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id && !b.cancelledBy ? { ...b, cancelledBy: b.cancelRequestedAt ? 'guest' : 'host' } : b)) }));
      },
      cancelBooking: async (id, action, reason) => {
        const now = new Date().toISOString();
        const before = state.bookings.find((b) => b.id === id);
        const patch: Partial<Booking> =
          action === 'withdraw'
            ? { status: 'cancelled', cancelledBy: 'guest' }
            : action === 'ask'
              ? { cancelRequestedAt: now, cancelReason: reason?.trim().slice(0, 300) || undefined }
              : action === 'accept'
                ? { status: 'cancelled', cancelledBy: 'guest' }
                : { cancelRequestedAt: undefined, cancelReason: undefined };
        setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
        if (!db || id.startsWith('test-')) return null;
        const err = await patchBookingCancelDb(
          id,
          action === 'withdraw' || action === 'accept'
            ? { status: 'cancelled' }
            : action === 'ask'
              ? { cancel_requested_at: now, cancel_reason: patch.cancelReason ?? null }
              : { cancel_requested_at: null, cancel_reason: null },
        );
        if (err) {
          // вернуть как было — база не приняла (например, миграции 035 ещё нет)
          if (before) setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? before : b)) }));
          return /column|schema cache/i.test(err) ? 'Отмена брони скоро заработает — пока договоритесь с хозяином в чате' : err;
        }
        return null;
      },
      setCurrency: (currency) => setState((s) => ({ ...s, currency: (['KGS', 'USD', 'KZT', 'RUB'] as const).includes(currency) ? currency : 'KGS' })),
      listings,
      ready: allReady,
      saveListing,
      removeListing,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, favorites, toggleFavorite, listings, allReady, saveListing, removeListing, db, reload, owner],
  );

  // Модульная валюта api-client должна совпадать с выбранной до отрисовки цен
  setDisplayCurrency(state.currency);
  // Объявления хозяев должны быть видны поиску и страницам объектов до отрисовки
  setLocalListings(listings);

  // key перемонтирует дерево при смене валюты — все цены перерисуются
  return (
    <Ctx.Provider value={value}>
      {/* ready в ключе: один раз перерисовываем всё после загрузки данных из браузера */}
      <Fragment key={`${state.currency}-${allReady}`}>{children}</Fragment>
    </Ctx.Provider>
  );
}

export function useApp(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp вызван вне AppProvider');
  return v;
}
