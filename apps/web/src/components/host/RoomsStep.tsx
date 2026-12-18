'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BedKind, DormGender, HostListing, RoomBath, RoomClosure, RoomFeatureId, RoomMeals, RoomType } from '@solnce/types';
import { BATH_LABEL, BED_KINDS, ROOM_FEATURE_GROUPS, ROOM_FEATURES, beddingTotal, formatPrice, formatRange, roomFeatures, toISODate, unitsLabel } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Stepper } from '@/components/Stepper';
import { hintsFor } from '@/lib/typeHints';
import { PHOTO_LIMITS, compressImage, deletePhoto, savePhoto } from '@/lib/photos';
import { DORM_LABEL, LIMITS, MEALS_LABEL, newRoom, roomIssues } from '@/lib/listings';

type Props = { l: HostListing; update: (p: Partial<HostListing>) => void };

const inputCls = 'mt-2 h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-teal';
const money = (v: string, max: number) => Math.min(max, Number(v.replace(/\D/g, '')) || 0);

function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block font-semibold">
        {label}
        {note && <span className="ml-1 font-normal text-muted">{note}</span>}
      </span>
      {children}
    </label>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {(Object.keys(options) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`h-10 rounded-full border-2 px-4 text-sm font-semibold transition ${value === k ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
        >
          {options[k]}
        </button>
      ))}
    </div>
  );
}

/** Шаг «Номера»: категории номеров (или мест в хостеле) с количеством и ценой */
export function RoomsStep({ l, update }: Props) {
  const rooms = l.rooms ?? [];
  const [open, setOpen] = useState<string | null>(rooms.length === 1 ? rooms[0].id : null);
  const set = (next: RoomType[]) => update({ rooms: next });
  const patch = (id: string, p: Partial<RoomType>) => set(rooms.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const add = () => {
    const r = newRoom(l.type);
    set([...rooms, r]);
    setOpen(r.id);
  };
  const remove = (id: string) => {
    const gone = rooms.find((r) => r.id === id);
    set(rooms.filter((r) => r.id !== id));
    // свои фото категории (не общие фото объекта) удаляем из хранилища
    for (const img of gone?.images ?? []) if (!(l.images ?? []).includes(img)) void deletePhoto(img);
    if (open === id) setOpen(null);
  };
  const hints = hintsFor(l.type).rooms ?? { intro: 'Добавьте номера категориями: «Стандарт 2-местный — 8 номеров», «Семейный — 3 номера».', room: 'Например: Стандарт 2-местный', add: 'Добавить категорию номеров' };

  return (
    <div className="space-y-4">
      <div className="rounded-card bg-sand-soft p-4 text-sm text-ink">
        {rooms.length === 0 ? (
          <p>
            {hints.intro} Гость выберет категорию и количество, а сайт сам следит, сколько осталось свободных.
          </p>
        ) : (
          <p>Цены и вместимость теперь задаются в категориях. На карточке гость увидит самую низкую цену — «от …».</p>
        )}
      </div>

      <ul className="space-y-3">
        {rooms.map((r) => (
          <RoomCard key={r.id} l={l} r={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} onPatch={(p) => patch(r.id, p)} onRemove={() => remove(r.id)} />
        ))}
      </ul>

      {rooms.length < LIMITS.roomsMax ? (
        <button type="button" onClick={add} className="flex h-12 w-full items-center justify-center gap-2 rounded-btn border-2 border-dashed border-teal text-base font-semibold text-teal-text hover:bg-teal-soft">
          <Icon name="plus" size={18} /> {hints.add}
        </button>
      ) : (
        <p className="text-center text-sm text-muted">Достигнут предел — {LIMITS.roomsMax} категорий</p>
      )}
    </div>
  );
}

function RoomCard({ l, r, open, onToggle, onPatch, onRemove }: { l: HostListing; r: RoomType; open: boolean; onToggle: () => void; onPatch: (p: Partial<RoomType>) => void; onRemove: () => void }) {
  const issues = roomIssues(r);
  const bed = r.kind === 'bed';
  const photo = r.images[0];
  const title = r.name.trim() || 'Новая категория';
  const [ask, setAsk] = useState(false);
  const askRef = useRef<HTMLDivElement>(null);
  // кнопка внизу формы: вопрос появляется над карточкой — показываем его
  useEffect(() => {
    if (ask) askRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [ask]);
  return (
    <li className={`overflow-hidden rounded-card border-2 bg-white shadow-soft ${issues.length && !open ? 'border-coral/40' : 'border-transparent'}`}>
      {ask && (
        <div ref={askRef} role="alertdialog" aria-label={`Удалить категорию «${title}»?`} className="flex flex-wrap items-center gap-2 bg-coral-soft px-3 py-2.5">
          <p className="min-w-0 flex-1 text-sm font-semibold">Удалить категорию «{title}»?</p>
          <button type="button" onClick={onRemove} className="btn-3d-danger h-9 rounded-btn bg-coral-text px-3 text-sm font-semibold text-white">
            Удалить
          </button>
          <button type="button" onClick={() => setAsk(false)} className="btn-3d-light h-9 rounded-btn border border-line bg-white px-3 text-sm font-semibold">
            Отмена
          </button>
        </div>
      )}
      <div className="flex items-center">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left">
        <span className="h-14 w-16 shrink-0 overflow-hidden rounded-btn bg-cream">{photo ? <PropertyPhoto src={photo} label={r.name} className="h-full w-full" /> : <span className="flex h-full items-center justify-center text-muted"><Icon name="home" size={22} /></span>}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block text-sm text-muted">
            {unitsLabel(r, r.count)}
            {r.price > 0 && ` · ${formatPrice(r.price, 'KGS')} ${bed ? 'за место' : 'за номер'}`}
          </span>
          {issues.length > 0 && !open && <span className="block text-xs font-semibold text-coral-text">Нужно дозаполнить</span>}
        </span>
        <Icon name="down" size={18} className={open ? 'rotate-180' : ''} />
        </button>
        <button type="button" onClick={() => setAsk(true)} aria-label={`Удалить категорию «${title}»`} title="Удалить категорию" className="mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-coral-soft hover:text-coral-text">
          <Icon name="close" size={18} />
        </button>
      </div>
      {open && <RoomForm l={l} r={r} onPatch={onPatch} onRemove={() => setAsk(true)} issues={issues} />}
    </li>
  );
}

function RoomForm({ l, r, onPatch, onRemove, issues }: { l: HostListing; r: RoomType; onPatch: (p: Partial<RoomType>) => void; onRemove: () => void; issues: string[] }) {
  const bed = r.kind === 'bed';
  const canBeds = l.type === 'hostel' || bed;
  const imgs = l.images ?? [];
  const toggleImg = (src: string) => onPatch({ images: r.images.includes(src) ? r.images.filter((x) => x !== src) : [...r.images, src].slice(0, LIMITS.roomPhotos) });
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const full = r.images.length >= LIMITS.roomPhotos;
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr(null);
    const room = Math.max(0, LIMITS.roomPhotos - r.images.length);
    const list = [...files].slice(0, room);
    if (files.length > room) setErr(`В категории — до ${LIMITS.roomPhotos} фото`);
    setBusy(list.length);
    const refs: string[] = [];
    for (const f of list) {
      try {
        if (!f.type.startsWith('image/')) throw new Error(`«${f.name}» — не фото`);
        if (f.size > PHOTO_LIMITS.maxBytes) throw new Error(`«${f.name}» больше 15 МБ`);
        refs.push(await savePhoto(await compressImage(f)));
      } catch (e) {
        setErr(e instanceof Error && e.message.includes('«') ? e.message : `Не получилось добавить «${f.name}»`);
      }
      setBusy((b) => b - 1);
    }
    if (refs.length) onPatch({ images: [...r.images, ...refs] });
    if (file.current) file.current.value = '';
  };
  const dropImg = (src: string) => {
    onPatch({ images: r.images.filter((x) => x !== src) });
    if (!imgs.includes(src)) void deletePhoto(src);
  };
  const shared = imgs.filter((src) => !r.images.includes(src));
  // что есть в номере: свой список; старые отметки (удобства объекта) переносим при первом изменении
  const feats = roomFeatures(r);
  const toggleFeat = (id: RoomFeatureId) => onPatch({ features: feats.includes(id) ? feats.filter((x) => x !== id) : [...feats, id], amenities: [] });
  const setBed = (k: BedKind, v: number) => {
    const bedding = { ...r.bedding, [k]: v };
    onPatch({ bedding, beds: Math.max(1, beddingTotal(bedding)) });
  };
  const groups = ROOM_FEATURE_GROUPS.filter((g) => g.id !== 'hostel' || bed || l.type === 'hostel');

  return (
    <div className="space-y-5 border-t border-line p-4">
      {canBeds && (
        <div>
          <span className="block font-semibold">Что продаёте</span>
          <Chips<'room' | 'bed'>
            value={r.kind}
            options={{ room: 'Номер целиком', bed: 'Места в общем номере' }}
            onChange={(kind) => onPatch(kind === 'bed' ? { kind, dorm: r.dorm ?? 'mixed', guests: 1 } : { kind, dorm: undefined, guests: Math.max(2, r.guests) })}
          />
        </div>
      )}

      <Field label="Название категории">
        <input value={r.name} maxLength={80} onChange={(e) => onPatch({ name: e.target.value })} placeholder={bed ? (hintsFor(l.type).rooms?.bed ?? 'Например: Место в 6-местном номере') : (hintsFor(l.type).rooms?.room ?? 'Например: Стандарт 2-местный')} className={inputCls} />
      </Field>

      {bed && (
        <div>
          <span className="block font-semibold">Кто живёт в номере</span>
          <Chips<DormGender> value={r.dorm ?? 'mixed'} options={DORM_LABEL} onChange={(dorm) => onPatch({ dorm })} />
        </div>
      )}

      <div className="divide-y divide-line rounded-btn border border-line px-3">
        <Stepper
          label={bed ? 'Сколько мест' : 'Сколько таких номеров'}
          hint={bed ? 'Всего мест этой категории' : 'Одинаковых номеров у вас'}
          value={r.count}
          min={LIMITS.roomCount[0]}
          max={LIMITS.roomCount[1]}
          onChange={(count) => onPatch({ count })}
        />
        {!bed && <Stepper label="Гостей в номере" value={r.guests} min={1} max={30} onChange={(guests) => onPatch({ guests })} />}
      </div>

      {bed ? (
        <div>
          <span className="block font-semibold">Какая кровать</span>
          <Chips<'single' | 'bunk'>
            value={(r.bedding?.bunk ?? 0) > 0 ? 'bunk' : 'single'}
            options={{ single: 'Обычная', bunk: 'Двухъярусная (верх или низ)' }}
            onChange={(k) => onPatch({ bedding: { [k]: 1 }, beds: 1 })}
          />
        </div>
      ) : (
        <div>
          <span className="block font-semibold">Кровати в номере</span>
          <p className="text-sm text-muted">Гости смотрят на это в первую очередь: паре нужна двуспальная, друзьям — две отдельные.</p>
          <div className="mt-2 divide-y divide-line rounded-btn border border-line px-3">
            {BED_KINDS.map((b) => (
              <Stepper key={b.id} label={b.short[0].toUpperCase() + b.short.slice(1)} value={r.bedding?.[b.id] ?? 0} min={0} max={20} onChange={(v) => setBed(b.id, v)} />
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="block font-semibold">Санузел</span>
        <Chips<RoomBath> value={r.bath ?? ('' as RoomBath)} options={BATH_LABEL} onChange={(bath) => onPatch({ bath })} />
      </div>

      {!bed && (
        <Field label="Площадь номера, м²" note="необязательно">
          <input inputMode="numeric" value={r.areaM2 || ''} onChange={(e) => onPatch({ areaM2: money(e.target.value, 1000) || undefined })} placeholder="Например, 18" className={inputCls} />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={bed ? 'Цена за место, сутки' : 'Цена за номер, сутки'}>
          <div className="relative">
            <input inputMode="numeric" value={r.price || ''} onChange={(e) => onPatch({ price: money(e.target.value, LIMITS.roomPrice[1]) })} placeholder="Например, 3000" className={`${inputCls} pr-14 text-lg font-bold`} />
            <span className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted">сом</span>
          </div>
        </Field>
        <Field label="В выходные" note="необязательно">
          <div className="relative">
            <input inputMode="numeric" value={r.weekendPrice || ''} onChange={(e) => onPatch({ weekendPrice: money(e.target.value, LIMITS.roomPrice[1]) || undefined })} placeholder={r.price ? `Как в будни — ${r.price}` : 'Как в будни'} className={`${inputCls} pr-14`} />
            <span className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted">сом</span>
          </div>
        </Field>
      </div>
      {r.price > 0 && <p className="-mt-3 text-sm text-muted">Гость увидит: {formatPrice(r.price, 'KGS')} или ≈ {formatPrice(r.price, 'USD')}</p>}

      <div>
        <span className="block font-semibold">Питание в цене</span>
        <Chips<RoomMeals> value={r.meals} options={MEALS_LABEL} onChange={(meals) => onPatch({ meals })} />
      </div>

      <div>
        <span className="block font-semibold">
          Фото {bed ? 'номера и кроватей' : 'номера'} <span className="font-normal text-muted">{r.images.length} из {LIMITS.roomPhotos} · первое — главное</span>
        </span>
        <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {r.images.map((src, i) => (
            <li key={src} className="relative">
              <PropertyPhoto src={src} label={`Фото ${i + 1}`} className="aspect-square rounded-btn" />
              <button type="button" onClick={() => dropImg(src)} aria-label={`Убрать фото ${i + 1}`} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink/70 text-white hover:bg-ink">
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
          {Array.from({ length: busy }, (_, i) => (
            <li key={`b${i}`} className="flex aspect-square items-center justify-center rounded-btn bg-cream text-xs text-muted">Загрузка…</li>
          ))}
          {!full && busy === 0 && (
            <li>
              <button type="button" onClick={() => file.current?.click()} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-btn border-2 border-dashed border-teal text-sm font-semibold text-teal-text hover:bg-teal-soft">
                <Icon name="plus" size={20} /> Добавить
              </button>
            </li>
          )}
        </ul>
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => void upload(e.target.files)} />
        {err && <p className="mt-1 text-sm text-coral-text">{err}</p>}
        <p className="mt-1 text-xs text-muted">Покажите {bed ? 'номер, кровати, шкафчики' : 'комнату, кровати, санузел'} и вид из окна — гости выбирают по фото.</p>
        {shared.length > 0 && !full && (
          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-semibold text-teal-text">Или выбрать из общих фото объекта</summary>
            <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {shared.map((src, i) => (
                <li key={src}>
                  <button type="button" aria-label={`Добавить общее фото ${i + 1}`} onClick={() => toggleImg(src)} className="block w-full overflow-hidden rounded-btn border-2 border-transparent opacity-80 hover:border-teal hover:opacity-100">
                    <PropertyPhoto src={src} label={`Фото ${i + 1}`} className="aspect-square" />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div>
        <span className="block font-semibold">
          Что есть {bed ? 'у места и в номере' : 'в номере'} <span className="font-normal text-muted">необязательно</span>
        </span>
        <p className="text-sm text-muted">Первые отмеченные гость увидит прямо в карточке, остальное — в «Подробнее о номере».</p>
        {groups.map((g) => (
          <div key={g.id} className="mt-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {ROOM_FEATURES.filter((f) => f.group === g.id).map((f) => {
                const on = feats.includes(f.id);
                return (
                  <button key={f.id} type="button" aria-pressed={on} onClick={() => toggleFeat(f.id)} className={`h-9 rounded-full border-2 px-3 text-sm font-semibold ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}>
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <Field label="Описание" note="необязательно">
        <textarea value={r.description ?? ''} maxLength={600} rows={3} onChange={(e) => onPatch({ description: e.target.value || undefined })} placeholder="Вид, этаж, балкон, где санузел…" className="mt-2 w-full rounded-btn border border-line bg-white px-4 py-3 text-base outline-none focus:border-teal" />
      </Field>

      <ClosuresCard r={r} onPatch={onPatch} />

      {issues.length > 0 && (
        <ul className="space-y-1 rounded-btn bg-coral-soft px-3 py-2.5 text-sm text-ink">
          {issues.map((t) => (
            <li key={t}>• {t}</li>
          ))}
        </ul>
      )}

      <button type="button" onClick={onRemove} className="flex h-11 items-center gap-2 rounded-btn px-3 text-sm font-semibold text-coral-text hover:bg-coral-soft">
        <Icon name="close" size={16} /> Удалить категорию
      </button>
    </div>
  );
}

/** Закрыть часть номеров на даты: ремонт или гости, пришедшие не через Uplace */
function ClosuresCard({ r, onPatch }: { r: RoomType; onPatch: (p: Partial<RoomType>) => void }) {
  const list = r.closures ?? [];
  const today = toISODate(new Date());
  const set = (closures: RoomClosure[]) => onPatch({ closures });
  const patch = (id: string, p: Partial<RoomClosure>) => set(list.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const add = () => set([...list, { id: `c-${Date.now().toString(36)}`, from: today, to: today, units: 1 }]);
  const bed = r.kind === 'bed';
  return (
    <div className="rounded-btn border border-line p-3">
      <span className="block font-semibold">
        Закрыть на даты <span className="font-normal text-muted">необязательно</span>
      </span>
      <p className="mt-1 text-sm text-muted">Если часть {bed ? 'мест' : 'номеров'} занята гостями не через Uplace или на ремонте — закройте их, чтобы не было двойной брони.</p>
      <ul className="mt-3 space-y-3">
        {list.map((c) => (
          <li key={c.id} className="rounded-btn bg-cream p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <label className="text-xs text-muted">
                С (первая ночь)
                <input type="date" value={c.from} min={today} onChange={(e) => patch(c.id, { from: e.target.value })} className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-sm text-ink outline-none focus:border-teal" />
              </label>
              <label className="text-xs text-muted">
                По (включительно)
                <input type="date" value={c.to} min={c.from || today} onChange={(e) => patch(c.id, { to: e.target.value })} className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-sm text-ink outline-none focus:border-teal" />
              </label>
              <label className="col-span-2 text-xs text-muted sm:col-span-1">
                Сколько закрыть (из {r.count})
                <input
                  inputMode="numeric"
                  value={c.units || ''}
                  onChange={(e) => patch(c.id, { units: Math.min(r.count, Number(e.target.value.replace(/\D/g, '')) || 0) })}
                  className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-right text-sm font-semibold text-ink outline-none focus:border-teal"
                />
              </label>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-muted">{c.from && c.to && c.to >= c.from ? formatRange(c.from, c.to) : 'Проверьте даты'}</p>
              <button type="button" onClick={() => set(list.filter((x) => x.id !== c.id))} className="text-xs font-semibold text-coral-text hover:underline">
                Убрать
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} className="mt-3 flex h-10 items-center gap-2 rounded-btn border border-dashed border-teal px-3 text-sm font-semibold text-teal-text hover:bg-teal-soft">
        <Icon name="plus" size={14} /> Закрыть {bed ? 'места' : 'номера'} на даты
      </button>
    </div>
  );
}
