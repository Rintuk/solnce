/**
 * Cloudflare Pages Function: GET /api/fx → { usd: 87.45, date: "12.12.2026", source: "nbkr" }
 * Официальный курс Нацбанка КР (сомов за $1). Браузер не может читать nbkr.kg напрямую (нет CORS),
 * поэтому курс забирает эта функция. Ответ Нацбанка кэшируется на краю Cloudflare на 6 часов.
 * Локально (next start) функции нет — сайт берёт последний сохранённый курс (lib/fx.ts).
 */
const NBKR = 'https://www.nbkr.kg/XML/daily.xml';

export const onRequestGet = async (): Promise<Response> => {
  try {
    const res = await fetch(NBKR, { cf: { cacheTtl: 21600, cacheEverything: true } } as RequestInit);
    if (!res.ok) throw new Error(`nbkr ${res.status}`);
    const xml = await res.text();
    const m = xml.match(/ISOCode="USD">[\s\S]*?<Nominal>(\d+)<\/Nominal>[\s\S]*?<Value>([\d.,]+)<\/Value>/);
    const date = xml.match(/Date="([\d.]+)"/)?.[1] ?? null;
    if (!m) throw new Error('usd not found');
    const usd = Number(m[2].replace(',', '.')) / Number(m[1]);
    if (!(usd > 20 && usd < 500)) throw new Error('bad rate');
    return new Response(JSON.stringify({ usd: Math.round(usd * 100) / 100, date, source: 'nbkr' }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
};
