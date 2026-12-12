/**
 * Cloudflare Pages Function: GET /api/fx →
 *   { usd: 87.45, rates: { USD: 87.45, EUR: 94.74, CNY: 13.10, KZT: 0.1864, RUB: 1.0634 }, date: "12.12.2026", source: "nbkr" }
 * Официальные курсы Нацбанка КР — сомов за 1 единицу валюты. Браузер не может читать nbkr.kg напрямую (нет CORS),
 * поэтому курсы забирает эта функция. Ответ Нацбанка кэшируется на краю Cloudflare на 6 часов.
 * Лежит в корне репозитория: Cloudflare Pages ищет папку functions/ там. Локально (next start) функции нет — сайт берёт последние сохранённые курсы (apps/web/src/lib/fx.ts).
 */
const NBKR = 'https://www.nbkr.kg/XML/daily.xml';
const CODES = ['USD', 'EUR', 'CNY', 'KZT', 'RUB'] as const;

export const onRequestGet = async (): Promise<Response> => {
  try {
    const res = await fetch(NBKR, { cf: { cacheTtl: 21600, cacheEverything: true } } as RequestInit);
    if (!res.ok) throw new Error(`nbkr ${res.status}`);
    const xml = await res.text();
    const date = xml.match(/Date="([\d.]+)"/)?.[1] ?? null;
    const rates: Record<string, number> = {};
    for (const code of CODES) {
      const m = xml.match(new RegExp(`ISOCode="${code}">[\\s\\S]*?<Nominal>(\\d+)</Nominal>[\\s\\S]*?<Value>([\\d.,]+)</Value>`));
      if (!m) continue;
      const v = Number(m[2].replace(',', '.')) / Number(m[1]);
      if (v > 0) rates[code] = Math.round(v * 10000) / 10000;
    }
    const usd = rates.USD;
    if (!(usd > 20 && usd < 500)) throw new Error('bad usd rate');
    return new Response(JSON.stringify({ usd: Math.round(usd * 100) / 100, rates, date, source: 'nbkr' }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
};
