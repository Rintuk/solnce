'use client';

/**
 * Фото объявлений, пока Supabase не подключён: хранятся в IndexedDB браузера
 * (localStorage для картинок мал — около 5 МБ). В объявлении фото записывается
 * ссылкой вида «idb:<id>». После подключения Supabase фото поедут в Storage,
 * а в объявлении останется обычный https-адрес.
 */
import { dbOn, removeImage, uploadImage } from './db';

const DB = 'solnce-photos';
const STORE = 'photos';
export const IDB_PREFIX = 'idb:';
/** Длинная сторона после сжатия, px */
const MAX_SIDE = 1600;
/** Ограничения на загрузку */
export const PHOTO_LIMITS = { maxFiles: 20, maxBytes: 15 * 1024 * 1024 };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = run(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Сжимаем фото с телефона (часто 4–12 МБ) до JPEG ~200–400 КБ */
export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('jpeg'))), 'image/jpeg', 0.82));
}

/** Сохранить фото: в боевой версии — в Storage (https-адрес), в демо — в браузер («idb:…») */
export async function savePhoto(blob: Blob, bucket: 'listing-photos' | 'ads' = 'listing-photos'): Promise<string> {
  if (dbOn()) return uploadImage(blob, bucket);
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await tx('readwrite', (s) => s.put(blob, id));
  return IDB_PREFIX + id;
}

export async function deletePhoto(ref: string): Promise<void> {
  if (ref.startsWith('http') && dbOn()) return removeImage(ref).catch(() => undefined);
  if (!ref.startsWith(IDB_PREFIX)) return;
  urlCache.delete(ref);
  await tx('readwrite', (s) => s.delete(ref.slice(IDB_PREFIX.length))).catch(() => undefined);
}

const urlCache = new Map<string, string>();

/** Адрес для <img>: обычные ссылки — как есть, «idb:…» — object URL из IndexedDB */
export async function photoUrl(ref: string): Promise<string | null> {
  if (!ref.startsWith(IDB_PREFIX)) return ref;
  const cached = urlCache.get(ref);
  if (cached) return cached;
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(ref.slice(IDB_PREFIX.length)) as IDBRequest<Blob | undefined>).catch(() => undefined);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(ref, url);
  return url;
}
