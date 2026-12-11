'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap } from 'maplibre-gl';
import type { HostListing } from '@solnce/types';
import { regions, settlements } from '@solnce/api-client';
import { loadMap } from '@/components/BrandMap';

/** Расстояние между точками, метры */
function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Центр выбранного посёлка (или области) — откуда начинаем искать точку */
function placeCenter(l: HostListing): { lat: number; lng: number; known: boolean } {
  const s = settlements.find((x) => x.name.toLowerCase() === l.settlement.trim().toLowerCase());
  if (s) return { lat: s.lat, lng: s.lng, known: true };
  const r = regions.find((x) => x.name === l.region);
  if (r) return { lat: r.lat, lng: r.lng, known: false };
  return { ...l.location, known: false };
}

// Спутниковые снимки Esri World Imagery (бесплатно, с подписью источника)
const SAT_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/**
 * Точка на карте: метка в центре, хозяин двигает карту под ней (как в такси).
 * Точку не ставим сами — только по кнопке, чтобы случайная прокрутка ничего не меняла.
 */
export function PinPicker({ l, update }: { l: HostListing; update: (patch: Partial<HostListing>) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const pinnedRef = useRef(!!l.pinned);
  const updateRef = useRef(update);
  updateRef.current = update;
  pinnedRef.current = !!l.pinned;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [sat, setSat] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');
  const center = placeCenter(l);

  useEffect(() => {
    let cancelled = false;
    const start = l.pinned ? l.location : placeCenter(l);
    loadMap()
      .then(([ml, style]) => {
        if (cancelled || !box.current) return;
        const m = new ml.Map({
          container: box.current,
          style,
          center: [start.lng, start.lat],
          zoom: l.pinned ? 15 : 13,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          locale: { 'NavigationControl.ZoomIn': 'Приблизить', 'NavigationControl.ZoomOut': 'Отдалить' },
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        m.touchZoomRotate.disableRotation();
        m.on('load', () => {
          m.addSource('sat', { type: 'raster', tiles: [SAT_TILES], tileSize: 256, maxzoom: 19, attribution: 'Снимки © Esri' });
          m.addLayer({ id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } });
          // подпись источников — свёрнутой кнопкой «i», иначе закрывает пол-карты
          const at = box.current?.querySelector('.maplibregl-ctrl-attrib');
          at?.classList.remove('maplibregl-compact-show');
          at?.removeAttribute('open');
          setStatus('ready');
        });
        // точка уже поставлена — двигаем её вместе с картой
        m.on('moveend', () => {
          if (!pinnedRef.current) return;
          const c = m.getCenter();
          updateRef.current({ location: { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) } });
        });
        map.current = m;
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // карта создаётся один раз
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // сменили посёлок, а точки ещё нет — переносим карту туда
  useEffect(() => {
    if (!map.current || l.pinned) return;
    map.current.jumpTo({ center: [center.lng, center.lat], zoom: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l.settlement, l.region]);

  useEffect(() => {
    if (status === 'ready') map.current?.setLayoutProperty('sat', 'visibility', sat ? 'visible' : 'none');
  }, [sat, status]);

  const setHere = () => {
    const m = map.current;
    if (!m) return;
    const c = m.getCenter();
    update({ pinned: true, location: { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) } });
  };

  const locate = () => {
    setGeoMsg('');
    if (!navigator.geolocation) return setGeoMsg('Телефон не даёт определить место — подвиньте карту вручную.');
    setGeoMsg('Определяем…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMsg('');
        map.current?.jumpTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 16 });
        update({ pinned: true, location: { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) } });
      },
      () => setGeoMsg('Не получилось определить место. Разрешите доступ к геопозиции или подвиньте карту вручную.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const far = l.pinned && center.known ? distM(l.location, center) > 30_000 : false;

  return (
    <div className="mt-5">
      <p className="font-semibold">
        Точка на карте <span className="text-sm font-normal text-muted">· необязательно</span>
      </p>
      <p className="mt-1 text-sm leading-snug text-muted">
        Если нет адреса — например, в горах. Двигайте карту, чтобы метка встала на ваш дом, и нажмите «Поставить точку здесь».
      </p>

      <div className="relative mt-3 h-72 overflow-hidden rounded-card bg-[#F6F1E7]">
        <div ref={box} className="h-full w-full" role="region" aria-label="Карта: точка объекта" />
        {status === 'ready' && (
          <svg
            aria-hidden
            width="36"
            height="46"
            viewBox="0 0 36 46"
            className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full drop-shadow-md transition-opacity ${l.pinned ? '' : 'opacity-70'}`}
          >
            <path d="M18 45C18 45 34 28 34 17A16 16 0 0 0 2 17c0 11 16 28 16 28z" fill="#FF6B4A" stroke="#fff" strokeWidth="2.5" />
            <circle cx="18" cy="17" r="6" fill="#fff" />
          </svg>
        )}
        {status === 'ready' && (
          <div className="absolute left-3 top-3 flex overflow-hidden rounded-full bg-white text-xs font-semibold shadow-md" role="radiogroup" aria-label="Вид карты">
            {[
              { id: false, label: 'Карта' },
              { id: true, label: 'Спутник' },
            ].map((o) => (
              <button key={o.label} type="button" role="radio" aria-checked={sat === o.id} onClick={() => setSat(o.id)} className={`px-3 py-1.5 ${sat === o.id ? 'bg-ink text-[#fff]' : 'text-ink'}`}>
                {o.label}
              </button>
            ))}
          </div>
        )}
        {status === 'loading' && <p className="absolute inset-0 grid place-items-center text-sm text-muted">Загружаем карту…</p>}
        {status === 'error' && <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted">Карта сейчас недоступна. Проверьте интернет — точку можно поставить позже.</p>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!l.pinned ? (
          <button type="button" onClick={setHere} disabled={status !== 'ready'} className="btn-3d h-11 rounded-btn bg-coral px-4 text-sm font-semibold text-white disabled:opacity-50">
            Поставить точку здесь
          </button>
        ) : (
          <span className="flex h-11 items-center rounded-btn bg-teal-soft px-4 text-sm font-semibold text-teal-text">✓ Точка поставлена — двигайте карту, чтобы поправить</span>
        )}
        <button type="button" onClick={locate} disabled={status !== 'ready'} className="btn-3d-light h-11 rounded-btn border border-line bg-white px-4 text-sm font-semibold disabled:opacity-50">
          Я сейчас здесь
        </button>
        {l.pinned && (
          <button type="button" onClick={() => update({ pinned: false })} className="h-11 px-2 text-sm font-semibold text-muted underline underline-offset-4">
            Убрать точку
          </button>
        )}
      </div>
      {geoMsg && <p className="mt-2 text-sm text-muted">{geoMsg}</p>}
      {far && (
        <p className="mt-2 rounded-xl bg-sand-soft px-3 py-2 text-sm" role="alert">
          Точка далеко от «{l.settlement.trim()}» — больше 30 км. Всё верно? Если нет — подвиньте карту или выберите другой посёлок.
        </p>
      )}
      <p className="mt-1.5 text-xs text-muted">🔒 До подтверждения брони гости видят только район, точную точку — после.</p>
    </div>
  );
}
