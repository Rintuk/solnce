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


export function SearchExplorer() {
  const all = getProperties();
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

  const setCategory = (id: CategoryId) => setFilters((f) => ({ ...f, category: f.category === id ? null : id }));

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-8">
      <section id="poisk" className="-mx-4 scroll-mt-24 overflow-x-clip px-4 pb-6 pt-10 md:mx-0 md:overflow-visible md:px-0 md:pt-14">
        <h1 className="sr-only">Поиск жилья у моря</h1>
        <div className="max-w-[760px]">
          <SearchPanel
            filters={filters}
            onChange={setFilters}
            onSubmit={() => document.getElementById('rezultaty')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
        </div>
      </section>

      <div className="mt-2 max-w-[760px] empty:hidden">
        <InstallApp />
      </div>

      <nav aria-label="Категории" className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 pt-2 md:mx-0 md:gap-6 md:px-0">
        {categories.map((c) => {
          const on = filters.category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => setCategory(c.id)}
              className="group flex min-w-[92px] shrink-0 flex-col items-center gap-2.5 rounded-btn px-1 py-1 focus-visible:outline-2 focus-visible:outline-teal"
            >
              <span
                className={`flex h-16 w-16 items-center justify-center rounded-full bg-white transition duration-200 group-hover:-translate-y-0.5 ${
                  on
                    ? 'shadow-[0_0_0_3px_rgba(0,168,150,0.22),0_8px_24px_rgba(0,168,150,0.35)]'
                    : 'shadow-[0_6px_18px_rgba(10,47,53,0.10)] group-hover:shadow-[0_8px_22px_rgba(10,47,53,0.16)]'
                }`}
              >
                <KitIcon name={c.icon} size={34} />
              </span>
              <span className={`whitespace-nowrap text-sm ${on ? 'font-semibold text-ink' : 'font-medium text-ink/80'}`}>{c.label}</span>
            </button>
          );
        })}
      </nav>

      <section aria-label="Реклама" className="mt-8 grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]">
        {ads.map((ad, i) => (
          <AdBlock key={ad.id} ad={ad} large={i === 0} />
        ))}
      </section>

      <div id="rezultaty" className="sticky top-[65px] z-30 scroll-mt-20 -mx-4 mt-8 flex flex-wrap items-center gap-3 bg-cream/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
        <p className="mr-auto text-sm font-medium text-muted" aria-live="polite">
          {items.length} {plural(items.length, ['вариант', 'варианта', 'вариантов'])}
        </p>
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-muted"
        >
          <Icon name="filter" size={18} />
          Фильтры
          {active > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-xs text-white">{active}</span>}
        </button>
        <div role="group" aria-label="Вид" className="flex rounded-full border border-line bg-white p-1">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                if (v === 'map') setFocusMap((n) => n + 1);
              }}
              className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${view === v ? 'bg-ink text-white' : 'text-ink'}`}
            >
              <Icon name={v} size={16} />
              {v === 'list' ? 'Список' : 'Карта'}
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 && (
        <div className="mb-3">
          <RadarButton filters={filters} />
        </div>
      )}

      {items.length === 0 ? (
        <div className="my-16 rounded-card bg-white p-10 text-center shadow-soft">
          <p className="font-display text-2xl font-bold">Ничего не нашлось</p>
          <p className="mt-2 text-muted">Попробуйте убрать часть фильтров или выбрать другую категорию.</p>
          <button type="button" onClick={() => setFilters({})} className="btn-3d mt-5 h-11 rounded-btn bg-coral px-6 font-semibold text-white">
            Сбросить фильтры
          </button>
          <RadarButton filters={filters} empty />
        </div>
      ) : view === 'list' ? (
        <div className="grid gap-5 pb-16 pt-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
