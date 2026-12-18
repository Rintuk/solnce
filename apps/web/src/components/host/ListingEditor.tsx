'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RoomsStep } from './RoomsStep';
import type { AmenityId, ExperienceId, Facility, FacilityId, HostListing, RuleId, Scene, SeasonalPrice } from '@solnce/types';
import { amenities, experiences as catalog, FACILITIES, FACILITY_GROUPS, facilitiesOf, legacyAmenitiesLeft, formatMeters, formatPrice, formatRange, HOST_LANGUAGES, houseRules, KGS_PER_USD, canHaveRooms, hasRooms, plural, regions, roomsGuests, settlements, toISODate } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { usePhoneGate } from '@/components/PhoneVerify';
import { PropertyCard } from '@/components/PropertyCard';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Stepper } from '@/components/Stepper';
import { Kapi, experiencePose, mountainPose, type KapiPose } from '@/components/kapi/Kapi';
import { HostCalendar } from '@/components/host/HostCalendar';
import { PinPicker } from '@/components/host/PinPicker';
import { CustomExperiencesEditor, CustomOptionsEditor, PaidToggle } from '@/components/host/CustomOptions';
import { useApp } from '@/lib/store';
import { AMENITY_ORDER, LANDMARKS, LIMITS, SCENE_OPTIONS, STEP_TIPS, stepsFor, TYPE_OPTIONS, isKnownSettlement, normalize, publishIssues, stepIssues, type StepId } from '@/lib/listings';
import { PHOTO_LIMITS, compressImage, deletePhoto, savePhoto } from '@/lib/photos';
import { routes } from '@/lib/routes';
import { hintsFor } from '@/lib/typeHints';

const SCENE_POSE: Record<Scene, KapiPose> = { beach: 'beach', mountains: mountainPose(), city: 'city', other: 'happy' };
/** Расстояние до ориентира (не у озера) */
const FAR = [100, 300, 500, 1000, 2000, 5000, 10000, 20000];
const DISTANCES = [
  { m: 0, label: 'у самой воды' },
  { m: 50, label: 'до 50 м' },
  { m: 100, label: 'до 100 м' },
  { m: 300, label: 'до 300 м' },
  { m: 500, label: 'до 500 м' },
  { m: 1000, label: 'до 1 км' },
  { m: 3000, label: 'дальше 1 км' },
];

/**
 * Редактор объявления по шагам с Капи. Изменения сохраняются сами (через полсекунды),
 * опубликованное объявление сразу обновляется в поиске.
 */
export function ListingEditor({ initial }: { initial: HostListing }) {
  const router = useRouter();
  const params = useSearchParams();
  const { saveListing } = useApp();
  // текущий шаг всегда виден: лента шагов на телефоне сама подкручивается к нему
  const stepsNav = useRef<HTMLElement>(null);
  const [l, setL] = useState<HostListing>(initial);
  // «Номера» — только у пансионатов, гостевых домов, хостелов, гостиниц
  const STEPS = stepsFor(l);
  const stepId = (STEPS.find((s) => s.id === params.get('step'))?.id ?? 'place') as StepId;
  const idx = STEPS.findIndex((s) => s.id === stepId);
  useEffect(() => {
    const nav = stepsNav.current;
    const el = nav?.querySelector<HTMLElement>(`[data-step="${stepId}"]`);
    if (!nav || !el || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [stepId]);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const dirty = useRef(false);
  const isNew = initial.status === 'draft';

  // Автосохранение: только после правки пользователем (объект-пример копируется при первом изменении).
  // saveListing держим в ref, чтобы эффект зависел только от самого объявления
  const saveRef = useRef(saveListing);
  saveRef.current = saveListing;
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => {
      dirty.current = false;
      saveRef.current(normalize(l));
      setSaved('saved');
    }, 500);
    return () => clearTimeout(t);
  }, [l]);

  const update = (patch: Partial<HostListing>) => {
    dirty.current = true;
    setL((x) => ({ ...x, ...patch }));
    // статус ставим здесь, в том же событии: из эффекта он давал лишнюю перерисовку на каждую букву,
    // и при очень быстром вводе React терял символы («Maximum update depth exceeded»)
    setSaved('saving');
  };
  const go = (s: StepId) => router.replace(routes.edit(l.id, s), { scroll: true });
  // «Сохранить черновик»: сохраняем сразу (не ждём автосохранения) и возвращаемся к списку объектов
  const saveDraft = () => {
    dirty.current = false;
    saveListing(normalize(l));
    router.push('/host/objects');
  };
  const issues = stepIssues(l, stepId);
  const allIssues = publishIssues(l);

  // Капи: поза и подсказка шага
  let pose: KapiPose = STEPS[idx].pose;
  let tip = hintsFor(l.type).tips[stepId] ?? STEP_TIPS[stepId];
  if (stepId === 'place' && l.scene) pose = SCENE_POSE[l.scene];
  if (stepId === 'activities' && l.experiences.length) pose = experiencePose(l.experiences[l.experiences.length - 1]);
  if (stepId === 'publish') {
    if (allIssues.length) {
      pose = 'empty';
      tip = `Почти готово! Осталось: ${allIssues.length} ${allIssues.length === 1 ? 'пункт' : allIssues.length < 5 ? 'пункта' : 'пунктов'} — нажми, чтобы перейти`;
    } else if (l.status === 'published') tip = 'Объявление в поиске — гости уже могут его найти!';
    else if (l.status === 'hidden') tip = 'Объявление скрыто из поиска. Вернуть?';
    else if (l.status === 'blocked') tip = 'Модератор снял объявление. Исправь и отправь на проверку';
    else tip = 'Всё заполнено! Нажимай «Опубликовать» — и гости тебя найдут';
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-36 pt-4 md:px-8 md:pb-16">
      {/* Верх: назад, статус сохранения */}
      <div className="flex items-center justify-between gap-3">
        <Link href={routes.object(l.id)} className="flex h-11 items-center gap-1 rounded-full pr-3 text-sm font-semibold hover:bg-white">
          <Icon name="back" /> {isNew ? 'Мои объекты' : 'К объекту'}
        </Link>
        <span className="text-xs font-semibold text-muted" aria-live="polite">
          {saved === 'saving' ? 'Сохраняем…' : saved === 'saved' ? '✓ Сохранено' : ''}
        </span>
      </div>

      {/* Шаги */}
      <nav ref={stepsNav} aria-label="Шаги" className="no-scrollbar relative -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 after:block after:w-2 after:shrink-0 after:content-[''] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:after:hidden">
        {STEPS.map((s, i) => {
          const done = s.id !== 'publish' && stepIssues(l, s.id).length === 0 && (s.optional ? true : true);
          const on = s.id === stepId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              aria-current={on ? 'step' : undefined}
              data-step={s.id}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition ${on ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${on ? 'bg-white/20' : done && s.id !== 'publish' ? 'bg-teal text-white' : 'bg-line text-ink'}`}>
                {done && !on && s.id !== 'publish' ? <Icon name="check" size={12} /> : i + 1}
              </span>
              {s.short}
            </button>
          );
        })}
      </nav>

      {/* Капи и подсказка */}
      <div className="mt-4 flex items-end gap-3">
        <div key={pose} className="kapi-in shrink-0">
          <Kapi pose={pose} height={84} className="h-[84px] w-auto" />
        </div>
        <div className="bubble-in relative mb-2 flex-1 rounded-[18px] bg-white px-4 py-3 text-[15px] font-medium leading-snug shadow-soft">
          <span className="block text-[11px] font-bold tracking-[0.15em] text-teal-text">КАПИ</span>
          {tip}
          <span aria-hidden="true" className="absolute -left-1.5 bottom-4 h-3 w-3 rotate-45 bg-white" />
        </div>
      </div>

      <h1 className="mt-6 font-display text-3xl font-bold">
        {idx + 1}. {STEPS[idx].title}
        {STEPS[idx].optional && <span className="ml-2 align-middle text-sm font-normal text-muted">необязательно</span>}
      </h1>

      <div className="mt-5">
        {stepId === 'place' && <PlaceStep l={l} update={update} />}
        {stepId === 'photos' && <PhotosStep l={l} update={update} />}
        {stepId === 'about' && <AboutStep l={l} update={update} />}
        {stepId === 'rooms' && <RoomsStep l={l} update={update} />}
        {stepId === 'amenities' && <AmenitiesStep l={l} update={update} />}
        {stepId === 'activities' && <ActivitiesStep l={l} update={update} />}
        {stepId === 'price' && <PriceStep l={l} update={update} />}
        {stepId === 'calendar' && (
          <Card>
            <HostCalendar blocked={l.blockedDates} onChange={(blockedDates) => update({ blockedDates })} />
          </Card>
        )}
        {stepId === 'publish' && <PublishStep l={l} update={update} issues={allIssues} go={go} onSaveDraft={saveDraft} />}
      </div>

      {issues.length > 0 && stepId !== 'publish' && (
        <ul className="mt-4 space-y-1 rounded-btn bg-sand-soft px-4 py-3 text-sm">
          {issues.map((t) => (
            <li key={t}>• {t}</li>
          ))}
        </ul>
      )}

      {/* Низ: назад / далее */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur md:static md:mt-8 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-3xl gap-3">
          <button type="button" disabled={idx === 0} onClick={() => go(STEPS[idx - 1].id)} className="btn-3d-light h-12 rounded-btn border border-line bg-white px-5 font-semibold disabled:opacity-40">
            Назад
          </button>
          {stepId !== 'publish' ? (
            <button type="button" onClick={() => go(STEPS[idx + 1].id)} className="btn-3d h-12 flex-1 rounded-btn bg-coral font-semibold text-white hover:bg-coral-dark">
              {issues.length && !STEPS[idx].optional ? 'Дальше, заполню позже' : 'Дальше'}
            </button>
          ) : (
            <Link href={routes.object(l.id)} className="btn-3d-ink flex h-12 flex-1 items-center justify-center rounded-btn bg-ink font-semibold text-white">
              Готово
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

type StepProps = { l: HostListing; update: (p: Partial<HostListing>) => void };

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card bg-white p-5 shadow-soft ${className}`}>{children}</div>;
}

function Label({ children, htmlFor, note }: { children: ReactNode; htmlFor?: string; note?: string }) {
  return (
    <label htmlFor={htmlFor} className="block font-semibold">
      {children}
      {note && <span className="ml-1 font-normal text-muted">{note}</span>}
    </label>
  );
}

const inputCls = 'mt-2 h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-teal';

/* ---------- 1. Тип и место ---------- */
function PlaceStep({ l, update }: StepProps) {
  return (
    <div className="space-y-6">
      <Card>
        <Label>Что вы сдаёте?</Label>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Тип жилья">
          {TYPE_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={l.type === t.id}
              onClick={() => update({ type: t.id })}
              className={`rounded-btn border-2 p-3 text-left transition ${l.type === t.id ? 'border-teal bg-teal-soft' : 'border-line hover:border-muted'}`}
            >
              <span className="block font-semibold">{t.label}</span>
              <span className="text-xs text-muted">{t.note}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <Label>Где находится?</Label>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Где жильё">
          {SCENE_OPTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={l.scene === s.id}
              onClick={() =>
                update({
                  scene: s.id,
                  beachDistanceM: s.id === 'beach' ? Math.min(l.beachDistanceM, 1000) : 5000,
                  // в городе обычно считают до центра — подставим, если ориентир ещё не выбран
                  ...(s.id === 'city' && !l.landmark ? { landmark: 'центра' } : {}),
                })
              }
              className={`flex flex-col items-center gap-1 rounded-btn border-2 p-2 transition ${l.scene === s.id ? 'border-teal bg-teal-soft' : 'border-line hover:border-muted'}`}
            >
              <span className="flex h-16 items-end">
                <Kapi pose={SCENE_POSE[s.id]} height={60} className="h-[60px] w-auto" />
              </span>
              <span className="text-sm font-semibold">{s.label}</span>
            </button>
          ))}
        </div>

        {l.scene === 'other' && (
          <div className="mt-4">
            <Label htmlFor="scene-label">Какое место?</Label>
            <input
              id="scene-label"
              value={l.sceneLabel ?? ''}
              onChange={(e) => update({ sceneLabel: e.target.value })}
              maxLength={40}
              placeholder="Например: У реки, В ущелье, В селе"
              className={inputCls}
            />
          </div>
        )}

        {l.scene && l.scene !== 'beach' && <LandmarkPicker l={l} update={update} />}

        <SettlementPicker l={l} update={update} />

        <div className="mt-5">
          <Label htmlFor="resort" note="необязательно">
            {l.area === 'private' ? 'Название гостевого дома или усадьбы' : 'Название пансионата или дома отдыха'}
          </Label>
          <input
            id="resort"
            value={l.resort ?? ''}
            onChange={(e) => update({ resort: e.target.value, ...(e.target.value.trim() && !l.area ? { area: 'resort' as const } : {}) })}
            maxLength={80}
            placeholder={l.area === 'private' ? 'Например: усадьба «У озера»' : 'Например: пансионат «Аврора»'}
            className={inputCls}
          />
          <p className="mt-1.5 text-xs text-muted">Гости смогут найти жильё по этому названию.</p>
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Где находится жильё">
            {(
              [
                { id: 'resort', label: 'Пансионат', note: 'или дом отдыха' },
                { id: 'private', label: 'Частный сектор', note: 'отдельный двор, улица' },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={(l.area ?? (l.resort?.trim() ? 'resort' : undefined)) === o.id}
                onClick={() => update({ area: o.id })}
                className={`rounded-btn border-2 px-3 py-2.5 text-left transition ${(l.area ?? (l.resort?.trim() ? 'resort' : undefined)) === o.id ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
              >
                <span className="block font-semibold">{o.label}</span>
                <span className="block text-xs text-muted">{o.note}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="address" note="необязательно">
            Точный адрес
          </Label>
          <input id="address" value={l.address} onChange={(e) => update({ address: e.target.value })} maxLength={160} placeholder="Улица, дом, ориентир" className={inputCls} />
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">🔒 Гости увидят адрес только после подтверждения брони. До этого — район на карте.</p>
        </div>

        <PinPicker l={l} update={update} />

        <div className="mt-5">
          <Label htmlFor="directions" note="необязательно">
            Как добраться
          </Label>
          <textarea
            id="directions"
            value={l.directions ?? ''}
            onChange={(e) => update({ directions: e.target.value })}
            maxLength={500}
            rows={3}
            placeholder="Например: после моста через речку налево, 2 км по грунтовке, синие ворота"
            className={`${inputCls} h-auto py-3 leading-snug`}
          />
          <p className="mt-1.5 text-xs text-muted">Особенно важно, если нет адреса. Гость увидит после подтверждения брони.</p>
        </div>

        {l.scene === 'beach' && (
          <div className="mt-5">
            <Label>До воды</Label>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="До воды">
              {DISTANCES.map((d) => (
                <button
                  key={d.m}
                  type="button"
                  role="radio"
                  aria-checked={l.beachDistanceM === d.m}
                  onClick={() => update({ beachDistanceM: d.m })}
                  className={`h-10 rounded-full px-4 text-sm font-semibold transition ${l.beachDistanceM === d.m ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

/** Не у озера: до чего считать расстояние (подсказки или своё) и сколько */
function LandmarkPicker({ l, update }: StepProps) {
  const hints = LANDMARKS[l.scene as Exclude<Scene, 'beach'>] ?? [];
  const chip = (on: boolean) => `h-10 rounded-full px-4 text-sm font-semibold transition ${on ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`;
  return (
    <div className="mt-5">
      <Label htmlFor="landmark" note="необязательно">
        Расстояние до
      </Label>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Ориентир">
        {hints.map((h) => (
          <button key={h} type="button" aria-pressed={l.landmark === h} onClick={() => update({ landmark: l.landmark === h ? '' : h })} className={chip(l.landmark === h)}>
            {h}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-sm font-semibold text-muted">до</span>
        <input
          id="landmark"
          value={l.landmark ?? ''}
          onChange={(e) => update({ landmark: e.target.value })}
          maxLength={40}
          placeholder="своё: например, источника"
          className={inputCls.replace('mt-2 ', '')}
        />
      </div>
      {!!l.landmark?.trim() && (
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={`Расстояние до ${l.landmark.trim()}`}>
          {FAR.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={l.landmarkM === m} onClick={() => update({ landmarkM: m })} className={chip(l.landmarkM === m)}>
              до {formatMeters(m)}
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-xs text-muted">Гости увидят на карточке: «{l.landmark?.trim() && l.landmarkM != null ? `${formatMeters(l.landmarkM)} до ${l.landmark.trim()}` : '2 км до центра'}».</p>
    </div>
  );
}

/**
 * Посёлок или город: поле с поиском и списком прямо под ним (стандартный выпадающий список
 * обрезается у края окна). Нет в списке — «Добавить вручную» и выбор области.
 */
function SettlementPicker({ l, update }: StepProps) {
  const [query, setQuery] = useState(l.settlement);
  const [open, setOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const known = isKnownSettlement(l.settlement);
  const custom = !!l.settlement.trim() && !known;
  const found = settlements
    .filter((s) => !q || s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q))
    .sort((a, b) => Number(b.scene === l.scene) - Number(a.scene === l.scene) || a.name.localeCompare(b.name, 'ru'));
  const exact = settlements.some((s) => s.name.toLowerCase() === q);

  const choose = (name: string, region?: string) => {
    setQuery(name);
    setOpen(false);
    update({ settlement: name, region });
  };

  return (
    <div className="mt-5">
      <Label htmlFor="settlement">Посёлок или город</Label>
      <div className="relative">
        <input
          id="settlement"
          role="combobox"
          aria-expanded={open}
          aria-controls="settlement-list"
          autoComplete="off"
          value={query}
          maxLength={60}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            // пока печатают — место ещё не выбрано
            if (l.settlement) update({ settlement: '', region: undefined });
          }}
          placeholder="Начните вводить: Чолпон-Ата, Бостери…"
          className={`${inputCls} pr-10`}
        />
        {query && (
          <button
            type="button"
            aria-label="Очистить"
            onClick={() => {
              setQuery('');
              setOpen(true);
              update({ settlement: '', region: undefined });
            }}
            className="absolute right-1 top-1/2 mt-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-cream"
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </div>

      {open && (
        <ul id="settlement-list" role="listbox" className="mt-2 max-h-72 overflow-y-auto overscroll-contain rounded-btn border border-line bg-white py-1 shadow-soft">
          {found.map((s) => (
            <li key={s.name} role="option" aria-selected={l.settlement === s.name}>
              <button type="button" onClick={() => choose(s.name, s.region)} className="flex w-full items-baseline justify-between gap-3 px-4 py-2.5 text-left hover:bg-teal-soft">
                <span className="font-semibold">{s.name}</span>
                <span className="truncate text-xs text-muted">{s.region}</span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="px-4 py-2.5 text-sm text-muted">В списке нет «{query.trim()}»</li>}
          {q.length >= 2 && !exact && (
            <li className="border-t border-line">
              <button type="button" onClick={() => choose(query.trim().replace(/\s+/g, ' '))} className="flex w-full items-center gap-2 px-4 py-3 text-left font-semibold text-teal-text hover:bg-teal-soft">
                <Icon name="plus" size={16} /> Добавить «{query.trim()}» вручную
              </button>
            </li>
          )}
        </ul>
      )}

      {custom && !open && (
        <div className="mt-3 rounded-btn bg-cream p-3">
          <p className="text-sm font-semibold">Где находится «{l.settlement}»?</p>
          <p className="text-xs text-muted">Выберите область — по ней покажем район на карте</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Область">
            {regions.map((r) => (
              <button
                key={r.name}
                type="button"
                role="radio"
                aria-checked={l.region === r.name}
                onClick={() => update({ region: r.name })}
                className={`h-9 rounded-full px-3 text-sm font-semibold transition ${l.region === r.name ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 2. Фото ---------- */
function PhotosStep({ l, update }: StepProps) {
  const imgs = l.images ?? [];
  const full = imgs.length >= LIMITS.photosFree;
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr(null);
    // Профи ещё нет — всем бесплатный лимит; загруженные раньше сверх лимита не трогаем
    const room = Math.max(0, LIMITS.photosFree - imgs.length);
    const list = [...files].slice(0, room);
    if (files.length > room) setErr(`Бесплатно — до ${LIMITS.photosFree} фото. Больше — в «Хозяин Профи» (скоро)`);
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
    if (refs.length) update({ images: [...imgs, ...refs] });
    if (input.current) input.current.value = '';
  };

  const move = (i: number, d: -1 | 1) => {
    const next = [...imgs];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    update({ images: next });
  };
  const makeMain = (i: number) => update({ images: [imgs[i], ...imgs.filter((_, k) => k !== i)] });
  const remove = (i: number) => {
    const ref = imgs[i];
    update({ images: imgs.filter((_, k) => k !== i) });
    void deletePhoto(ref);
  };

  return (
    <div className="space-y-4">
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" id="photo-input" onChange={(e) => void add(e.target.files)} />
      {full ? null : (
      <label
        htmlFor="photo-input"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void add(e.dataTransfer.files);
        }}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed border-teal bg-white px-4 py-8 text-center hover:bg-teal-soft"
      >
        <Icon name="plus" size={28} className="text-teal-text" />
        <span className="font-semibold">{busy ? `Загружаем… осталось ${busy}` : 'Добавить фото'}</span>
        <span className="text-xs text-muted">
          С телефона или компьютера · {imgs.length} из {LIMITS.photosFree} · фото сжимаются автоматически
        </span>
      </label>
      )}

      {err && (
        <p role="alert" className="rounded-btn bg-coral-soft px-3 py-2 text-sm text-coral-text">
          {err}
        </p>
      )}
      {imgs.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {imgs.map((src, i) => (
            <li key={src} className="overflow-hidden rounded-btn bg-white shadow-soft">
              <div className="relative">
                <PropertyPhoto src={src} label={`Фото ${i + 1}`} className="aspect-[4/3]" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">Обложка</span>}
              </div>
              <div className="flex items-center justify-between px-1 py-1">
                <span className="flex">
                  <IconBtn label="Левее" disabled={i === 0} onClick={() => move(i, -1)}>
                    <Icon name="back" size={16} />
                  </IconBtn>
                  <IconBtn label="Правее" disabled={i === imgs.length - 1} onClick={() => move(i, 1)}>
                    <Icon name="chevron" size={16} />
                  </IconBtn>
                </span>
                <span className="flex">
                  {i > 0 && (
                    <IconBtn label="Сделать обложкой" onClick={() => makeMain(i)}>
                      <Icon name="star" size={16} />
                    </IconBtn>
                  )}
                  <IconBtn label="Удалить фото" onClick={() => remove(i)} danger>
                    <Icon name="close" size={16} />
                  </IconBtn>
                </span>
              </div>
            </li>
          ))}
          {full && (
            <li className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-btn border-2 border-dashed border-line bg-cream/60 p-3 text-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-muted">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              <span className="text-sm font-semibold leading-tight">Ещё до {LIMITS.photosMax - LIMITS.photosFree} фото — в «Хозяин Профи»</span>
              <span className="rounded-full bg-sand-soft px-2 py-0.5 text-xs font-semibold">Скоро</span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={`flex h-10 w-10 items-center justify-center rounded-full disabled:opacity-25 ${danger ? 'text-coral-text hover:bg-coral-soft' : 'hover:bg-cream'}`}>
      {children}
    </button>
  );
}

/* ---------- 3. Описание ---------- */
function AboutStep({ l, update }: StepProps) {
  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div>
          <Label htmlFor="title">Название</Label>
          <input id="title" value={l.title} onChange={(e) => update({ title: e.target.value })} maxLength={LIMITS.title[1]} placeholder={hintsFor(l.type).title} className={inputCls} />
          <p className="mt-1 text-right text-xs text-muted">
            {l.title.trim().length} / {LIMITS.title[1]}
          </p>
        </div>
        <div>
          <Label htmlFor="desc">Описание</Label>
          <textarea
            id="desc"
            value={l.description}
            onChange={(e) => update({ description: e.target.value })}
            maxLength={LIMITS.description[1]}
            rows={7}
            placeholder={hintsFor(l.type).description}
            className="mt-2 w-full rounded-btn border border-line bg-white px-4 py-3 text-base leading-relaxed outline-none focus:border-teal"
          />
          <p className="mt-1 text-right text-xs text-muted">
            {l.description.trim().length} / {LIMITS.description[1]}
          </p>
        </div>
      </Card>
      <Card>
        <Label>Вместимость</Label>
        {canHaveRooms(l.type) ? (
          // у гостиничных типов гостей считаем по номерам
          <p className="mt-2 rounded-btn bg-sand-soft px-3 py-2.5 text-sm text-ink">
            {hasRooms(l) ? (
              <>
                По номерам: <b>до {roomsGuests(l)} {plural(roomsGuests(l), ['гостя', 'гостей', 'гостей'])}</b> одновременно. Изменить — на шаге «Номера».
              </>
            ) : (
              <>Сколько гостей вы принимаете, посчитаем по номерам — добавьте их на следующем шаге «Номера».</>
            )}
          </p>
        ) : null}
        {!canHaveRooms(l.type) && (
          <div className="mt-2 divide-y divide-line">
            <Stepper label="Гостей" value={l.guestsMax} min={1} max={30} onChange={(v) => update({ guestsMax: v })} />
            <Stepper label="Спален" value={l.bedrooms} min={0} max={20} onChange={(v) => update({ bedrooms: v })} />
            <Stepper label="Санузлов" value={l.baths} min={0} max={10} onChange={(v) => update({ baths: v })} />
          </div>
        )}
        <div className="mt-4">
          <Label htmlFor="area" note="необязательно">
            {canHaveRooms(l.type) ? 'Площадь территории, м²' : 'Площадь, м²'}
          </Label>
          <input id="area" inputMode="numeric" value={l.areaM2 || ''} onChange={(e) => update({ areaM2: Math.min(5000, Number(e.target.value.replace(/\D/g, '')) || 0) })} placeholder="Например, 80" className={inputCls} />
        </div>
      </Card>
      <LanguagesCard l={l} update={update} />
    </div>
  );
}

/** На каких языках говорит хозяин: сначала основные, потом остальные */
function LanguagesCard({ l, update }: StepProps) {
  const [more, setMore] = useState(false);
  const chosen = l.hostLanguages?.length ? l.hostLanguages : ['ru'];
  const toggle = (id: string) => {
    const nextList = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    if (nextList.length) update({ hostLanguages: nextList });
  };
  const extra = HOST_LANGUAGES.filter((x) => !x.main);
  // дополнительные языки видны, если открыли список или какой-то уже выбран
  const showExtra = more || extra.some((x) => chosen.includes(x.id));
  const chip = (x: (typeof HOST_LANGUAGES)[number]) => {
    const on = chosen.includes(x.id);
    return (
      <button
        key={x.id}
        type="button"
        aria-pressed={on}
        onClick={() => toggle(x.id)}
        className={`flex h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold capitalize transition ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
      >
        {on && <Icon name="check" size={14} />}
        {x.label}
      </button>
    );
  };
  return (
    <Card>
      <Label note="гости увидят в карточке хозяина">На каких языках вы говорите</Label>
      <div className="mt-3 flex flex-wrap gap-2">{HOST_LANGUAGES.filter((x) => x.main).map(chip)}</div>
      {showExtra ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">{extra.map(chip)}</div>
      ) : (
        <button type="button" onClick={() => setMore(true)} className="mt-3 h-10 text-sm font-semibold text-teal-text underline-offset-4 hover:underline">
          Другие языки
        </button>
      )}
    </Card>
  );
}

/* ---------- 4. Удобства ---------- */
function AmenitiesStep({ l, update }: StepProps) {
  if (canHaveRooms(l.type)) return <FacilitiesStep l={l} update={update} />;
  const toggle = (id: AmenityId) => update({ amenities: l.amenities.includes(id) ? l.amenities.filter((a) => a !== id) : [...l.amenities, id] });
  return (
    <div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {AMENITY_ORDER.map((id) => {
        const on = l.amenities.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(id)}
            className={`flex min-h-14 items-center gap-2 rounded-btn border-2 px-3 py-2 text-left text-sm font-semibold transition ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal text-white' : 'border border-line'}`}>{on && <Icon name="check" size={14} />}</span>
            {amenities.find((a) => a.id === id)?.label}
          </button>
        );
      })}
    </div>
      <CustomOptionsEditor
        items={l.customAmenities ?? []}
        onChange={(customAmenities) => update({ customAmenities })}
        addLabel="Своё удобство"
        placeholder="Например: «Тапчан во дворе», «Самовар»"
      />
    </div>
  );
}

/* ---------- 4. На территории (пансионат, отель, хостел…) ---------- */
function FacilitiesStep({ l, update }: StepProps) {
  // Старые удобства объекта переносим в «На территории» при первом изменении
  const list = facilitiesOf(l);
  const save = (next: Facility[]) => update({ facilities: next, amenities: legacyAmenitiesLeft(l) });
  const get = (id: FacilityId) => list.find((f) => f.id === id);
  const toggle = (id: FacilityId) => save(get(id) ? list.filter((f) => f.id !== id) : [...list, { id }]);
  const setPaid = (id: FacilityId, paid: boolean) => save(list.map((f) => (f.id === id ? (paid ? { id, paid } : { id }) : f)));
  return (
    <div>
      <p className="text-sm text-muted">Что доступно всем гостям — пляж, столовая, бассейн, парковка. Что есть в самом номере, отмечается в «Номерах».</p>
      {FACILITY_GROUPS.map((g) => (
        <section key={g.id} className="mt-5">
          <h3 className="text-sm font-bold">{g.title}</h3>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FACILITIES.filter((f) => f.group === g.id).map((f) => {
              const cur = get(f.id);
              const on = !!cur;
              return (
                <div key={f.id} className={`rounded-btn border-2 transition ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}>
                  <button type="button" aria-pressed={on} onClick={() => toggle(f.id)} className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold">
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal text-white' : 'border border-line'}`}>{on && <Icon name="check" size={14} />}</span>
                    {f.label}
                  </button>
                  {on && (
                    <div className="flex gap-1 px-3 pb-2" role="group" aria-label={`${f.label}: оплата`}>
                      {[false, true].map((paid) => (
                        <button
                          key={String(paid)}
                          type="button"
                          aria-pressed={!!cur.paid === paid}
                          onClick={() => setPaid(f.id, paid)}
                          className={`h-8 rounded-full px-3 text-xs font-semibold ${!!cur.paid === paid ? 'bg-ink text-white' : 'bg-white text-muted ring-1 ring-line'}`}
                        >
                          {paid ? 'За доплату' : 'Бесплатно'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <CustomOptionsEditor
        items={l.customAmenities ?? []}
        onChange={(customAmenities) => update({ customAmenities })}
        addLabel="Своё на территории"
        placeholder="Например: «Тапчан у воды», «Прокат сапов»"
      />
    </div>
  );
}

/* ---------- 5. Занятия рядом ---------- */
function ActivitiesStep({ l, update }: StepProps) {
  const prices = l.experiencePrices ?? {};
  const toggle = (id: ExperienceId) => {
    const on = l.experiences.includes(id);
    update({ experiences: on ? l.experiences.filter((e) => e !== id) : [...l.experiences, id] });
  };
  const setPrice = (id: ExperienceId, v: number | undefined) => {
    const next = { ...prices };
    if (v === undefined) delete next[id];
    else next[id] = v;
    update({ experiencePrices: next });
  };
  return (
    <div>
    <ul className="grid gap-3 sm:grid-cols-2">
      {catalog.map((e) => {
        const on = l.experiences.includes(e.id);
        const own = prices[e.id];
        // цена не показывается: 0 — бесплатно, иначе платно (оплата на месте)
        const free = (own ?? e.price) === 0;
        return (
          <li key={e.id} className={`rounded-card border-2 p-3 transition ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white'}`}>
            <button type="button" aria-pressed={on} onClick={() => toggle(e.id)} className="flex w-full items-center gap-3 text-left">
              <span className="flex h-14 w-16 shrink-0 items-center justify-center">
                <Kapi pose={experiencePose(e.id)} height={56} className="h-14 w-auto" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{e.title}</span>
              </span>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal text-white' : 'border border-line'}`}>
                <Icon name={on ? 'check' : 'plus'} size={14} />
              </span>
            </button>
            {on && (
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-teal/20 pt-3">
                <div className="w-full">
                  <PaidToggle free={free} onChange={(f) => setPrice(e.id, f ? 0 : e.price > 0 ? undefined : 1)} />
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
      <CustomExperiencesEditor items={l.customExperiences ?? []} onChange={(customExperiences) => update({ customExperiences })} />
    </div>
  );
}

/**
 * Под полем цены: как увидит гость («≈ $51»). Если число похоже на доллары (меньше минимальной цены в сомах) —
 * подсказка с кнопкой «Это доллары — перевести в сомы» (округляем до 100 сом).
 */
function MoneyHint({ id, value, onFix }: { id: string; value: number; onFix: (kgs: number) => void }) {
  if (!value) return null;
  if (value < LIMITS.price[0]) {
    const kgs = Math.min(LIMITS.price[1], Math.round((value * KGS_PER_USD) / 100) * 100);
    return (
      <div id={id} role="status" className="mt-2 rounded-btn bg-coral-soft px-3 py-2.5 text-sm text-ink">
        <p>
          <b>{value} сом</b> — слишком мало за сутки. Может, вы ввели цену в долларах?
        </p>
        <button type="button" onClick={() => onFix(kgs)} className="mt-2 h-9 rounded-full bg-white px-3.5 text-sm font-semibold text-coral-text shadow-sm hover:bg-cream">
          Да, это ${value} → {formatPrice(kgs, 'KGS')}
        </button>
      </div>
    );
  }
  return (
    <p id={id} className="mt-1.5 text-sm text-muted">
      Гость увидит: {formatPrice(value, 'KGS')} или ≈ {formatPrice(value, 'USD')}
    </p>
  );
}

/* ---------- 6. Цена и правила ---------- */
function PriceStep({ l, update }: StepProps) {
  const money = (v: string, max: number) => Math.min(max, Number(v.replace(/\D/g, '')) || 0);
  const p = l.pricePerNight;
  return (
    <div className="space-y-6">
      <Card>
        <p className="mb-4 flex items-start gap-2 rounded-btn bg-sand-soft px-3 py-2.5 text-sm text-ink">
          <span aria-hidden="true" className="font-bold">с</span>
          <span>
            Все цены вводите <b>в сомах</b>. Гостям, которые выбрали доллары, тенге или рубли, сайт сам пересчитает по курсу Нацбанка.
          </span>
        </p>
        {canHaveRooms(l.type) ? (
          <p className="rounded-btn border border-line px-3 py-2.5 text-sm text-ink">
            Цены за сутки, в выходные и по сезонам задаются <b>у каждой категории номеров</b> — на шаге «Номера».{hasRooms(l) && <> Гости увидят цену «от {formatPrice(l.pricePerNight, 'KGS')}».</>}
          </p>
        ) : (
        <>
        <Label htmlFor="price">Цена за сутки, в сомах</Label>
        <div className="relative">
          <input id="price" inputMode="numeric" value={p || ''} onChange={(e) => update({ pricePerNight: money(e.target.value, LIMITS.price[1]) })} placeholder="Например, 4500" aria-describedby="price-hint" className={`${inputCls} pr-16 text-xl font-bold`} />
          <span className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted">сом</span>
        </div>
        <MoneyHint id="price-hint" value={p} onFix={(v) => update({ pricePerNight: v })} />
        <div className="mt-5">
          <Label htmlFor="weekend" note="необязательно">
            Цена в выходные — сутки с пятницы и с субботы
          </Label>
          <div className="relative">
            <input id="weekend" inputMode="numeric" value={l.weekendPrice || ''} onChange={(e) => update({ weekendPrice: money(e.target.value, LIMITS.price[1]) || undefined })} placeholder={p ? `Как в будни — ${p}` : 'Как в будни'} aria-describedby="weekend-hint" className={`${inputCls} pr-16`} />
            <span className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted">сом</span>
          </div>
          <MoneyHint id="weekend-hint" value={l.weekendPrice ?? 0} onFix={(v) => update({ weekendPrice: v })} />
        </div>
        </>
        )}
        <div className="mt-5">
          <Label htmlFor="cleaning" note="необязательно">
            Уборка, один раз за проживание
          </Label>
          <div className="relative">
            <input id="cleaning" inputMode="numeric" value={l.cleaningFee || ''} onChange={(e) => update({ cleaningFee: money(e.target.value, 100_000) })} placeholder="0" className={`${inputCls} pr-16`} />
            <span className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted">сом</span>
          </div>
        </div>
      </Card>
      {!canHaveRooms(l.type) && <SeasonsCard l={l} update={update} />}
      <Card>
        <Label note="необязательно">Доплаты</Label>
        <p className="mt-1 text-sm text-muted">Что гость оплачивает отдельно по договорённости: питомец, трансфер, ранний заезд, дрова для бани…</p>
        <CustomOptionsEditor items={l.customFees ?? []} onChange={(customFees) => update({ customFees })} addLabel="Своя доплата" placeholder="Например: «Доплата за питомца»" withPrice />
      </Card>
      <Card>
        <Label>Правила</Label>
        <div className="mt-2 divide-y divide-line">
          <Stepper label="Минимум суток" value={l.minNights ?? 1} min={1} max={30} onChange={(v) => update({ minNights: v })} />
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={l.freeCancellation} onChange={(e) => update({ freeCancellation: e.target.checked })} className="mt-1 h-5 w-5 accent-teal" />
          <span>
            <span className="block font-semibold">Бесплатная отмена до заезда</span>
            <span className="text-sm text-muted">Гости чаще отправляют запросы, если можно отменить без потерь</span>
          </span>
        </label>
      </Card>
      <Card>
        <Label note="необязательно">Правила дома</Label>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {houseRules.map((r) => {
            const on = (l.rules ?? []).includes(r.id);
            const toggle = (id: RuleId) => update({ rules: on ? (l.rules ?? []).filter((x) => x !== id) : [...(l.rules ?? []), id] });
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(r.id)}
                className={`flex min-h-12 items-center gap-2 rounded-btn border-2 px-3 py-2 text-left text-sm font-semibold transition ${on ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${on ? 'bg-teal text-white' : 'border border-line'}`}>{on && <Icon name="check" size={14} />}</span>
                {r.label}
              </button>
            );
          })}
        </div>
        <CustomOptionsEditor items={l.customRules ?? []} onChange={(customRules) => update({ customRules })} addLabel="Своё правило" placeholder="Например: «Обувь снимаем у входа в юрту»" />
      </Card>
      <p className="text-center text-sm text-muted">Оплата — напрямую вам при заселении. Сервис бесплатный, комиссии нет.</p>
    </div>
  );
}

/** Особые цены на даты: праздники, сезон — всё задаёт хозяин */
function SeasonsCard({ l, update }: StepProps) {
  const list = l.seasonalPrices ?? [];
  const today = toISODate(new Date());
  const set = (next: SeasonalPrice[]) => update({ seasonalPrices: next });
  const patch = (id: string, p: Partial<SeasonalPrice>) => set(list.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const add = () =>
    set([...list, { id: `s-${Date.now().toString(36)}`, label: '', from: today, to: today, price: l.pricePerNight || 0 }]);
  return (
    <Card>
      <Label note="необязательно">Особые цены на даты</Label>
      <p className="mt-1 text-sm text-muted">Например, Новый год, Нооруз или июль–август. В эти дни гость увидит вашу цену вместо обычной.</p>
      <ul className="mt-4 space-y-3">
        {list.map((s) => {
          const bad = s.to < s.from;
          return (
            <li key={s.id} className="rounded-btn border border-line p-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Название периода"
                  value={s.label}
                  maxLength={40}
                  onChange={(e) => patch(s.id, { label: e.target.value })}
                  placeholder="Название, например «Новый год»"
                  className="h-11 min-w-0 flex-1 rounded-btn border border-line bg-white px-3 outline-none focus:border-teal"
                />
                <button type="button" aria-label="Удалить период" onClick={() => set(list.filter((x) => x.id !== s.id))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-coral-text hover:bg-coral-soft">
                  <Icon name="close" size={18} />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="text-xs text-muted">
                  С
                  <input type="date" value={s.from} min={today} onChange={(e) => patch(s.id, { from: e.target.value })} className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-sm text-ink outline-none focus:border-teal" />
                </label>
                <label className="text-xs text-muted">
                  По (включительно)
                  <input type="date" value={s.to} min={s.from || today} onChange={(e) => patch(s.id, { to: e.target.value })} className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-sm text-ink outline-none focus:border-teal" />
                </label>
                <label className="col-span-2 text-xs text-muted sm:col-span-1">
                  Цена за сутки, сом
                  <input
                    inputMode="numeric"
                    value={s.price || ''}
                    onChange={(e) => patch(s.id, { price: Math.min(LIMITS.price[1], Number(e.target.value.replace(/\D/g, '')) || 0) })}
                    className="mt-1 h-11 w-full rounded-btn border border-line bg-white px-2 text-right text-sm font-semibold text-ink outline-none focus:border-teal"
                  />
                </label>
              </div>
              {bad ? (
                <p className="mt-2 text-xs font-semibold text-coral-text">Дата окончания раньше начала</p>
              ) : (
                s.from && s.to && <p className="mt-2 text-xs text-muted">{formatRange(s.from, s.to)}</p>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={add} className="mt-3 flex h-11 items-center gap-2 rounded-btn border border-dashed border-teal px-4 text-sm font-semibold text-teal-text hover:bg-teal-soft">
        <Icon name="plus" size={16} /> Добавить период
      </button>
    </Card>
  );
}

/* ---------- 8. Публикация ---------- */
function PublishStep({ l, update, issues, go, onSaveDraft }: StepProps & { issues: { step: StepId; text: string }[]; go: (s: StepId) => void; onSaveDraft: () => void }) {
  const ready = issues.length === 0;
  const phone = usePhoneGate('Чтобы опубликовать объявление, подтвердите номер телефона.');
  return (
    <div className="space-y-6">
      {!ready && (
        <Card>
          <p className="font-semibold">Осталось заполнить</p>
          <ul className="mt-3 space-y-2">
            {issues.map((i) => (
              <li key={i.text}>
                <button type="button" onClick={() => go(i.step)} className="flex w-full items-center justify-between gap-3 rounded-btn bg-sand-soft px-4 py-3 text-left text-sm hover:bg-sand">
                  <span>
                    <span className="block text-xs font-semibold text-muted">{stepsFor(l).find((s) => s.id === i.step)?.title}</span>
                    {i.text}
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold text-muted">Так карточку увидят гости</p>
        <div className="max-w-sm">
          <PropertyCard property={normalize(l)} />
        </div>
      </div>

      <Card>
        {l.status === 'blocked' ? (
          <div className="rounded-btn bg-coral-soft p-3 text-sm">
            <p className="font-semibold text-coral-text">Снято модератором{l.moderation?.reason ? `: ${l.moderation.reason}` : ''}</p>
            <p className="mt-1 text-ink/80">Исправьте объявление, затем на странице объекта нажмите «Отправить на проверку».</p>
          </div>
        ) : l.status === 'published' ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold text-teal-text">
              <Icon name="check" /> Опубликовано — объявление в поиске
            </p>
            <button type="button" onClick={() => update({ status: 'hidden' })} className="btn-3d-light h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-muted">
              Скрыть из поиска
            </button>
          </div>
        ) : (
          <>
            {l.status === 'draft' && (
              <button
                type="button"
                onClick={onSaveDraft}
                className="btn-3d-light mb-3 h-12 w-full rounded-btn border border-line bg-white text-base font-semibold hover:border-muted"
              >
                Сохранить черновик
              </button>
            )}
            <button
              type="button"
              disabled={!ready}
              onClick={() => phone.guard(() => update({ status: 'published' }))}
              className="btn-3d h-13 w-full rounded-btn bg-coral py-3.5 text-base font-semibold text-white hover:bg-coral-dark disabled:opacity-50"
            >
              {l.status === 'hidden' ? 'Вернуть в поиск' : 'Опубликовать'}
            </button>
            {!ready && <p className="mt-2 text-center text-xs text-muted">Кнопка станет активной, когда всё будет заполнено</p>}
          </>
        )}
        <Link href={routes.property(l.id)} className="mt-3 flex h-11 items-center justify-center gap-2 rounded-btn text-sm font-semibold text-teal-text hover:bg-teal-soft">
          Посмотреть как гость
        </Link>
      </Card>
      {phone.dialog}
    </div>
  );
}
