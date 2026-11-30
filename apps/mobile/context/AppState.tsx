import { currentUser, setDisplayCurrency } from '@solnce/api-client';
import type { Booking, BookingStatus, Currency, ExperienceId, Message, Role, SearchFilters, UserProfile } from '@solnce/types';
import * as Haptics from 'expo-haptics';
import { createContext, Fragment, use, useCallback, useMemo, useState, type ReactNode } from 'react';

export type CreatedBooking = Booking & {
  experienceIds: ExperienceId[];
  createdAt: number;
};

export type { Currency };

export const DEFAULT_FILTERS: SearchFilters = {
  query: '',
  category: null,
  priceMin: undefined,
  priceMax: undefined,
  types: [],
  amenities: [],
  freeCancellation: false,
};

type AppState = {
  /* Пользователь */
  user: UserProfile;
  loggedIn: boolean;
  logIn: () => void;
  logOut: () => void;
  welcomeDismissed: boolean;
  dismissWelcome: () => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;

  /* Роль */
  role: Role;
  setRole: (r: Role) => void;

  /* Избранное */
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;

  /* Фильтры поиска (общие для поиска и шторки фильтров) */
  filters: SearchFilters;
  setFilters: (f: SearchFilters | ((prev: SearchFilters) => SearchFilters)) => void;
  resetFilters: () => void;
  activeFilterCount: number;

  /* Брони, созданные в приложении */
  bookings: CreatedBooking[];
  addBooking: (b: Omit<CreatedBooking, 'id' | 'createdAt' | 'status' | 'guestName'>) => CreatedBooking;
  /** Хозяин подтверждает или отменяет запрос (общий стейт — гость видит статус в «Поездках») */
  updateBookingStatus: (id: string, status: BookingStatus) => void;

  /* Сообщения, отправленные локально (по id диалога) */
  sentMessages: Record<string, Message[]>;
  addMessage: (conversationId: string, m: Message) => void;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [currency, setCurrencyState] = useState<Currency>(() => {
    setDisplayCurrency(currentUser.currency);
    return currentUser.currency;
  });
  /** Смена валюты: модульная переменная форматтера + перемонтирование дерева, чтобы цены перерисовались */
  const setCurrency = useCallback((c: Currency) => {
    setDisplayCurrency(c);
    setCurrencyState(c);
  }, []);
  const [role, setRole] = useState<Role>('guest');
  const [favorites, setFavorites] = useState<string[]>(['cabana-ana']);
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [bookings, setBookings] = useState<CreatedBooking[]>([]);
  const [sentMessages, setSentMessages] = useState<Record<string, Message[]>>({});

  const toggleFavorite = useCallback((id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  }, []);

  const addBooking = useCallback<AppState['addBooking']>((b) => {
    const created: CreatedBooking = { ...b, id: `b${Date.now()}`, createdAt: Date.now(), guestName: currentUser.name, status: 'pending' };
    setBookings((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateBookingStatus = useCallback((id: string, status: BookingStatus) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
  }, []);

  const addMessage = useCallback((conversationId: string, m: Message) => {
    setSentMessages((prev) => ({ ...prev, [conversationId]: [...(prev[conversationId] ?? []), m] }));
  }, []);

  const value = useMemo<AppState>(() => {
    const activeFilterCount =
      (filters.priceMin != null || filters.priceMax != null ? 1 : 0) +
      (filters.types?.length ?? 0) +
      (filters.amenities?.length ?? 0) +
      (filters.freeCancellation ? 1 : 0);
    return {
      user: { ...currentUser, currency },
      loggedIn,
      logIn: () => {
        setLoggedIn(true);
        setWelcomeDismissed(true);
      },
      logOut: () => setLoggedIn(false),
      welcomeDismissed,
      dismissWelcome: () => setWelcomeDismissed(true),
      currency,
      setCurrency,
      role,
      setRole,
      favorites,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite,
      filters,
      setFilters,
      resetFilters: () => setFilters((f) => ({ ...DEFAULT_FILTERS, query: f.query, category: f.category })),
      activeFilterCount,
      bookings,
      addBooking,
      updateBookingStatus,
      sentMessages,
      addMessage,
    };
  }, [loggedIn, welcomeDismissed, currency, setCurrency, role, favorites, toggleFavorite, filters, bookings, addBooking, updateBookingStatus, sentMessages, addMessage]);

  return (
    <Ctx value={value}>
      <Fragment key={currency}>{children}</Fragment>
    </Ctx>
  );
}

export function useApp(): AppState {
  const v = use(Ctx);
  if (!v) throw new Error('useApp должен вызываться внутри AppStateProvider');
  return v;
}
