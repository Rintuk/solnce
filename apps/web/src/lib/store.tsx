'use client';

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Booking, BookingStatus, Currency, HostListing } from '@solnce/types';
import { setDisplayCurrency, setLocalListings } from '@solnce/api-client';
import { useAuth } from '@/lib/auth';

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
  addBooking: (b: Booking) => void;
  /** Хозяин подтверждает или отменяет бронь после договорённости в чате */
  updateBookingStatus: (id: string, status: Booking['status']) => void;
  /** Подтвердить или отменить тестовый запрос на панели хозяина */
  setRequestStatus: (id: string, status: BookingStatus) => void;
  setCurrency: (c: Currency) => void;
  /** Объявления хозяев, созданные/изменённые в этом браузере (до подключения Supabase) */
  listings: HostListing[];
  /** Данные из браузера загружены (до этого новые объявления ещё неизвестны) */
  ready: boolean;
  saveListing: (l: HostListing) => void;
  removeListing: (id: string) => void;
}

const KEY = 'solnce-state-v2';
const LISTINGS_KEY = 'solnce-listings-v1';
/** Избранное по аккаунтам: id пользователя → id объектов */
const FAVORITES_KEY = 'solnce-favorites-v1';
const initial: AppState = { bookings: [], requestStatus: {}, currency: 'KGS' };
const NO_FAVORITES: string[] = [];

const Ctx = createContext<AppStore | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initial);
  const [ready, setReady] = useState(false);
  const [listings, setListings] = useState<HostListing[]>([]);
  const [favByUser, setFavByUser] = useState<Record<string, string[]>>({});
  /** Старое общее избранное (до привязки к аккаунту) — отдадим первому, кто войдёт */
  const [legacyFav, setLegacyFav] = useState<string[] | null>(null);
  const { signedIn, user, profile } = useAuth();
  const owner = signedIn ? (user?.id ?? profile?.id ?? null) : null;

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
      const rawL = localStorage.getItem(LISTINGS_KEY);
      if (rawL) setListings(JSON.parse(rawL));
    } catch {
      /* хранилище недоступно — работаем без него */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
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
    if (!ready) return;
    try {
      localStorage.setItem(LISTINGS_KEY, JSON.stringify(listings));
    } catch {
      /* хранилище переполнено — объявления останутся до перезагрузки */
    }
  }, [listings, ready]);

  const favorites = (owner && favByUser[owner]) || NO_FAVORITES;
  const toggleFavorite = useCallback(
    (id: string) => {
      if (!owner) return; // без входа избранного нет — кнопка ведёт на вход
      setFavByUser((m) => {
        const list = m[owner] ?? [];
        return { ...m, [owner]: list.includes(id) ? list.filter((f) => f !== id) : [...list, id] };
      });
    },
    [owner],
  );

  // Стабильные функции: иначе каждое сохранение создавало бы новую функцию,
  // и подписанные на неё эффекты (автосохранение редактора) срабатывали бы по кругу
  const saveListing = useCallback(
    (l: HostListing) => setListings((list) => (list.some((x) => x.id === l.id) ? list.map((x) => (x.id === l.id ? l : x)) : [l, ...list])),
    [],
  );
  const removeListing = useCallback((id: string) => setListings((list) => list.filter((x) => x.id !== id)), []);

  const value = useMemo<AppStore>(
    () => ({
      ...state,
      favorites,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite,
      addBooking: (b) => setState((s) => ({ ...s, bookings: [b, ...s.bookings] })),
      setRequestStatus: (id, status) => setState((s) => ({ ...s, requestStatus: { ...s.requestStatus, [id]: status } })),
      updateBookingStatus: (id, status) => setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) })),
      setCurrency: (currency) => setState((s) => ({ ...s, currency: currency === 'USD' ? 'USD' : 'KGS' })),
      listings,
      ready,
      saveListing,
      removeListing,
    }),
    [state, favorites, toggleFavorite, listings, ready, saveListing, removeListing],
  );

  // Модульная валюта api-client должна совпадать с выбранной до отрисовки цен
  setDisplayCurrency(state.currency);
  // Объявления хозяев должны быть видны поиску и страницам объектов до отрисовки
  setLocalListings(listings);

  // key перемонтирует дерево при смене валюты — все цены перерисуются
  return (
    <Ctx.Provider value={value}>
      {/* ready в ключе: один раз перерисовываем всё после загрузки данных из браузера */}
      <Fragment key={`${state.currency}-${ready}`}>{children}</Fragment>
    </Ctx.Provider>
  );
}

export function useApp(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp вызван вне AppProvider');
  return v;
}
