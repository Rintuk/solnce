'use client';

import { useEffect, useState } from 'react';

/**
 * Погода для календаря бронирования (Open-Meteo, без ключа).
 * Ближайшие 16 дней — прогноз; дальше — «обычно»: средняя дневная температура
 * и самая частая погода в этот день за три прошлых года.
 * Кэш в браузере: прогноз — 3 часа, «обычно» — 30 дней.
 */
export interface DayWeather {
  /** Дневная температура, °C */
  t: number;
  /** Код погоды WMO */
  code: number;
  /** forecast — прогноз, usual — обычно в эти дни (по прошлым годам) */
  kind: 'forecast' | 'usual';
}

type Daily = { time: string[]; weather_code: (number | null)[]; temperature_2m_max: (number | null)[] };

const TZ = 'Asia%2FBishkek';
const FORECAST_TTL = 3 * 3600e3;
const USUAL_TTL = 30 * 864e5;
const ON_KEY = 'solnce-weather-on';

/** Значок погоды по коду WMO */
export function weatherIcon(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '❄️';
  if (code >= 95) return '⛈️';
  if (code >= 51) return '🌧️';
  return '⛅';
}

/** Описание для подсказки и чтения с экрана */
export function weatherLabel(code: number): string {
  if (code === 0) return 'ясно';
  if (code <= 2) return 'малооблачно';
  if (code === 3) return 'облачно';
  if (code === 45 || code === 48) return 'туман';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'снег';
  if (code >= 95) return 'гроза';
  if (code >= 51) return 'дождь';
  return 'переменная облачность';
}

/** Группа погоды — чтобы выбрать «самую частую» за прошлые годы */
function group(code: number): number {
  if (code <= 1) return 0;
  if (code <= 3) return 2;
  if (code === 45 || code === 48) return 45;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 71;
  if (code >= 95) return 95;
  if (code >= 51) return 61;
  return 2;
}

function readCache<T>(key: string, ttl: number): T | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null') as { at: number; data: T } | null;
    return v && Date.now() - v.at < ttl ? v.data : null;
  } catch {
    return null;
  }
}
function writeCache(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* хранилище переполнено — обойдёмся без кэша */
  }
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function loadForecast(lat: number, lng: number): Promise<Record<string, DayWeather>> {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weather_code,temperature_2m_max&timezone=${TZ}&forecast_days=16`);
  if (!r.ok) throw new Error(`forecast ${r.status}`);
  const d = (await r.json()).daily as Daily;
  const out: Record<string, DayWeather> = {};
  d.time.forEach((day, i) => {
    const t = d.temperature_2m_max[i];
    const code = d.weather_code[i];
    if (t != null && code != null) out[day] = { t: Math.round(t), code, kind: 'forecast' };
  });
  return out;
}

/** «Обычно»: по дню года (ММ-ДД) — средняя температура и самая частая погода за 3 года */
async function loadUsual(lat: number, lng: number): Promise<Record<string, { t: number; code: number }>> {
  const end = new Date(Date.now() - 7 * 864e5);
  const start = new Date(end);
  start.setFullYear(start.getFullYear() - 3);
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${iso(start)}&end_date=${iso(end)}&daily=weather_code,temperature_2m_max&timezone=${TZ}`);
  if (!r.ok) throw new Error(`archive ${r.status}`);
  const d = (await r.json()).daily as Daily;
  const acc: Record<string, { sum: number; n: number; codes: Record<number, number> }> = {};
  d.time.forEach((day, i) => {
    const t = d.temperature_2m_max[i];
    const code = d.weather_code[i];
    if (t == null || code == null) return;
    const k = day.slice(5);
    const a = (acc[k] ??= { sum: 0, n: 0, codes: {} });
    a.sum += t;
    a.n += 1;
    const g = group(code);
    a.codes[g] = (a.codes[g] ?? 0) + 1;
  });
  const out: Record<string, { t: number; code: number }> = {};
  for (const [k, a] of Object.entries(acc)) {
    const code = Number(Object.entries(a.codes).sort((x, y) => y[1] - x[1])[0][0]);
    out[k] = { t: Math.round(a.sum / a.n), code };
  }
  return out;
}

/** Показывать ли погоду (выбор запоминаем; по умолчанию — да) */
export function useWeatherToggle(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(ON_KEY) === '0') setOn(false);
    } catch {
      /* без хранилища */
    }
  }, []);
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(ON_KEY, v ? '1' : '0');
    } catch {
      /* без хранилища */
    }
  };
  return [on, set];
}

/** Погода по датам для места (координаты округляем — объект в районе) */
export function useWeather(lat: number | undefined, lng: number | undefined, enabled: boolean) {
  const [forecast, setForecast] = useState<Record<string, DayWeather>>({});
  const [usual, setUsual] = useState<Record<string, { t: number; code: number }>>({});
  const [failed, setFailed] = useState(false);
  const la = lat == null ? null : Math.round(lat * 10) / 10;
  const ln = lng == null ? null : Math.round(lng * 10) / 10;

  useEffect(() => {
    if (!enabled || la == null || ln == null) return;
    let alive = true;
    const place = `${la},${ln}`;
    const fKey = `solnce-weather-f:${place}`;
    const uKey = `solnce-weather-u:${place}`;
    const f = readCache<Record<string, DayWeather>>(fKey, FORECAST_TTL);
    const u = readCache<Record<string, { t: number; code: number }>>(uKey, USUAL_TTL);
    if (f) setForecast(f);
    if (u) setUsual(u);
    if (!f)
      loadForecast(la, ln)
        .then((x) => {
          writeCache(fKey, x);
          if (alive) setForecast(x);
        })
        .catch(() => alive && setFailed(true));
    if (!u)
      loadUsual(la, ln)
        .then((x) => {
          writeCache(uKey, x);
          if (alive) setUsual(x);
        })
        .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [enabled, la, ln]);

  const get = (day: string): DayWeather | undefined => {
    const fc = forecast[day];
    if (fc) return fc;
    const us = usual[day.slice(5)];
    return us ? { ...us, kind: 'usual' } : undefined;
  };
  return { get, failed: failed && !Object.keys(forecast).length && !Object.keys(usual).length };
}
