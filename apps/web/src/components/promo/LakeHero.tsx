'use client';

import { useEffect, useRef, useState } from 'react';
import { NOISE_GLSL, noiseTexture } from '@/components/promo/noiseTex';
import './lake.css';

/**
 * «Живое озеро»: рассвет над Иссык-Кулем на WebGL.
 * Солнце встаёт из-за гор, по воде бежит рябь и дробится солнечная дорожка,
 * заголовок отражается в воде. Касание или курсор — круги по воде; наклон телефона сдвигает свет.
 * Без WebGL или при «уменьшить движение» — спокойная картинка (fallback).
 * Общая копия сцены из промо «Лето» (app/leto/LakeHero.tsx) — для фона входа.
 * reflect — какие надписи страницы сцена рисует в небе и отражает в воде (CSS-селектор); null — никаких.
 * Сцена рисует их сама поверх неба: настоящая надпись страницы должна стоять ровно там же (как в промо).
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntro;
uniform float uTilt;
uniform sampler2D uText;
uniform vec4 uRip[8];
uniform float uNight;   // 1 — ночное озеро (финал страницы)
uniform float uVil[5];  // огни посёлков на берегу: x (доля ширины)
const float H = 0.40; // линия горизонта (доля высоты снизу)

// хеш без sin: на части видеокарт sin больших чисел неточен и небо идёт «квадратами»
float hash(vec2 q) { vec3 p3 = fract(vec3(q.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// плавный шум для облачной фактуры Млечного Пути — из текстуры
${NOISE_GLSL}
vec2 moonPos() { return vec2(0.9 + uTilt * 0.04, H + 0.235); }

float aspect() { return uRes.x / uRes.y; }
vec2 sunPos() { return vec2(0.5 + uTilt * 0.10, H + mix(-0.10, 0.125, uIntro)); }

// ночь: звёзды, Млечный Путь, луна, горы в лунном свете, огни посёлков
vec3 nightSky(vec2 p) {
  float t = clamp((p.y - H) / (1.0 - H), 0.0, 1.0);
  vec3 c = mix(vec3(0.11, 0.12, 0.27), vec3(0.01, 0.02, 0.07), pow(t, 0.55));
  // Млечный Путь — светлая диагональная полоса с неровностями
  float band = exp(-pow((p.y - H - 0.36 - (p.x - 0.5) * 0.5) * 7.0, 2.0));
  vec2 q = p * vec2(aspect(), 1.0);
  // слои шума повёрнуты друг к другу — не видно прямоугольной сетки
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  float dust = vnoise(q * 6.0) * 0.55 + vnoise(rot * q * 17.0) * 0.3 + vnoise(rot * rot * q * 45.0 + 3.7) * 0.15;
  c += vec3(0.16, 0.15, 0.26) * band * smoothstep(0.25, 0.85, dust) * 1.4;
  // звёзды: редкие точки в сетке, мерцают
  vec2 g = p * vec2(aspect(), 1.0) * 150.0;
  vec2 cell = floor(g);
  float hs = hash(cell);
  if (hs > 0.972) {
    vec2 f = fract(g) - 0.5 - (vec2(hash(cell + 1.3), hash(cell + 7.1)) - 0.5) * 0.6;
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + hs * 4.0) + hs * 60.0);
    c += vec3(0.95, 0.95, 1.0) * smoothstep(0.16, 0.0, length(f)) * tw * (0.6 + band * 0.8);
  }
  // луна
  vec2 mp = moonPos();
  float r = length((p - mp) * vec2(aspect(), 1.0));
  c += vec3(0.45, 0.52, 0.80) * 0.55 * exp(-r * 7.0);
  c = mix(c, vec3(0.97, 0.96, 0.88), smoothstep(0.042, 0.037, r));
  // горы: тот же рисунок, что днём, но в лунном свете
  float x = p.x * aspect() + uTilt * 0.06;
  float xt = p.x * max(aspect(), 1.7) + uTilt * 0.04;
  float ridge = pow(1.0 - abs(sin(xt * 1.55 + 0.7)), 2.2) * 0.13 + pow(1.0 - abs(sin(xt * 3.7 + 2.1)), 2.0) * 0.06 + 0.012 * sin(xt * 23.0) + 0.006 * sin(xt * 51.0);
  float tall = 0.07 + ridge;
  float h = p.y - H;
  if (h < tall) {
    vec3 rock = mix(vec3(0.09, 0.11, 0.21), c, 0.3);
    float snowLine = tall - (0.03 + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * smoothstep(0.1, 0.16, tall);
    float snowy = step(snowLine, h) * step(0.105, tall);
    c = mix(rock, vec3(0.62, 0.68, 0.84), snowy * 0.85);
  }
  float far = 0.055 + 0.035 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 6.9 + 0.4) + 0.01 * sin(x * 15.0);
  float near = 0.035 + 0.028 * sin(x * 4.6 + 2.0) + 0.012 * sin(x * 11.0 + 1.0) + 0.006 * sin(x * 27.0);
  if (h < far) c = mix(c, vec3(0.06, 0.08, 0.16), 0.85);
  if (h < near) c = mix(c, vec3(0.02, 0.035, 0.07), 0.95);
  // огни посёлков у самой воды: тёплые точки, слегка дрожат
  for (int i = 0; i < 5; i++) {
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec2 lp = vec2(uVil[i] + (fk - 1.0) * 0.009, H + 0.004 + 0.003 * mod(fk, 2.0));
      float d = length((p - lp) * vec2(aspect(), 1.0));
      float fl = 0.8 + 0.2 * sin(uTime * 3.0 + float(i) * 2.0 + fk);
      c += vec3(1.0, 0.72, 0.38) * (exp(-d * 900.0) * 1.6 + exp(-d * 120.0) * 0.18) * fl;
    }
  }
  return c;
}

// небо, солнце, горы и заголовок в точке p (uv, y — снизу вверх)
vec3 sky(vec2 p, float ta) {
  if (uNight > 0.5) {
    vec3 nc = nightSky(p);
    vec4 ntx = texture2D(uText, p);
    return mix(nc, ntx.rgb, ntx.a * ta * 2.6);
  }
  float t = clamp((p.y - H) / (1.0 - H), 0.0, 1.0);
  vec3 night = mix(vec3(0.10, 0.13, 0.27), vec3(0.03, 0.05, 0.13), t);
  vec3 dawn = mix(vec3(1.0, 0.64, 0.46), vec3(0.99, 0.93, 0.86), pow(t, 0.65));
  vec3 c = mix(night, dawn, uIntro);
  vec2 sp = sunPos();
  vec2 d = (p - sp) * vec2(aspect(), 1.0);
  float r = length(d);
  c += vec3(1.0, 0.55, 0.30) * 0.75 * exp(-r * 4.0) * uIntro;
  c += vec3(1.0, 0.80, 0.55) * 0.35 * exp(-r * 14.0) * uIntro;
  vec3 skyHaze = c;  // небо без диска солнца — для дымки на горах
  c = mix(c, mix(vec3(1.0, 0.70, 0.38), vec3(1.0, 0.90, 0.62), smoothstep(0.06, 0.0, r)), smoothstep(0.062, 0.056, r));
  // горы: дальний и ближний хребет
  float x = p.x * aspect() + uTilt * 0.06;
  // самый дальний хребет: высокие острые пики со снежными шапками; над солнцем — седловина
  float valley = mix(0.45, 1.0, smoothstep(0.05, 0.22, abs(p.x - sp.x) * max(aspect(), 0.9)));
  // по ширине — не меньше «2 экранов высоты», чтобы и на узком телефоне было несколько вершин
  float xt = p.x * max(aspect(), 1.7) + uTilt * 0.04;
  float ridge = pow(1.0 - abs(sin(xt * 1.55 + 0.7)), 2.2) * 0.13 + pow(1.0 - abs(sin(xt * 3.7 + 2.1)), 2.0) * 0.06 + 0.012 * sin(xt * 23.0) + 0.006 * sin(xt * 51.0);
  float tall = (0.07 + ridge) * valley;
  float h0 = p.y - H;
  if (h0 < tall) {
    vec3 rock = mix(vec3(0.30, 0.30, 0.45), vec3(0.62, 0.60, 0.70), uIntro);
    rock = mix(rock, skyHaze, 0.35); // дымка: дальние горы тонут в небе
    // снег: верхушки пиков, рваный край; рассвет красит снег в розовый
    float snowLine = tall - (0.03 + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * smoothstep(0.1, 0.16, tall);
    float snowy = step(snowLine, h0) * step(0.105, tall);
    vec3 snow = mix(vec3(0.75, 0.78, 0.90), vec3(1.0, 0.90, 0.88), uIntro);
    c = mix(rock, snow, snowy * 0.95);
  }
  float far = 0.055 + 0.035 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 6.9 + 0.4) + 0.01 * sin(x * 15.0);
  float near = 0.035 + 0.028 * sin(x * 4.6 + 2.0) + 0.012 * sin(x * 11.0 + 1.0) + 0.006 * sin(x * 27.0);
  float h = p.y - H;
  vec3 haze = mix(vec3(0.20, 0.24, 0.36), vec3(0.55, 0.52, 0.55), uIntro);
  if (h < far) c = mix(c, haze, 0.75);
  if (h < near) c = mix(c, mix(vec3(0.05, 0.09, 0.16), vec3(0.10, 0.27, 0.29), uIntro), 0.92);
  // заголовок (текстура с текстом)
  vec4 tx = texture2D(uText, p);
  c = mix(c, tx.rgb, tx.a * ta);
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  // заголовок над водой рисует страница (HTML), в шейдере — только его отражение
  if (uv.y >= H) { gl_FragColor = vec4(sky(uv, 0.0), 1.0); return; }

  float depth = (H - uv.y) / H;            // 0 — горизонт, 1 — у самого края
  float z = 1.0 / (depth + 0.035);         // перспектива: даль сжата
  vec2 w = vec2((uv.x - 0.5) * aspect() * z * 0.9, z);
  float t = uTime;

  // нормаль волны — сумма бегущих синусов
  vec2 n = vec2(0.0);
  n += vec2(cos(w.x * 1.7 + t * 0.9 + w.y * 0.6), cos(w.y * 2.3 - t * 1.2)) * 0.55;
  n += vec2(cos(w.x * 4.9 - t * 1.6 + w.y * 1.3), cos(w.y * 5.7 + t * 1.9 + w.x * 0.7)) * 0.28;
  n += vec2(cos(w.x * 10.3 + t * 2.4), cos(w.y * 12.1 - t * 2.7)) * 0.14;
  n *= 0.010 + depth * 0.022;

  // круги от касаний
  for (int i = 0; i < 8; i++) {
    vec4 R = uRip[i];
    float age = t - R.z;
    if (R.w > 0.0 && age > 0.0 && age < 5.0) {
      vec2 dv = (uv - R.xy) * vec2(aspect(), 2.6);
      float dist = length(dv);
      float front = age * 0.16;
      float ring = sin(dist * 80.0 - age * 10.0) * exp(-age * 0.8) * exp(-abs(dist - front) * 14.0) * R.w;
      n += (dv / (dist + 1e-4)) * ring * 0.035;
    }
  }

  // отражение неба, солнца, гор и заголовка
  vec2 rp = vec2(uv.x + n.x * 1.4, H + (H - uv.y) * 0.95 + n.y * 2.2);
  vec3 refl = sky(rp, 0.1);
  vec3 deep = mix(vec3(0.02, 0.17, 0.24), vec3(0.0, 0.42, 0.47), (1.0 - depth) * uIntro + 0.1);
  if (uNight > 0.5) deep = mix(vec3(0.01, 0.03, 0.07), vec3(0.03, 0.07, 0.14), 1.0 - depth);
  vec3 c = mix(refl, deep, 0.22 + depth * 0.5);

  if (uNight > 0.5) {
    // лунная дорожка
    float mx = moonPos().x;
    float mcol = exp(-pow((uv.x - mx) * aspect() / (0.02 + depth * 0.22), 2.0));
    float mgl = pow(max(0.0, sin(w.x * 38.0 + t * 2.2 + n.x * 300.0) * sin(w.y * 19.0 - t * 2.8 + n.y * 300.0)), 22.0);
    c += vec3(0.80, 0.86, 1.0) * mgl * mcol * 1.8 + vec3(0.35, 0.42, 0.65) * mcol * 0.18;
    // огни посёлков отражаются дрожащими столбиками
    for (int i = 0; i < 5; i++) {
      float sc = exp(-pow((uv.x - uVil[i] + n.x * 2.0) * aspect() / (0.004 + depth * 0.018), 2.0));
      float sh = 0.55 + 0.45 * sin(w.y * 14.0 - t * 3.0 + float(i));
      c += vec3(1.0, 0.66, 0.32) * sc * exp(-depth * 2.6) * sh * 0.75;
    }
    c *= 1.0 - depth * 0.2;
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  // солнечная дорожка и блёстки
  float sx = sunPos().x;
  float col = exp(-pow((uv.x - sx) * aspect() / (0.025 + depth * 0.28), 2.0));
  float glint = pow(max(0.0, sin(w.x * 38.0 + t * 2.6 + n.x * 300.0) * sin(w.y * 19.0 - t * 3.3 + n.y * 300.0)), 24.0);
  c += vec3(1.0, 0.9, 0.7) * glint * col * 2.4 * uIntro;
  c += vec3(1.0, 0.62, 0.38) * col * 0.22 * uIntro * (0.6 + 0.4 * sin(w.y * 6.0 - t * 2.0 + n.x * 120.0));
  // мягкая виньетка к краю воды
  c *= 1.0 - depth * 0.25;
  gl_FragColor = vec4(c, 1.0);
}`;

export function LakeHero({
  night = false,
  villages = [],
  onTap,
  reflect,
}: { night?: boolean; villages?: number[]; onTap?: (clientX: number, clientY: number) => void; reflect?: string | null } = {}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setFallback(true);
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return setFallback(true);

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    } catch (e) {
      console.warn('[lake] WebGL:', e);
      return setFallback(true);
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = U('uRes');
    const uTime = U('uTime');
    const uIntro = U('uIntro');
    const uTilt = U('uTilt');
    const uRip = U('uRip');
    gl.uniform1i(U('uText'), 0);
    gl.uniform1i(U('uNoise'), 1);
    noiseTexture(gl, 1);
    gl.uniform1f(U('uNight'), night ? 1 : 0);
    gl.uniform1fv(U('uVil'), new Float32Array([0, 1, 2, 3, 4].map((i) => villages[i] ?? -5)));

    // текстура с заголовком — рисуем шрифтом сайта
    const tex = gl.createTexture();
    const textCanvas = document.createElement('canvas');
    const drawText = () => {
      const w = canvas.width;
      const h = canvas.height;
      textCanvas.width = w;
      textCanvas.height = h;
      const g = textCanvas.getContext('2d')!;
      g.clearRect(0, 0, w, h);
      // берём строки заголовка со страницы: их место, шрифт и цвет
      const cr = canvas.getBoundingClientRect();
      const kx = w / Math.max(1, cr.width);
      const ky = h / Math.max(1, cr.height);
      // ночью отражать нечего — заголовок финала стоит в небе отдельно
      if (reflect === null) return upload();
      document.querySelectorAll<HTMLElement>(reflect ?? (night ? '.leto-wish-line' : '.leto-hero-line')).forEach((el) => {
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        const fs = parseFloat(st.fontSize) * ky;
        g.font = `${st.fontStyle} ${st.fontWeight} ${fs}px ${st.fontFamily}`;
        (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(parseFloat(st.letterSpacing) || 0) * kx}px`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = el.dataset.reflect ?? '#0A2F35';
        g.fillText(el.dataset.text ?? el.textContent ?? '', (r.left + r.width / 2 - cr.left) * kx, (r.top + r.height / 2 - cr.top) * ky);
      });
      upload();
    };
    // пустая или с надписями — текстура нужна шейдеру в любом случае
    const upload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      // на телефоне рисуем чуть мельче и растягиваем — экономим батарею, вода всё равно мягкая
      const scale = Math.min(window.devicePixelRatio || 1, r.width < 640 ? 1.5 : 1.75);
      canvas.width = Math.max(2, Math.round(r.width * scale));
      canvas.height = Math.max(2, Math.round(r.height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      drawText();
    };

    // круги по воде
    const ripples = new Float32Array(32);
    let ri = 0;
    const t0 = performance.now();
    const now = () => (performance.now() - t0) / 1000;
    const addRipple = (clientX: number, clientY: number, strength: number) => {
      const r = canvas.getBoundingClientRect();
      const x = (clientX - r.left) / r.width;
      const y = 1 - (clientY - r.top) / r.height;
      if (y > 0.4) return; // круги — только на воде
      ripples.set([x, y, now(), strength], (ri % 8) * 4);
      ri++;
    };
    let lastMove = 0;
    const onMove = (e: PointerEvent) => {
      const t = performance.now();
      if (t - lastMove < 110) return;
      lastMove = t;
      addRipple(e.clientX, e.clientY, e.pointerType === 'mouse' ? 0.45 : 0.6);
    };
    let tiltAsked = false;
    const onDown = (e: PointerEvent) => {
      addRipple(e.clientX, e.clientY, 1);
      onTapRef.current?.(e.clientX, e.clientY);
      // iPhone спрашивает разрешение на наклон только по касанию
      const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (!tiltAsked && D?.requestPermission) {
        tiltAsked = true;
        D.requestPermission().catch(() => undefined);
      }
    };
    let tilt = 0;
    let tiltTarget = 0;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma != null) tiltTarget = Math.max(-1, Math.min(1, e.gamma / 35));
    };
    const onMouse = (e: MouseEvent) => {
      tiltTarget = (e.clientX / window.innerWidth - 0.5) * 0.8;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('deviceorientation', onOrient);
    window.addEventListener('mousemove', onMouse);

    let raf = 0;
    let visible = true;
    const frame = () => {
      raf = 0;
      if (!visible) return;
      const t = now();
      tilt += (tiltTarget - tilt) * 0.05;
      const intro = night ? 1 : Math.min(1, t / 3.2);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uIntro, intro * intro * (3 - 2 * intro));
      gl.uniform1f(uTilt, tilt);
      gl.uniform4fv(uRip, ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    // не тратим батарею, когда экран не виден
    // надпись финала появляется, когда экран виден, — тогда и перерисовываем её отражение
    let shown = false;
    let settleNight: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting && document.visibilityState === 'visible';
      if (night && en.isIntersecting && !shown) {
        shown = true;
        settleNight = setTimeout(drawText, 4300);
      }
      start();
    }, { threshold: 0.5 });
    io.observe(canvas);
    const onVis = () => {
      visible = document.visibilityState === 'visible';
      start();
    };
    document.addEventListener('visibilitychange', onVis);
    let rt: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(resize, 150);
    };
    window.addEventListener('resize', onResize);

    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      resize();
      start();
    });
    // заголовок всплывает ~3 с — после этого рисуем отражение по его итоговому месту
    const settle = setTimeout(drawText, 3300);

    return () => {
      clearTimeout(settle);
      clearTimeout(settleNight);
      visible = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('mousemove', onMouse);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback)
    return (
      <div className={`leto-lake-fallback ${night ? 'night' : ''}`} aria-hidden="true">
      </div>
    );
  return <canvas ref={ref} className="leto-lake" aria-hidden="true" />;
}
