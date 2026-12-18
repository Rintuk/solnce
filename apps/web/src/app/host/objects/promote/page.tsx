'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type ReactNode } from 'react';
import type { FrameId } from '@solnce/types';
import { formatNumber, plural } from '@solnce/api-client';
import { HostShell } from '@/components/host/HostShell';
import { PropertyCard } from '@/components/PropertyCard';
import { Kapi } from '@/components/kapi/Kapi';
import { FRAMES, FRAMES_ON, frameStyle } from '@/lib/frames';
import { useOwnListings } from '@/lib/useOwnListings';
import { routes } from '@/lib/routes';

/** Продвижение объекта: /host/objects/promote?id=… — все платные способы в одном месте */
export default function PromotePage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted">Загружаем…</p>}>
      <Promote />
    </Suspense>
  );
}

const FRAME_IDS = Object.keys(FRAMES) as FrameId[];

function Soon() {
  return <span className="shrink-0 rounded-full bg-sand-soft px-2.5 py-1 text-xs font-semibold text-ink">Скоро</span>;
}

function Option({ title, text, extra, children }: { title: string; text: string; extra?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-card bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-sm leading-snug text-muted">{text}</p>
          {extra}
        </div>
        <Soon />
      </div>
      {children}
    </div>
  );
}

function Promote() {
  const id = useSearchParams().get('id') ?? '';
  const { items, ready } = useOwnListings();
  const item = items.find((i) => i.id === id);
  const [frame, setFrame] = useState<FrameId | null>(null);

  if (!ready) return <HostShell bare><p className="py-20 text-center text-muted">Загружаем…</p></HostShell>;
  if (!item || item.status === 'draft')
    return (
      <HostShell title="Продвинуть" showTitle>
        <div className="mt-10 flex flex-col items-center text-center">
          <Kapi pose="happy" height={120} />
          <p className="mt-3 font-semibold">{item ? 'Сначала опубликуйте объявление' : 'Объявление не найдено'}</p>
          <Link href="/host/objects" className="mt-4 font-semibold text-teal-text underline underline-offset-4">К моим объектам</Link>
        </div>
      </HostShell>
    );

  const p = item.property;
  const shown = frame ?? p.frame ?? 'lake';
  return (
    <HostShell title="Продвинуть" showTitle>
      <Link href="/host/objects" className="mt-2 inline-block text-sm font-semibold text-teal-text underline underline-offset-4">← Мои объекты</Link>
      <p className="mt-2 text-muted">
        {p.title || 'Без названия'} — как сделать, чтобы его заметили больше гостей.
      </p>

      <div className="mt-4 rounded-card bg-teal-soft p-4 text-sm leading-snug">
        {FRAMES_ON ? 'Сейчас всё в стадии запуска: способы ниже скоро заработают. Пока можно примерить рамку — так объявление будет выглядеть в ленте.' : 'Сейчас всё в стадии запуска: способы ниже скоро заработают.'}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Option
            title="Поднять в ленте"
            text="Объявление сразу окажется наверху главной, потом постепенно уйдёт вниз. Разово."
            extra={<p className="mt-1 text-sm font-medium text-teal-text">Можно оплатить баллами</p>}
          />

          {FRAMES_ON && (
          <Option title="Рамка с узором" text="Яркая рамка и надпись «Спецпредложение!» — карточку видно издалека.">
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Узор рамки">
              {FRAME_IDS.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={shown === f}
                  onClick={() => setFrame(f)}
                  className={`flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition ${shown === f ? 'border-ink bg-ink text-[#fff] dark:border-[#fff]' : 'border-line bg-white hover:bg-cream'}`}
                >
                  <span aria-hidden className="h-4 w-4 rounded-full ring-1 ring-black/10" style={frameStyle(f)} />
                  {FRAMES[f].label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">Срок: 7 дней · 14 дней · 30 дней</p>
            {/* на телефоне превью сразу под узорами, на компьютере — справа */}
            <div className="pointer-events-none mx-auto mt-4 max-w-sm pb-3 lg:hidden">
              <PropertyCard property={{ ...p, frame: shown }} />
            </div>
          </Option>
          )}

          <p className="pt-2 font-display text-lg font-bold">Другие способы</p>
          <Option title="ТОП в поиске" text="Объявление показывается первым, когда гости ищут жильё в вашем месте." />
          <Option title="Есть свободные даты" text="Отметьте свободные дни — гости, которые ищут жильё рядом на эти даты, получат уведомление." />
          <Option title="Пост в Instagram @uplace.kg" text="Расскажем о вашем месте в нашем Instagram с фото и ссылкой на объявление." />
          <Option title="До 20 фото" text="Бесплатно — 5 фото. В «Хозяин Профи» — до 20: все комнаты, двор, вид. Если подписка закончится, фото не пропадут." />
          <Option title="Проверено лично" text="Приедем, сверим фото и условия — на карточке появится отметка." />
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          {FRAMES_ON && (
            <>
              <p className="mb-3 hidden text-sm font-semibold text-muted lg:block">Так увидят гости</p>
              <div className="pointer-events-none mx-auto hidden max-w-sm pb-3 lg:block">
                <PropertyCard property={{ ...p, frame: shown }} />
              </div>
            </>
          )}
          <div className="mt-4 rounded-card bg-white p-4 text-sm shadow-soft">
            <p className="font-semibold">Сейчас у объявления</p>
            <p className="mt-1 text-muted">
              {formatNumber(item.views)} {plural(item.views, ['просмотр', 'просмотра', 'просмотров'])} · {item.requests} {plural(item.requests, ['запрос', 'запроса', 'запросов'])}
            </p>
            <p className="mt-1 text-muted">Когда продвижение заработает, здесь будет видно, сколько оно принесло.</p>
          </div>
          <p className="mt-4 text-sm text-muted">
            Часть способов войдёт в подписку «Хозяин Профи» — подробности появятся к запуску.{' '}
            <Link href={routes.object(id)} className="font-semibold text-teal-text underline underline-offset-4">К объекту</Link>
          </p>
        </div>
      </div>
    </HostShell>
  );
}
