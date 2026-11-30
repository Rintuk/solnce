'use client';

import { sb } from '@/lib/db';

const SIZE = 512;

/** Фото с телефона → квадрат 512×512 по центру (для кружка), JPEG */
async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext('2d')!.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
  bitmap.close?.();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Не удалось обработать фото'))), 'image/jpeg', 0.85));
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

/**
 * Загрузить фото профиля. Возвращает адрес для profiles.avatar_url.
 * Боевая версия — Storage avatars/<id>/…, старые фото этой папки удаляются. Демо — картинка прямо в профиле браузера.
 */
export async function uploadAvatar(file: File, userId: string): Promise<{ url?: string; error?: string }> {
  if (!file.type.startsWith('image/')) return { error: 'Выберите фото (JPEG, PNG или WebP)' };
  if (file.size > 25 * 1024 * 1024) return { error: 'Фото слишком большое' };
  let blob: Blob;
  try {
    blob = await squareJpeg(file);
  } catch {
    return { error: 'Не удалось открыть фото — попробуйте другое' };
  }
  const c = sb();
  if (!c) return { url: await blobToDataUrl(blob) };
  const { data: old } = await c.storage.from('avatars').list(userId, { limit: 100 });
  const path = `${userId}/${Date.now().toString(36)}.jpg`;
  const { error } = await c.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
  if (error) return { error: 'Не удалось загрузить фото. Попробуйте ещё раз' };
  const stale = (old ?? []).map((f) => `${userId}/${f.name}`);
  if (stale.length) await c.storage.from('avatars').remove(stale).catch(() => undefined);
  return { url: c.storage.from('avatars').getPublicUrl(path).data.publicUrl };
}

/** Убрать своё фото из хранилища (при удалении аватара) */
export async function removeAvatarFiles(userId: string): Promise<void> {
  const c = sb();
  if (!c) return;
  const { data } = await c.storage.from('avatars').list(userId, { limit: 100 });
  const paths = (data ?? []).map((f) => `${userId}/${f.name}`);
  if (paths.length) await c.storage.from('avatars').remove(paths).catch(() => undefined);
}
