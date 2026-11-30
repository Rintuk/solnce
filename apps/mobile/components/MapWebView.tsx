import { MAP_LABEL_FIELD, MAP_PAINT_OVERRIDES, MAP_STYLE_URL, colors } from '@solnce/design-tokens';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

/**
 * В типах react-native-webview 14 параметр по умолчанию `undefined`, и под TS 6
 * `WebViewProps & undefined` схлопывается в never. Задаём тип явно — на работу не влияет.
 */
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

import { Text } from '@/components/Text';

/**
 * Бесплатная карта: MapLibre GL JS + OpenStreetMap (тайлы OpenFreeMap, без ключа)
 * внутри WebView — работает в Expo Go без нативной сборки.
 * Те же цвета и русские подписи, что на сайте (@solnce/design-tokens/map).
 */
const MAPLIBRE = 'https://unpkg.com/maplibre-gl@5.24.0/dist';

export interface NativeMapPin {
  id: string;
  lat: number;
  lng: number;
  label: string;
}

interface MapState {
  pins: NativeMapPin[];
  selected: string | null;
  area: { lat: number; lng: number; ring: [number, number][] } | null;
  interactive: boolean;
  bottomPad: number;
}

function buildHtml(): string {
  const cfg = JSON.stringify({ style: MAP_STYLE_URL, ovr: MAP_PAINT_OVERRIDES, label: MAP_LABEL_FIELD, teal: colors.oceanTeal, tealText: colors.tealText });
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css">
<style>
html,body,#map{margin:0;height:100%;background:#F6F1E7}
.pin{font:700 13px -apple-system,Roboto,sans-serif;color:#0A2F35;background:#fff;border:1px solid #E6DFD3;border-radius:16px;padding:7px 12px;white-space:nowrap;box-shadow:0 3px 8px rgba(10,47,53,.2)}
.pin.on{background:#0A2F35;color:#fff;border-color:#0A2F35;transform:scale(1.08)}
.maplibregl-ctrl-attrib{font-size:10px}
</style></head><body><div id="map"></div>
<script src="${MAPLIBRE}/maplibre-gl.js"></script>
<script>
(function(){
var C=${cfg};
var map=null,ready=false,markers={},state={pins:[],selected:null,area:null,interactive:true,bottomPad:0},lastPins='';
function post(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m));}
var NAME=/label|name|airport/;
fetch(C.style).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(s){
  s.layers=s.layers.map(function(l){
    var n=Object.assign({},l);
    if(C.ovr[l.id])n.paint=Object.assign({},l.paint||{},C.ovr[l.id]);
    if(l.type==='symbol'&&NAME.test(l.id)&&l.layout&&l.layout['text-field'])n.layout=Object.assign({},l.layout,{'text-field':C.label});
    return n;
  });
  map=new maplibregl.Map({container:'map',style:s,center:[60,25],zoom:1.2,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false});
  map.touchZoomRotate.disableRotation();
  map.on('click',function(e){if(e.originalEvent.target.closest('[data-pin]'))return;post({type:'select',id:null});});
  map.on('load',function(){ready=true;apply(true);post({type:'ready'});});
}).catch(function(){post({type:'error'});});

window.__set=function(s){state=s;if(ready)apply(false);};

function apply(first){
  if(!state.interactive){map.dragPan.disable();map.touchZoomRotate.disable();map.doubleClickZoom.disable();}
  if(state.area&&!map.getSource('area')){
    map.addSource('area',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[state.area.ring]}}});
    map.addLayer({id:'area-fill',type:'fill',source:'area',paint:{'fill-color':C.teal,'fill-opacity':0.18}});
    map.addLayer({id:'area-line',type:'line',source:'area',paint:{'line-color':C.tealText,'line-width':2}});
    map.jumpTo({center:[state.area.lng,state.area.lat],zoom:13.3});
  }
  var ids={};state.pins.forEach(function(p){ids[p.id]=1;});
  Object.keys(markers).forEach(function(id){if(!ids[id]){markers[id].m.remove();delete markers[id];}});
  state.pins.forEach(function(p){
    if(markers[p.id])return;
    var wrap=document.createElement('div');var b=document.createElement('div');
    b.className='pin';b.dataset.pin=p.id;b.textContent=p.label;wrap.appendChild(b);
    b.addEventListener('click',function(e){e.stopPropagation();post({type:'select',id:p.id});});
    markers[p.id]={m:new maplibregl.Marker({element:wrap,anchor:'center'}).setLngLat([p.lng,p.lat]).addTo(map),el:b};
  });
  Object.keys(markers).forEach(function(id){var on=id===state.selected;markers[id].el.className=on?'pin on':'pin';markers[id].m.getElement().style.zIndex=on?2:1;});
  var key=state.pins.map(function(p){return p.id;}).join(',');
  if(state.pins.length&&(first||key!==lastPins)){
    var b=new maplibregl.LngLatBounds();state.pins.forEach(function(p){b.extend([p.lng,p.lat]);});
    map.fitBounds(b,{padding:{top:70,left:50,right:50,bottom:50+state.bottomPad},maxZoom:13,duration:first?0:600});
  }
  lastPins=key;
}
})();
</script></body></html>`;
}

export function MapWebView({
  pins = [],
  selected = null,
  onSelect,
  area = null,
  interactive = true,
  bottomPad = 0,
  style,
  accessibilityLabel = 'Карта',
}: {
  pins?: NativeMapPin[];
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  area?: MapState['area'];
  interactive?: boolean;
  /** Отступ снизу под карточку объекта, px */
  bottomPad?: number;
  style?: object;
  accessibilityLabel?: string;
}) {
  const ref = useRef<WebViewHandle>(null);
  const html = useMemo(buildHtml, []);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const state: MapState = useMemo(() => ({ pins, selected, area, interactive, bottomPad }), [pins, selected, area, interactive, bottomPad]);

  const push = useCallback((s: MapState) => {
    ref.current?.injectJavaScript(`window.__set(${JSON.stringify(s)});true;`);
  }, []);

  useEffect(() => {
    if (status === 'ready') push(state);
  }, [state, status, push]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { type: string; id?: string | null };
      if (m.type === 'ready') {
        setStatus('ready');
        push(state);
      } else if (m.type === 'error') setStatus('error');
      else if (m.type === 'select') onSelect?.(m.id ?? null);
    } catch {
      /* чужое сообщение — игнорируем */
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.box, styles.center, style]}>
        <Text variant="caption" align="center">
          Карта доступна в приложении на телефоне и на сайте.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.box, style]} accessible={!interactive} accessibilityLabel={accessibilityLabel}>
      <WebView
        ref={ref}
        source={{ html }}
        originWhitelist={['*']}
        onMessage={onMessage}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={styles.web}
      />
      {status !== 'ready' ? (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text variant="caption" align="center">
            {status === 'error' ? 'Карта недоступна — проверьте интернет' : 'Загружаем карту…'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: '#F6F1E7' },
  web: { flex: 1, backgroundColor: 'transparent' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 16 },
});
