'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CategoryId, SearchFilters } from '@solnce/types';
import { categories, filterProperties, getProperties, plural } from '@solnce/api-client';
import { PropertyCard } from './PropertyCard';
import { FiltersPanel, countActive } from './FiltersPanel';
import { MapView } from './MapView';
import { Icon, KitIcon } from './Icon';
import { AdBlock } from '@/components/AdBlock';
import { useAds } from '@/lib/ads';
import { SearchPanel } from './SearchPanel';
import { InstallApp } from './InstallApp';
import { RadarButton } from './RadarButton';
import { AfterPause } from '@/components/AfterPause';
import { HeroSlides } from './HeroSlides';
import { track, trackSearch } from '@/lib/track';
import { forGuests } from '@/lib/db';
import { hasCriteria } from '@/lib/radars';
import { BeFirstHost } from './BeFirstHost';


/** Рекламные блоки на главной пока скрыты (решение 9 декабря 2026); раздел в админке работает. Вернуть — true */
const SHOW_ADS = false;

/** Названия фильтров для статистики поиска */
const FILTER_NAMES: Record<string, string> = {
  category: 'Подборка',
  priceMin: 'Цена от',
  priceMax: 'Цена до',
  types: 'Тип жилья',
  amenities: 'Удобства',
  freeCancellation: 'Бесплатная отмена',
  guests: 'Гости',
  checkIn: 'Даты',
  checkOut: 'Даты',
};

export function SearchExplorer() {
  // примеры прячем там, где настоящих объявлений уже достаточно
  const all = forGuests(getProperties());
  const [filters, setFilters] = useState<SearchFilters>({});
  const { ads } = useAds();
  // даты и гости из поиска передаём в объявление
  const linkQuery = [
    filters.checkIn && filters.checkOut ? `checkIn=${filters.checkIn}&checkOut=${filters.checkOut}` : '',
    filters.guests ? `guests=${filters.guests}` : '',
  ]
    .filter(Boolean)
    .join('&');
  const [view, setView] = useState<'list' | 'map'>('list');
  // по нажатию «Карта» — плавно прокручиваем к карте, чтобы она встала по центру экрана
  const mapRef = useRef<HTMLDivElement>(null);
  const [focusMap, setFocusMap] = useState(0);
  useEffect(() => {
    if (!focusMap || view !== 'map') return;
    const id = requestAnimationFrame(() => mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    return () => cancelAnimationFrame(id);
  }, [focusMap, view]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  // «Смотреть варианты» из радара: /?radar={…фильтры…}
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('radar');
    if (!raw) return;
    try {
      const f = JSON.parse(raw) as SearchFilters;
      if (f && typeof f === 'object') setFilters(f);
    } catch {
      /* битая ссылка — обычный поиск */
    }
    setTimeout(() => document.getElementById('rezultaty')?.scrollIntoView({ block: 'start' }), 100);
  }, []);

  const items = useMemo(() => filterProperties(all, filters), [all, filters]);
  const active = countActive(filters);
  // выбраны место, даты, подборка или фильтры — есть что сбросить
  const narrowed = hasCriteria(filters);

  const setCategory = (id: CategoryId) => {
    if (filters.category !== id) track('category', { props: { cat: categories.find((c) => c.id === id)?.label ?? id } });
    setFilters((f) => ({ ...f, category: f.category === id ? null : id }));
  };

  // статистика поиска: что ищут и сколько нашлось (пустые результаты — сигнал, чего не хватает)
  useEffect(() => {
    const used = Object.entries(filters)
      .filter(([k, v]) => k !== 'query' && v != null && v !== '' && v !== false && !(Array.isArray(v) && !v.length))
      .map(([k]) => FILTER_NAMES[k] ?? k)
      .filter((n, i, a) => a.indexOf(n) === i);
    const q = (filters.query ?? '').trim();
    if (!q && !used.length) return;
    trackSearch({ q: q.slice(0, 60), found: items.length, used, filters: used.join(', ') });
  }, [filters, items.length]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-8">
      <section
        id="poisk"
        className="relative -mx-4 scroll-mt-24 overflow-x-clip px-4 pb-3 pt-4 md:mx-0 md:overflow-visible md:px-0 md:pb-6 md:pt-14 lg:mt-6 lg:flex lg:min-h-[460px] lg:flex-col lg:justify-end lg:overflow-visible lg:rounded-[32px] lg:px-12 lg:pb-12 lg:pt-16"
      >
        {/* на компьютере — баннер: сменяющиеся кадры (вода, город, горы), заголовок и поиск одной строкой */}
        <div aria-hidden="true" className="absolute inset-0 hidden overflow-hidden rounded-[32px] lg:block">
          <HeroSlides />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,47,53,0.05)_0%,rgba(10,47,53,0.15)_45%,rgba(10,47,53,0.55)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,47,53,0.38)_0%,rgba(10,47,53,0.12)_45%,rgba(10,47,53,0)_70%)]" />
        </div>
        <h1 className="sr-only lg:not-sr-only lg:relative lg:max-w-[720px] lg:font-display lg:text-[52px] lg:font-bold lg:leading-[1.08] lg:text-white lg:[text-shadow:0_2px_18px_rgba(10,47,53,0.45)]">
          Жильё напрямую у хозяев
        </h1>
        <p className="hidden lg:relative lg:mt-3 lg:mb-8 lg:block lg:text-lg lg:font-medium lg:text-white/90 lg:[text-shadow:0_1px_10px_rgba(10,47,53,0.5)]">
          Посуточно и надолго · без комиссии · договариваетесь с хозяином в чате
        </p>
        <div className="relative max-w-[760px] lg:max-w-none">
          <SearchPanel
            filters={filters}
            onChange={setFilters}
            onSubmit={() => document.getElementById('rezultaty')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
        </div>
      </section>

      <div className="mt-1 max-w-[760px] empty:hidden md:mt-2 lg:hidden">
        <InstallApp />
      </div>

      <nav aria-label="Категории" className="no-scrollbar -mx-4 mt-2 flex gap-1 overflow-x-auto px-4 pb-1 pt-2 md:mx-0 md:mt-6 md:gap-6 md:px-0 md:pb-2 lg:mt-10 lg:justify-center lg:gap-12">
        {categories.map((c) => {
          const on = filters.category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => setCategory(c.id)}
              className="group flex min-w-[80px] shrink-0 flex-col items-center gap-1.5 rounded-btn px-1 py-1 md:min-w-[92px] md:gap-2.5 focus-visible:outline-2 focus-visible:outline-teal"
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full bg-white transition md:h-16 md:w-16 duration-200 group-hover:-translate-y-0.5 ${
                  on
                    ? 'shadow-[0_0_0_3px_rgba(0,168,150,0.22),0_8px_24px_rgba(0,168,150,0.35)]'
                    : 'shadow-[0_6px_18px_rgba(10,47,53,0.10)] group-hover:shadow-[0_8px_22px_rgba(10,47,53,0.16)]'
                }`}
              >
                <KitIcon name={c.icon} size={32} />
              </span>
              <span className={`whitespace-nowrap text-sm ${on ? 'font-semibold text-ink' : 'font-medium text-ink/80'}`}>{c.label}</span>
            </button>
          );
        })}
      </nav>

      {/* на телефоне — лента карточек вбок, чтобы реклама не растягивала страницу */}
      {SHOW_ADS && ads.length > 0 && (
      <section aria-label="Реклама" className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-8 md:grid md:grid-cols-[1.4fr_1fr_1fr] md:gap-4 md:overflow-visible md:px-0">
        {ads.map((ad, i) => (
          <div key={ad.id} className={`shrink-0 snap-start md:w-auto ${ads.length > 1 ? 'w-[86%]' : 'w-full'}`}>
            <AdBlock ad={ad} large={i === 0} />
          </div>
        ))}
      </section>
      )}

      {/* фильтры и «список / карта» — на одной строке, количество вариантов — ниже по центру */}
      <div id="rezultaty" className="sticky top-[65px] z-30 scroll-mt-20 -mx-4 mt-3 bg-cream/95 px-4 pb-1.5 pt-2 backdrop-blur md:mx-0 md:mt-8 md:px-0 md:pb-2 md:pt-3">
        <div className="flex items-center justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr]">
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className="flex h-[42px] md:justify-self-start items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-sm font-semibold hover:border-muted sm:h-[46px] md:gap-2 md:px-4"
        >
          <Icon name="filter" size={18} />
          Фильтры
          {active > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-xs text-white">{active}</span>}
        </button>
        {/* компьютер: количество посередине, в такой же плашке, как «Фильтры» */}
        <p className="hidden h-[46px] items-center rounded-full border border-line bg-white px-5 text-sm font-semibold md:flex" aria-live="polite">
          {items.length} {plural(items.length, ['вариант', 'варианта', 'вариантов'])}
        </p>
        <div role="group" aria-label="Вид" className="flex rounded-full md:justify-self-end border border-line bg-white p-1">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                if (v === 'map') setFocusMap((n) => n + 1);
              }}
              aria-label={v === 'list' ? 'Список' : 'Карта'}
              className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold sm:h-9 sm:px-3 ${view === v ? 'bg-ink text-white' : 'text-ink'}`}
            >
              <Icon name={v} size={16} />
              <span className="hidden min-[400px]:inline">{v === 'list' ? 'Список' : 'Карта'}</span>
            </button>
          ))}
        </div>
        </div>
        <p className="mt-1.5 text-center text-sm font-medium text-muted md:hidden" aria-live="polite">
          {items.length} {plural(items.length, ['вариант', 'варианта', 'вариантов'])}
        </p>
      </div>

      {items.length > 0 && (
        <>
          <BeFirstHost />
          <div className="mb-2 md:mb-3">
            <RadarButton filters={filters} />
          </div>
        </>
      )}

      {items.length === 0 ? (
        <AfterPause ms={600}>
          <div className="my-16 rounded-card bg-white p-10 text-center shadow-soft">
            <p className="font-display text-2xl font-bold">Ничего не нашлось</p>
            <p className="mt-2 text-muted">
              Uplace только открылся — объявления появляются каждый день.{' '}
              {narrowed
                ? 'Уберите часть фильтров или включите радар: сообщим, когда появится подходящее.'
                : 'Укажите место и даты в поиске — радар сообщит, когда появится жильё.'}
            </p>
            {narrowed && (
              <button type="button" onClick={() => setFilters({})} className="btn-3d mt-5 h-11 rounded-btn bg-coral px-6 font-semibold text-white">
                Сбросить фильтры
              </button>
            )}
            <RadarButton filters={filters} empty />
            <BeFirstHost compact />
          </div>
        </AfterPause>
      ) : view === 'list' ? (
        <div className="grid gap-7 pb-10 pt-1 sm:grid-cols-2 sm:gap-8 md:pb-16 md:pt-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} linkQuery={linkQuery} />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 pb-16 pt-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="order-2 grid content-start gap-5 sm:grid-cols-2 lg:order-1">
            {items.map((p) => (
              <div key={p.id} onMouseEnter={() => setSelected(p.id)}>
                <PropertyCard property={p} compact linkQuery={linkQuery} />
              </div>
            ))}
          </div>
          <div ref={mapRef} className="order-1 h-fit scroll-mt-20 lg:sticky lg:top-[136px] lg:order-2">
            <MapView items={items} selected={selected} onSelect={setSelected} mapClassName="h-[60vh] lg:h-[calc(100vh-160px)]" />
          </div>
        </div>
      )}

      <FiltersPanel open={filtersOpen} onClose={() => setFiltersOpen(false)} all={all} filters={filters} onChange={setFilters} />
    </div>
  );
}
