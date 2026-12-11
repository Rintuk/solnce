'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap, Marker, StyleSpecification } from 'maplibre-gl';
import { MAP_STYLE_URL, brandMapStyle } from '@solnce/design-tokens';

type MapLib = typeof import('maplibre-gl');

let libPromise: Promise<MapLib> | null = null;
let stylePromise: Promise<StyleSpecification> | null = null;

/** maplibre-gl грузим только в браузере; стиль скачиваем один раз за сессию */
export function loadMap(): Promise<[MapLib, StyleSpecification]> {
  libPromise ??= import('maplibre-gl');
  stylePromise ??= fetch(MAP_STYLE_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`Стиль карты: ${r.status}`);
      return r.json();
    })
    .then((s) => brandMapStyle(s) as StyleSpecification)
    .catch((e) => {
      stylePromise = null;
      throw e;
    });
  return Promise.all([libPromise, stylePromise]);
}

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  label: string;
  ariaLabel: string;
  /** Платное выделение («Хозяин Профи»): коралловая обводка и точка перед ценой, размер как у обычной метки */
  top?: boolean;
}

const PIN_BASE =
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-bold leading-tight shadow-md transition-transform whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-teal';
const PIN_ON = 'scale-110 border-ink bg-ink text-white';
const PIN_OFF = 'border-line bg-white text-ink hover:scale-105';
/** Метка с платным выделением: та же форма, коралловая обводка и тёмно-коралловый текст */
const PIN_TOP_OFF = 'border-2 border-coral bg-white text-coral-text hover:scale-105';
const TOP_DOT = '<span aria-hidden="true" style="width:7px;height:7px;border-radius:9999px;background:#FF6B4A;flex:none"></span>';

export function BrandMap({
  pins = [],
  selected = null,
  onSelect,
  area,
  className = '',
  ariaLabel = 'Карта',
  interactive = true,
}: {
  pins?: MapPin[];
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  /** Круг «район» вместо точного адреса */
  area?: { lat: number; lng: number; polygon: GeoJSON.Feature };
  className?: string;
  ariaLabel?: string;
  interactive?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLButtonElement }>());
  const lib = useRef<MapLib | null>(null);
  const onSelectRef = useRef(onSelect);
  const fitRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  onSelectRef.current = onSelect;

  // Создание карты
  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    const ms = markers.current;
    loadMap()
      .then(([ml, style]) => {
        if (cancelled || !box.current) return;
        lib.current = ml;
        const m = new ml.Map({
          container: box.current,
          style,
          center: area ? [area.lng, area.lat] : [60, 25],
          zoom: area ? 13.5 : 1.3,
          attributionControl: { compact: true },
          cooperativeGestures: !interactive,
          dragRotate: false,
          pitchWithRotate: false,
          locale: {
            'NavigationControl.ZoomIn': 'Приблизить',
            'NavigationControl.ZoomOut': 'Отдалить',
            'CooperativeGesturesHandler.WindowsHelpText': 'Чтобы изменить масштаб, крутите колесо с нажатым Ctrl',
            'CooperativeGesturesHandler.MacHelpText': 'Чтобы изменить масштаб, крутите колесо с нажатым ⌘',
            'CooperativeGesturesHandler.MobileHelpText': 'Двигайте карту двумя пальцами',
          },
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        m.touchZoomRotate.disableRotation();
        m.on('click', (e) => {
          if ((e.originalEvent.target as HTMLElement).closest('[data-pin]')) return;
          onSelectRef.current?.(null);
        });
        m.on('load', () => {
          if (area) {
            m.addSource('area', { type: 'geojson', data: area.polygon });
            m.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': '#00A896', 'fill-opacity': 0.18 } });
            m.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': '#00796B', 'line-width': 2 } });
          }
          setStatus('ready');
        });
        m.on('error', (e) => console.warn('[карта]', e.error?.message));
        // Блок может поменять размер после создания (сетка, переключение вида)
        ro = new ResizeObserver(() => {
          m.resize();
          fitRef.current?.();
        });
        ro.observe(box.current);
        map.current = m;
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
      ro?.disconnect();
      ms.forEach(({ marker }) => marker.remove());
      ms.clear();
      map.current?.remove();
      map.current = null;
    };
    // area/interactive задаются один раз при создании
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Метки с ценами: синхронизация с фильтрами
  useEffect(() => {
    const m = map.current;
    const ml = lib.current;
    if (!m || !ml || status !== 'ready') return;
    const ids = new Set(pins.map((p) => p.id));
    markers.current.forEach((v, id) => {
      if (!ids.has(id)) {
        v.marker.remove();
        markers.current.delete(id);
      }
    });
    for (const p of pins) {
      if (markers.current.has(p.id)) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.pin = p.id;
      if (p.top) {
        el.innerHTML = TOP_DOT;
        el.append(p.label);
        el.dataset.top = '1';
      } else el.textContent = p.label;
      el.setAttribute('aria-label', p.ariaLabel);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectRef.current?.(p.id);
      });
      // Обёртку позиционирует MapLibre (свой класс), стили меняем только у кнопки внутри
      const wrap = document.createElement('div');
      wrap.appendChild(el);
      const marker = new ml.Marker({ element: wrap, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(m);
      markers.current.set(p.id, { marker, el });
    }
    const fit = (animate: boolean) => {
      if (!pins.length) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const b = new ml.LngLatBounds();
      pins.forEach((p) => b.extend([p.lng, p.lat]));
      m.resize();
      m.fitBounds(b, { padding: { top: 60, bottom: 140, left: 70, right: 70 }, maxZoom: 13, duration: animate && !reduce ? 700 : 0 });
    };
    fitRef.current = () => fit(false);
    fit(true);
  }, [pins, status]);

  // Выделенная метка
  useEffect(() => {
    markers.current.forEach(({ el, marker }, id) => {
      const on = id === selected;
      const top = el.dataset.top === '1';
      el.className = `${PIN_BASE} ${on ? PIN_ON : top ? PIN_TOP_OFF : PIN_OFF}`;
      el.setAttribute('aria-pressed', String(on));
      marker.getElement().style.zIndex = on ? '3' : top ? '2' : '1';
    });
  }, [selected, pins, status]);

  return (
    <div className={`${/\babsolute\b/.test(className) ? '' : 'relative'} overflow-hidden rounded-card bg-[#F6F1E7] ${className}`}>
      {/* MapLibre сам ставит контейнеру position:relative, поэтому размер — через h-full */}
      <div ref={box} className="h-full w-full" role="region" aria-label={ariaLabel} />
      {status === 'loading' && <p className="absolute inset-0 grid place-items-center text-sm text-muted">Загружаем карту…</p>}
      {status === 'error' && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted">Карта сейчас недоступна. Проверьте интернет — список вариантов работает и без неё.</p>
      )}
    </div>
  );
}
