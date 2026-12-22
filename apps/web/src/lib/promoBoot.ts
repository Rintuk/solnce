/** Ключ: гость уже видел промо к открытию — второй раз не показываем */
export const PROMO_SEEN_KEY = 'uplace-promo-open';
/** Ключ: этому аккаунту промо показываем при каждом заходе (для проверки) */
export const PROMO_ALWAYS_KEY = 'uplace-promo-always';
/** Ключ сессии: в этом заходе промо уже открывали (или нажали «Пропустить») */
export const PROMO_SESSION_KEY = 'uplace-promo-session';

/** Показ всем новым гостям (один раз на устройстве): выключен с 22.12.2026 — новый человек сразу видит объявления.
 *  Промо открывается только по рекламным ссылкам: /otkrytie/ и адреса promo-*.solnce.pages.dev */
export const PROMO_FOR_NEW_GUESTS = false;

/** ВРЕМЕННО, для проверки: этим аккаунтам промо показывается при каждом заходе на сайт */
const PROMO_ALWAYS_NAMES = ['renat b'];
export const promoAlwaysFor = (fullName: string | null | undefined) => PROMO_ALWAYS_NAMES.includes((fullName ?? '').trim().toLowerCase());

/**
 * Перекидывает с главной (и со страницы входа) на промо (/otkrytie) до отрисовки — главная не мелькает.
 * 1) аккаунт из списка «всегда» — при каждом новом заходе (раз за сессию);
 * 2) новый гость — один раз (если включено PROMO_FOR_NEW_GUESTS). Не показываем тем, кто уже видел,
 *    кто входил (подсказка роли, сессия Supabase, демо), ссылкам с параметрами и роботам.
 */
export const PROMO_BOOT = `try{var s=localStorage,p=location.pathname;if((p==='/'||p==='/login/'||p==='/login')&&!location.search&&!location.hash&&!/bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|telegram|whatsapp|vkshare/i.test(navigator.userAgent)){var always=s.getItem('${PROMO_ALWAYS_KEY}')&&!sessionStorage.getItem('${PROMO_SESSION_KEY}');var fresh=${PROMO_FOR_NEW_GUESTS}&&!s.getItem('${PROMO_SEEN_KEY}')&&!s.getItem('uplace-role-hint')&&!s.getItem('solnce-demo-profile')&&!Object.keys(s).some(function(k){return k.indexOf('sb-')===0});if(always||fresh){document.documentElement.style.visibility='hidden';location.replace('/otkrytie/')}}}catch(e){}`;
