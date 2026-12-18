/** Ключ: гость уже видел промо к открытию — второй раз не показываем */
export const PROMO_SEEN_KEY = 'uplace-promo-open';

/**
 * Новый гость при первом заходе на главную сразу попадает на промо (/otkrytie).
 * Скрипт стоит в <head> и срабатывает до отрисовки — главная не мелькает.
 * Не показываем: тем, кто уже видел; кто входил (подсказка роли, сессия Supabase, демо);
 * ссылкам с параметрами (поиск, радар, купоны) и роботам (поисковики, превью ссылок).
 */
export const PROMO_BOOT = `try{var s=localStorage,p=location.pathname;if(p==='/'&&!location.search&&!location.hash&&!s.getItem('${PROMO_SEEN_KEY}')&&!s.getItem('uplace-role-hint')&&!s.getItem('solnce-demo-profile')&&!Object.keys(s).some(function(k){return k.indexOf('sb-')===0})&&!/bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|telegram|whatsapp|vkshare/i.test(navigator.userAgent)){document.documentElement.style.visibility='hidden';location.replace('/otkrytie/')}}catch(e){}`;
