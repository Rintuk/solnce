/**
 * Бесплатная карта: MapLibre + OpenStreetMap, векторные тайлы OpenFreeMap
 * (без ключа и лимитов). Базовый стиль Positron перекрашивается в палитру бренда,
 * подписи — на русском, где он есть в OSM.
 * Атрибуция «© OpenStreetMap, OpenMapTiles, OpenFreeMap» обязательна — не скрывать.
 */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

export const MAP_ATTRIBUTION = '© OpenStreetMap · OpenMapTiles · OpenFreeMap';

/** Подпись: русское название, иначе местное */
export const MAP_LABEL_FIELD = ['coalesce', ['get', 'name:ru'], ['get', 'name']] as const;

/** Переопределения цветов слоёв Positron (id слоя → свойства paint) */
export const MAP_PAINT_OVERRIDES: Record<string, Record<string, string>> = {
  background: { 'background-color': '#F6F1E7' },
  park: { 'fill-color': '#E1ECD9' },
  landcover_wood: { 'fill-color': '#D8E8D2' },
  landuse_residential: { 'fill-color': '#F1EBDF' },
  water: { 'fill-color': '#A9DCD6' },
  waterway: { 'line-color': '#A9DCD6' },
  building: { 'fill-color': '#EAE1D2' },
  road_area_pier: { 'fill-color': '#F6F1E7' },
  road_pier: { 'line-color': '#F6F1E7' },
  highway_minor: { 'line-color': '#FFFFFF' },
  highway_major_casing: { 'line-color': '#E6DFD3' },
  highway_major_inner: { 'line-color': '#FFFFFF' },
  highway_motorway_casing: { 'line-color': '#E3C9A8' },
  highway_motorway_inner: { 'line-color': '#FBEBD5' },
  highway_motorway_bridge_casing: { 'line-color': '#E3C9A8' },
  highway_motorway_bridge_inner: { 'line-color': '#FBEBD5' },
  boundary_2: { 'line-color': '#C9BBA6' },
  boundary_3: { 'line-color': '#D6CBB9' },
  water_name_point_label: { 'text-color': '#00796B' },
  water_name_line_label: { 'text-color': '#00796B' },
  waterway_line_label: { 'text-color': '#00796B' },
  label_city: { 'text-color': '#0A2F35' },
  label_city_capital: { 'text-color': '#0A2F35' },
  label_town: { 'text-color': '#0A2F35' },
  label_village: { 'text-color': '#24474D' },
  label_country_1: { 'text-color': '#5C7276' },
  label_country_2: { 'text-color': '#5C7276' },
  label_country_3: { 'text-color': '#5C7276' },
};

/** Слои с подписями из названий (щиты дорог с номерами не трогаем) */
const NAME_LABEL = /label|name|airport/;

interface StyleLayer {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
}

/** Применяет фирменные цвета и русские подписи к загруженному JSON стиля */
export function brandMapStyle<T extends { layers: StyleLayer[] }>(style: T): T {
  return {
    ...style,
    layers: style.layers.map((l) => {
      const next: StyleLayer = { ...l };
      const o = MAP_PAINT_OVERRIDES[l.id];
      if (o) next.paint = { ...(l.paint ?? {}), ...o };
      if (l.type === 'symbol' && NAME_LABEL.test(l.id) && l.layout?.['text-field']) {
        next.layout = { ...l.layout, 'text-field': MAP_LABEL_FIELD };
      }
      return next;
    }),
  };
}
