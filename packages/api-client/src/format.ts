/** Форматирование и даты — общие для веба и мобильного приложения */
import type { Currency } from "@solnce/types";

/**
 * Курсы — официальные, Нацбанка КР: сколько сомов за 1 единицу валюты.
 * Здесь — запасные значения (НБКР на 12.12.2026); на сайте их заменяют свежие (apps/web/src/lib/fx.ts → /api/fx).
 * EUR и CNY не выбираются для цен — только для таблички курсов.
 */
export type RateCode = "USD" | "EUR" | "CNY" | "KZT" | "RUB";
export const KGS_PER: Record<RateCode, number> = { USD: 87.45, EUR: 94.7433, CNY: 13.0953, KZT: 0.1864, RUB: 1.0634 };
/** Сомов за 1 $ (для старого кода и подсказок хозяину) */
export let KGS_PER_USD = KGS_PER.USD;

/** Допустимые границы курса — защита от мусора в ответе */
const RATE_RANGE: Record<RateCode, [number, number]> = { USD: [20, 500], EUR: [20, 600], CNY: [2, 80], KZT: [0.02, 2], RUB: [0.2, 10] };
export function rateOk(code: RateCode, v: unknown): v is number {
  return typeof v === "number" && v > RATE_RANGE[code][0] && v < RATE_RANGE[code][1];
}

/** Обновить курсы (сайт вызывает при загрузке свежих курсов НБКР) */
export function setRates(r: Partial<Record<RateCode, number>>): void {
  for (const k of Object.keys(KGS_PER) as RateCode[]) if (rateOk(k, r[k])) KGS_PER[k] = r[k] as number;
  KGS_PER_USD = KGS_PER.USD;
}
export function setKgsPerUsd(v: number): void {
  setRates({ USD: v });
}

/** Валюты цен: символ после или перед числом */
export const CURRENCY_INFO: Record<Currency, { name: string; short: string; symbol: string; pin: string }> = {
  KGS: { name: "Кыргызский сом", short: "сом", symbol: "с", pin: "с" },
  USD: { name: "Доллар США", short: "доллар", symbol: "$", pin: "$" },
  KZT: { name: "Казахстанский тенге", short: "тенге", symbol: "₸", pin: "₸" },
  RUB: { name: "Российский рубль", short: "рубль", symbol: "₽", pin: "₽" },
};

/** Сомы → выбранная валюта (округлено до целого) */
export function convert(kgs: number, currency: Currency): number {
  if (currency === "KGS") return Math.round(kgs);
  const v = kgs / KGS_PER[currency];
  // цена в чужой валюте примерная — круглые числа читаются легче
  const step = currency === "KZT" ? 100 : currency === "RUB" ? 10 : 1;
  return Math.round(v / step) * step;
}

/** Валюта отображения, выбранная пользователем в профиле (по умолчанию сом) */
let displayCurrency: Currency = "KGS";

export function setDisplayCurrency(c: Currency): void {
  displayCurrency = c;
}

export function getDisplayCurrency(): Currency {
  return displayCurrency;
}

function group(n: number): string {
  return Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Цена хранится в сомах. 26000 → «26 000 сом», «$297», «139 500 ₸», «24 450 ₽» (неразрывные пробелы) */
export function formatPrice(kgs: number, currency: Currency = displayCurrency): string {
  const v = convert(kgs, currency);
  const sign = v < 0 ? "−" : "";
  if (currency === "USD") return sign + "$" + group(v);
  if (currency === "KGS") return sign + group(v) + " сом";
  return sign + group(v) + "\u00a0" + CURRENCY_INFO[currency].symbol;
}

/** Ценник на карте: «15 000 с», «$171», «80 500 ₸» — коротко, как у конкурентов */
export function formatPricePin(kgs: number, currency: Currency = displayCurrency): string {
  if (currency === "KGS") {
    const rounded = Math.round(kgs);
    return (rounded < 0 ? "−" : "") + group(rounded) + "\u00a0с";
  }
  return formatPrice(kgs, currency);
}

/** Коротко для тесных мест (календарь): «26к» / «4,5к», «$297», «140к₸» */
export function formatPriceShort(kgs: number, currency: Currency = displayCurrency): string {
  if (currency === "USD") return "$" + convert(kgs, "USD");
  const k = convert(kgs, currency) / 1000;
  const n = k >= 10 ? String(Math.round(k)) : k.toFixed(1).replace(".", ",").replace(",0", "");
  return n + "к" + (currency === "KGS" ? "" : CURRENCY_INFO[currency].symbol);
}

/** Число с разделителями без валюты */
export function formatNumber(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** plural(3, ['ночь', 'ночи', 'ночей']) → «ночи» */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

export const MONTHS_GENITIVE = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_NOMINATIVE = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** Date → 'YYYY-MM-DD' в локальном времени */
export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + days);
  return r;
}

export function startOfToday(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86_400_000);
}

/** '2026-12-12' → «12 дек» */
export function formatShortDate(iso: string): string {
  const d = fromISODate(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Диапазон дат: «12–18 декабря» или «28 ноября – 3 декабря» */
export function formatRange(checkIn: string, checkOut: string): string {
  const a = fromISODate(checkIn);
  const b = fromISODate(checkOut);
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} ${MONTHS_GENITIVE[b.getMonth()]}`;
  return `${a.getDate()} ${MONTHS_GENITIVE[a.getMonth()]} – ${b.getDate()} ${MONTHS_GENITIVE[b.getMonth()]}`;
}

/** Сетка месяца для календаря: недели с понедельника, null — пустые клетки */
export function monthGrid(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array(lead).fill(null);
  for (let i = 1; i <= days; i++) cells.push(new Date(year, month, i));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function formatDistance(m: number): string {
  if (m === 0) return 'на берегу';
  if (m < 1000) return `${m} м до пляжа`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} км до пляжа`;
}

/** 300 м · 1,5 км · 12 км */
export function formatMeters(m: number): string {
  if (m < 1000) return `${m} м`;
  const km = m / 1000;
  return `${(km >= 10 || Number.isInteger(km) ? Math.round(km).toString() : km.toFixed(1).replace('.', ','))} км`;
}

/** Расстояние для карточки: у озера — до пляжа, иначе — до ориентира хозяина («2 км до центра») */
export function placeDistance(p: { beachDistanceM: number; landmark?: string; landmarkM?: number }): string {
  if (p.landmark && p.landmarkM != null) return `${formatMeters(p.landmarkM)} до ${p.landmark}`;
  return formatDistance(p.beachDistanceM);
}

/** Гости одним числом: взрослых и детей не делим (решение 9 декабря 2026); старые брони с детьми — в сумме */
export function guestsLabel(adults: number, children = 0, pets = 0): string {
  const n = adults + children;
  const parts = [`${n} ${plural(n, ['гость', 'гостя', 'гостей'])}`];
  if (pets) parts.push(`${pets} ${plural(pets, ['питомец', 'питомца', 'питомцев'])}`);
  return parts.join(', ');
}
