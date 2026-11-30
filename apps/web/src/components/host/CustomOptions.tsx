'use client';

import { useState } from 'react';
import type { CustomExperience, CustomOption } from '@solnce/types';
import { Icon } from '@/components/Icon';
import { KAPI_POSES, Kapi, isKapiPose, type KapiPose } from '@/components/kapi/Kapi';

const newId = () => `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Переключатель «Платно / Бесплатно» (цена не указывается — оплата на месте, по факту) */
export function PaidToggle({ free, onChange }: { free: boolean; onChange: (free: boolean) => void }) {
  return (
    <div role="radiogroup" aria-label="Платно или бесплатно" className="flex rounded-full bg-[#EFE9DF] p-1">
      {([false, true] as const).map((f) => (
        <button
          key={String(f)}
          type="button"
          role="radio"
          aria-checked={free === f}
          onClick={() => onChange(f)}
          className={`h-10 flex-1 rounded-full px-4 text-sm font-semibold transition ${free === f ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          {f ? 'Бесплатно' : 'Платно'}
        </button>
      ))}
    </div>
  );
}

/** Выбор Капи-значка: сетка всех поз со своей прокруткой */
export function KapiPicker({ value, onChange }: { value: KapiPose; onChange: (p: KapiPose) => void }) {
  return (
    <div>
      <p className="text-sm font-semibold">Значок — выберите Капи</p>
      <div role="radiogroup" aria-label="Капи-значок" className="mt-2 grid max-h-56 grid-cols-5 gap-1.5 overflow-y-auto overscroll-contain rounded-btn border border-line bg-white p-2 sm:grid-cols-8">
        {KAPI_POSES.map((pose) => (
          <button
            key={pose}
            type="button"
            role="radio"
            aria-checked={value === pose}
            aria-label={`Капи: ${pose}`}
            onClick={() => onChange(pose)}
            className={`flex aspect-square items-center justify-center rounded-xl p-1 transition ${value === pose ? 'bg-teal-soft ring-2 ring-teal' : 'hover:bg-cream'}`}
          >
            <Kapi pose={pose} height={44} className="h-11 w-auto" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Свои пункты хозяина (удобства, правила): список с Капи-значками и форма «+ Своё …» */
export function CustomOptionsEditor({
  items,
  onChange,
  addLabel,
  placeholder,
  withPrice = false,
}: {
  items: CustomOption[];
  onChange: (next: CustomOption[]) => void;
  addLabel: string;
  placeholder: string;
  /** Пункт с суммой (доплаты) */
  withPrice?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [price, setPrice] = useState('');
  const [icon, setIcon] = useState<KapiPose>('happy');
  const valid = label.trim().length >= 2 && (!withPrice || Number(price) > 0);
  const add = () => {
    if (!valid) return;
    onChange([...items, { id: newId(), label: label.trim().replace(/\s+/g, ' '), icon, ...(withPrice ? { price: Math.min(1_000_000, Number(price)) } : {}) }]);
    setLabel('');
    setPrice('');
    setIcon('happy');
    setOpen(false);
  };
  return (
    <div className="mt-4">
      {items.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-2 rounded-btn border-2 border-teal bg-teal-soft py-1 pl-1 pr-1">
              <Kapi pose={isKapiPose(it.icon) ? it.icon : 'happy'} height={40} className="h-10 w-auto shrink-0" />
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {it.label}
                {it.price ? <span className="block text-xs font-normal text-muted">{it.price.toLocaleString('ru-RU')} сом</span> : null}
              </span>
              <button type="button" aria-label={`Удалить «${it.label}»`} onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-coral-text hover:bg-coral-soft">
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="mt-3 space-y-3 rounded-btn bg-cream p-3">
          <div className="flex items-center gap-2">
          {/* выбранный Капи — крупно, чтобы было видно без прокрутки списка */}
          <Kapi pose={icon} height={52} className="h-[52px] w-auto shrink-0" />
          <input
            autoFocus
            value={label}
            maxLength={50}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
            placeholder={placeholder}
            aria-label="Название"
            className="h-12 w-full rounded-btn border border-line bg-white px-4 outline-none focus:border-teal"
          />
          </div>
          {withPrice && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Сумма</span>
              <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} aria-label="Сумма доплаты" className="h-11 w-32 rounded-btn border border-line bg-white px-2 text-right outline-none focus:border-teal" />
              <span className="text-muted">сом</span>
            </label>
          )}
          <KapiPicker value={icon} onChange={setIcon} />
          <div className="flex gap-2">
            <button type="button" disabled={!valid} onClick={add} className="btn-3d h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
              Добавить
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-3d-light h-11 rounded-btn border border-line bg-white px-4 font-semibold">
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 flex h-11 items-center gap-2 rounded-btn border border-dashed border-teal px-4 text-sm font-semibold text-teal-text hover:bg-teal-soft">
          <Icon name="plus" size={16} /> {addLabel}
        </button>
      )}
    </div>
  );
}

/** Свои занятия хозяина: название, длительность, цена или бесплатно, Капи-значок */
export function CustomExperiencesEditor({ items, onChange }: { items: CustomExperience[]; onChange: (next: CustomExperience[]) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [free, setFree] = useState(false);
  const [icon, setIcon] = useState<KapiPose>('happy');
  const valid = title.trim().length >= 2;
  const reset = () => {
    setTitle('');
    setFree(false);
    setIcon('happy');
    setOpen(false);
  };
  const add = () => {
    if (!valid) return;
    onChange([...items, { id: newId(), title: title.trim().replace(/\s+/g, ' '), duration: '', price: free ? 0 : 1, icon }]);
    reset();
  };
  const inp = 'h-12 w-full rounded-btn border border-line bg-white px-4 outline-none focus:border-teal';
  return (
    <div className="mt-6">
      <p className="font-semibold">Свои занятия</p>
      <p className="text-sm text-muted">Нет в списке? Добавьте своё: рыбалка, баня по-чёрному, экскурсия на ферму…</p>
      {items.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 rounded-card border-2 border-teal bg-teal-soft p-3">
              <Kapi pose={isKapiPose(it.icon) ? it.icon : 'happy'} height={56} className="h-14 w-auto shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{it.title}</span>
                <span className="text-xs text-muted">
                  {it.price > 0 ? 'Платно' : 'Бесплатно для гостей'}
                </span>
              </span>
              <button type="button" aria-label={`Удалить «${it.title}»`} onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-coral-text hover:bg-coral-soft">
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="mt-3 space-y-3 rounded-btn bg-cream p-3">
          <div className="flex items-center gap-2">
            <Kapi pose={icon} height={52} className="h-[52px] w-auto shrink-0" />
            <input autoFocus value={title} maxLength={50} onChange={(e) => setTitle(e.target.value)} placeholder="Название, например «Рыбалка на рассвете»" aria-label="Название занятия" className={inp} />
          </div>
          <PaidToggle free={free} onChange={setFree} />
          <KapiPicker value={icon} onChange={setIcon} />
          <div className="flex gap-2">
            <button type="button" disabled={!valid} onClick={add} className="btn-3d h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
              Добавить занятие
            </button>
            <button type="button" onClick={reset} className="btn-3d-light h-11 rounded-btn border border-line bg-white px-4 font-semibold">
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 flex h-11 items-center gap-2 rounded-btn border border-dashed border-teal px-4 text-sm font-semibold text-teal-text hover:bg-teal-soft">
          <Icon name="plus" size={16} /> Своё занятие
        </button>
      )}
    </div>
  );
}
