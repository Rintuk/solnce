/**
 * Адреса страниц и файлов.
 * Объявления, брони и чаты открываются по ?id=… — так сайт работает и как статический
 * (GitHub Pages, без сервера), где адреса вида /property/<id> нельзя заранее собрать
 * для объявлений, созданных хозяевами в браузере.
 */

/** Подпапка сайта: на GitHub Pages — /<репозиторий>, локально — пусто */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** Файл из public/ с учётом подпапки (next/image и <img> её сами не добавляют) */
export const asset = (path: string) => `${BASE_PATH}${path}`;

/** Путь из location.pathname без подпапки — для ?next= и router.push */
export function stripBase(path: string): string {
  return BASE_PATH && path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length) || '/' : path;
}

const q = (v: string) => encodeURIComponent(v);

export const routes = {
  /** Страница объявления */
  property: (id: string) => `/property?id=${q(id)}`,
  /** Запрос на бронь; extra — даты и гости (уже собранная строка параметров) */
  booking: (id: string, extra = '') => `/booking?id=${q(id)}${extra ? `&${extra}` : ''}`,
  /** Чат; from — объявление, с которого пришли (кнопка «назад») */
  chat: (conversationId: string, from?: string) => `/messages?c=${q(conversationId)}${from ? `&from=${q(from)}` : ''}`,
  /** Управление объектом хозяина */
  object: (id: string) => `/host/objects/manage?id=${q(id)}`,
  /** Редактор объявления, шаг */
  edit: (id: string, step?: string) => `/host/objects/edit?id=${q(id)}${step ? `&step=${q(step)}` : ''}`,
};

/** Путь без завершающего «/» (статическая сборка отдаёт адреса вида /login/) */
export function cleanPath(path: string | null): string {
  const p = path ?? '/';
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p;
}
