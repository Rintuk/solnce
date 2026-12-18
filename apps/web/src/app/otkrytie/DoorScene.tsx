'use client';

import { useEffect, useRef, useState } from 'react';
import { NOISE_GLSL, noiseTexture } from '@/components/promo/noiseTex';

/**
 * «Дверь в лето посреди гор» на WebGL.
 * Сумерки (первый экран) или звёздная ночь (финал); посреди луга стоит одна дверь,
 * за ней — солнечный день у озера. Дверь приоткрывается сама, касание открывает её шире,
 * свет ложится на траву, в луче кружатся пылинки. Наклон телефона/мышь — сдвиг вида за дверью.
 * Без WebGL или при «уменьшить движение» — спокойная картинка.
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uTilt;
uniform float uOpen;   // 0 — закрыта, 1 — распахнута
uniform float uFlash;  // вспышка света от касания
uniform float uNight;  // 0 — сумерки, 1 — ночь
uniform float uVil[4]; // огни посёлков у подножия гор: x (доля ширины)
uniform float uDoorH;  // высота двери (доля высоты окна)
const float H = 0.36;  // линия горизонта
uniform float DB;      // низ двери (доля высоты снизу)

float hash(vec2 q) { vec3 p3 = fract(vec3(q.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
${NOISE_GLSL}
float aspect() { return uRes.x / uRes.y; }

// хребет со снежными пиками (тот же рисунок гор, что в «Лете»)
float ridgeH(float xt) {
  return 0.07 + pow(1.0 - abs(sin(xt * 1.55 + 0.7)), 2.2) * 0.13 + pow(1.0 - abs(sin(xt * 3.7 + 2.1)), 2.0) * 0.06 + 0.012 * sin(xt * 23.0) + 0.006 * sin(xt * 51.0);
}

vec3 sky(vec2 p) {
  float t = clamp((p.y - H) / (1.0 - H), 0.0, 1.0);
  vec3 dusk = mix(vec3(0.46, 0.30, 0.46), vec3(0.06, 0.07, 0.19), pow(t, 0.5));
  dusk += vec3(0.55, 0.24, 0.12) * exp(-(p.y - H) * 16.0);
  vec3 night = mix(vec3(0.11, 0.12, 0.27), vec3(0.01, 0.02, 0.07), pow(t, 0.55));
  vec3 c = mix(dusk, night, uNight);
  vec2 q = p * vec2(aspect(), 1.0);
  // Млечный Путь — только ночью
  if (uNight > 0.5) {
    float band = exp(-pow((p.y - H - 0.36 - (p.x - 0.5) * 0.5) * 7.0, 2.0));
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    float dust = vnoise(q * 6.0) * 0.55 + vnoise(rot * q * 17.0) * 0.3 + vnoise(rot * rot * q * 45.0 + 3.7) * 0.15;
    c += vec3(0.16, 0.15, 0.26) * band * smoothstep(0.25, 0.85, dust) * 1.4;
  }
  // звёзды: в сумерках — только самые яркие и выше
  vec2 g = q * 150.0;
  vec2 cell = floor(g);
  float hs = hash(cell);
  float lim = mix(0.988, 0.972, uNight);
  if (hs > lim) {
    vec2 f = fract(g) - 0.5 - (vec2(hash(cell + 1.3), hash(cell + 7.1)) - 0.5) * 0.6;
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + hs * 4.0) + hs * 60.0);
    c += vec3(0.95, 0.95, 1.0) * smoothstep(0.16, 0.0, length(f)) * tw * mix(smoothstep(0.15, 0.6, t), 1.0, uNight);
  }
  // горы
  float x = p.x * aspect() + uTilt * 0.05;
  float xt = p.x * max(aspect(), 1.7) + uTilt * 0.03;
  float tall = ridgeH(xt);
  float h = p.y - H;
  if (h < tall) {
    vec3 rock = mix(vec3(0.20, 0.16, 0.30), vec3(0.09, 0.11, 0.21), uNight);
    rock = mix(rock, c, 0.3);
    float snowLine = tall - (0.03 + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * smoothstep(0.1, 0.16, tall);
    float snowy = step(snowLine, h) * step(0.105, tall);
    vec3 snow = mix(vec3(0.56, 0.44, 0.58), vec3(0.62, 0.68, 0.84), uNight);
    c = mix(rock, snow, snowy * 0.85);
  }
  float far = 0.055 + 0.035 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 6.9 + 0.4) + 0.01 * sin(x * 15.0);
  float near = 0.035 + 0.028 * sin(x * 4.6 + 2.0) + 0.012 * sin(x * 11.0 + 1.0) + 0.006 * sin(x * 27.0);
  if (h < far) c = mix(c, mix(vec3(0.13, 0.10, 0.20), vec3(0.06, 0.08, 0.16), uNight), 0.85);
  if (h < near) c = mix(c, mix(vec3(0.05, 0.04, 0.09), vec3(0.02, 0.035, 0.07), uNight), 0.95);
  // огни посёлков у подножия
  for (int i = 0; i < 4; i++) {
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec2 lp = vec2(uVil[i] + (fk - 1.0) * 0.008, H + 0.006 + 0.004 * mod(fk, 2.0));
      float d = length((p - lp) * vec2(aspect(), 1.0));
      float fl = 0.8 + 0.2 * sin(uTime * 3.0 + float(i) * 2.0 + fk);
      c += vec3(1.0, 0.72, 0.38) * (exp(-d * 900.0) * 1.6 + exp(-d * 120.0) * 0.2) * fl;
    }
  }
  return c;
}

// луг: тёмная трава с мелкой фактурой
vec3 ground(vec2 uv) {
  float depth = (H - uv.y) / H;
  float z = 1.0 / (depth + 0.04);
  vec2 w = vec2((uv.x - 0.5) * aspect() * z, z);
  float grass = vnoise(w * vec2(3.0, 9.0)) * 0.6 + vnoise(w * vec2(9.0, 30.0)) * 0.4;
  vec3 a = mix(vec3(0.09, 0.08, 0.14), vec3(0.04, 0.06, 0.09), uNight);
  vec3 b = mix(vec3(0.025, 0.03, 0.05), vec3(0.01, 0.015, 0.03), uNight);
  vec3 c = mix(a, b, pow(depth, 0.7));
  return c * (0.75 + grass * 0.5);
}

// за дверью — солнечный день у озера (l — 0..1 внутри проёма)
vec3 beyond(vec2 l) {
  vec2 w = vec2((l.x - 0.5) * 0.55 + uTilt * 0.08, l.y);
  float hz = 0.40;
  vec3 c = mix(vec3(1.0, 0.93, 0.78), vec3(0.42, 0.72, 0.96), smoothstep(hz, 1.0, l.y));
  vec2 sp = vec2(0.14, 0.74);
  float r = length((w - sp) * vec2(1.6, 1.0));
  c += vec3(1.0, 0.85, 0.55) * exp(-r * 6.0) * 0.9;
  c = mix(c, vec3(1.25, 1.18, 1.0), smoothstep(0.075, 0.065, r));
  // горы за озером
  float mx = w.x * 7.0;
  float m = hz + 0.05 + 0.11 * pow(1.0 - abs(sin(mx * 0.9 + 0.4)), 2.0) + 0.04 * pow(1.0 - abs(sin(mx * 2.3 + 1.1)), 2.0) + 0.006 * sin(mx * 13.0);
  if (l.y < m) {
    vec3 rock = vec3(0.50, 0.62, 0.76);
    c = mix(rock, vec3(1.0), step(m - 0.03, l.y) * step(hz + 0.12, m) * 0.9);
  }
  float hill = hz + 0.02 + 0.025 * sin(w.x * 9.0 + 1.0);
  if (l.y < hill) c = vec3(0.36, 0.62, 0.45);
  // озеро с солнечными блёстками
  if (l.y < hz) {
    float dd = (hz - l.y) / hz;
    c = mix(vec3(0.38, 0.80, 0.86), vec3(0.10, 0.55, 0.66), dd);
    float col = exp(-pow((w.x - sp.x) / (0.03 + dd * 0.2), 2.0));
    float gl = pow(max(0.0, sin(w.x * 140.0 + uTime * 2.0) * sin(l.y * 260.0 - uTime * 2.6)), 18.0);
    c += vec3(1.0, 0.95, 0.8) * (gl * 1.8 + 0.25) * col;
  }
  // трава у порога
  float meadow = 0.17 + 0.015 * sin(w.x * 20.0);
  if (l.y < meadow) c = mix(vec3(0.62, 0.82, 0.40), vec3(0.42, 0.66, 0.30), (meadow - l.y) / meadow);
  return c * 1.08;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float a = aspect();
  vec2 q = vec2((uv.x - 0.5) * a, uv.y);
  vec3 c = uv.y >= H ? sky(uv) : ground(uv);

  float DH = uDoorH;
  float HW = DH * 0.26;
  float y1 = DB + DH;
  float th = uOpen * 1.5;
  float cs = cos(th);
  float sn = sin(th);
  float xo = -HW + 2.0 * HW * cs;     // где кончается створка (без перспективы)
  float gap = clamp((HW - xo) / (2.0 * HW), 0.0, 1.0);
  float light = clamp(gap * 2.2, 0.0, 1.0) + uFlash * 0.6;
  vec3 warm = vec3(1.0, 0.80, 0.52);

  // свет из проёма ложится на траву перед дверью и расходится к зрителю
  if (uv.y < DB) {
    vec2 V = vec2(uTilt * -0.06, DB + DH * 0.62);
    float t = (V.y - uv.y) / (V.y - DB);
    float xa = V.x + (xo - V.x) * t;
    float xb = V.x + (HW - V.x) * t;
    float soft = 0.006 * t;
    float msk = smoothstep(xa - soft, xa + soft, q.x) * smoothstep(xb + soft, xb - soft, q.x);
    float fall = exp(-(t - 1.0) * 0.8);
    c += warm * msk * fall * 0.75 * light;
  }
  // ореол вокруг двери
  vec2 dc = q - vec2(0.0, DB + DH * 0.5);
  vec2 dq = abs(dc) - vec2(HW, DH * 0.5);
  float sd = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
  c += warm * exp(-max(sd, 0.0) * 22.0) * 0.28 * light;
  c += warm * exp(-max(sd, 0.0) * 6.0) * 0.10 * light;

  // проём: за дверью — день
  bool inDoor = abs(q.x) < HW && uv.y > DB && uv.y < y1;
  if (inDoor) c = beyond(vec2((q.x + HW) / (2.0 * HW), (uv.y - DB) / DH));

  // наличник: тёмное дерево, внутренний край подсвечен
  float ft = DH * 0.04;
  bool inFrame = abs(q.x) < HW + ft && uv.y > DB && uv.y < y1 + ft && !inDoor;
  if (inFrame) {
    float edge = min(min(abs(q.x) - HW, uv.y - y1), 9.0);
    vec3 wood = vec3(0.13, 0.08, 0.06) * (0.8 + 0.3 * vnoise(vec2(q.x * 30.0, uv.y * 300.0)));
    c = wood + warm * exp(-max(edge, 0.0) / ft * 3.0) * 0.55 * light;
  }
  // щель света по контуру, пока дверь почти закрыта
  c += warm * exp(-abs(sd) * 900.0) * (1.0 - smoothstep(0.0, 0.3, gap)) * 0.9;

  // створка: открывается к зрителю, ближний край крупнее (перспектива)
  float D = 0.9;
  float b = 2.0 * HW * cs;
  float k = 2.0 * HW * sn / D;
  float u = (q.x + HW) / (b + q.x * k);
  if (u >= 0.0 && u <= 1.0 && (b + q.x * k) > 0.0) {
    float m = 1.0 / (1.0 - k * u);
    float yy = H + (uv.y - H) / m;   // точка на створке без перспективы
    if (yy > DB && yy < y1) {
      float v = (yy - DB) / DH;
      vec3 leaf = vec3(0.22, 0.13, 0.08) * (0.55 + 0.45 * cs);
      leaf *= 0.85 + 0.3 * vnoise(vec2(u * 6.0, v * 60.0));
      // филёнки
      float px = abs(u - 0.5);
      float panel = step(px, 0.32) * (step(abs(v - 0.70), 0.2) + step(abs(v - 0.27), 0.17));
      float rim = step(0.30, px) * step(px, 0.33) * panel;
      leaf *= 1.0 - panel * 0.18 + rim * 0.25;
      // ручка
      float knob = length(vec2((u - 0.86) * 2.0 * HW, (v - 0.47) * DH));
      leaf = mix(leaf, vec3(1.0, 0.78, 0.40), smoothstep(DH * 0.018, DH * 0.012, knob));
      // свободный край ловит свет из проёма
      leaf += warm * smoothstep(0.9, 1.0, u) * 0.5 * light;
      c = leaf;
    }
  }

  // пылинки в луче
  float beam = smoothstep(xo - 0.03, xo + 0.02, q.x) * smoothstep(HW + 0.12, HW - 0.02, q.x) * smoothstep(y1 + 0.04, y1 - 0.08, uv.y) * smoothstep(DB - 0.18, DB + 0.02, uv.y);
  vec2 gp = q * 60.0 + vec2(sin(uTime * 0.3) * 2.0, -uTime * 1.6);
  vec2 gc = floor(gp);
  float hd = hash(gc + 17.0);
  if (hd > 0.86) {
    vec2 f = fract(gp) - 0.5 - (vec2(hash(gc + 3.1), hash(gc + 9.7)) - 0.5) * 0.6;
    float tw = 0.5 + 0.5 * sin(uTime * 2.0 + hd * 50.0);
    c += vec3(1.0, 0.9, 0.7) * smoothstep(0.14, 0.0, length(f)) * tw * beam * light * 0.9;
  }

  // мягкая виньетка
  c *= 1.0 - 0.28 * length((uv - vec2(0.5, 0.45)) * vec2(1.0, 1.1));
  gl_FragColor = vec4(c, 1.0);
}`;

type Props = {
  night?: boolean;
  villages?: number[];
  /** во сколько открыта дверь в покое (0…1) */
  rest?: number;
  onTap?: (clientX: number, clientY: number) => void;
};

export function DoorScene({ night = false, villages = [], rest = 0.3, onTap }: Props) {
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
      console.warn('[otkrytie] WebGL:', e);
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
    const uTilt = U('uTilt');
    const uOpen = U('uOpen');
    const uFlash = U('uFlash');
    const uDoorH = U('uDoorH');
    const uDoorB = U('DB');
    gl.uniform1i(U('uNoise'), 1);
    noiseTexture(gl, 1);
    gl.uniform1f(U('uNight'), night ? 1 : 0);
    gl.uniform1fv(U('uVil'), new Float32Array([0, 1, 2, 3].map((i) => villages[i] ?? -5)));

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, r.width < 640 ? 1.5 : 1.75);
      canvas.width = Math.max(2, Math.round(r.width * scale));
      canvas.height = Math.max(2, Math.round(r.height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      // на узком экране дверь чуть ниже, чтобы не упиралась в заголовок
      // в финале дверь меньше и выше: под ней кнопки
      const tall = r.width < r.height;
      gl.uniform1f(uDoorH, night ? (tall ? 0.22 : 0.24) : tall ? 0.33 : 0.36);
      gl.uniform1f(uDoorB, night ? (tall ? 0.33 : 0.3) : 0.2);
    };

    const t0 = performance.now();
    const now = () => (performance.now() - t0) / 1000;
    // дверь: сама приоткрывается, касание открывает шире
    let open = 0;
    let target = 0;
    let flash = 0;
    let started = false;
    const onDown = (e: PointerEvent) => {
      target = Math.min(1, Math.max(target, rest) + 0.25);
      flash = 1;
      onTapRef.current?.(e.clientX, e.clientY);
      const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (D?.requestPermission) D.requestPermission().catch(() => undefined);
    };
    let tilt = 0;
    let tiltTarget = 0;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma != null) tiltTarget = Math.max(-1, Math.min(1, e.gamma / 35));
    };
    const onMouse = (e: MouseEvent) => {
      tiltTarget = (e.clientX / window.innerWidth - 0.5) * 0.8;
    };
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
      open += (target - open) * 0.035;
      flash *= 0.94;
      gl.uniform1f(uTime, t);
      gl.uniform1f(uTilt, tilt);
      gl.uniform1f(uOpen, open);
      gl.uniform1f(uFlash, flash);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    // не тратим батарею, когда экран не виден; дверь начинает открываться, когда её видно
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting && document.visibilityState === 'visible';
      if (en.isIntersecting && !started) {
        started = true;
        openTimer = setTimeout(() => (target = Math.max(target, rest)), night ? 300 : 900);
      }
      start();
    }, { threshold: 0.4 });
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
    resize();
    start();

    return () => {
      clearTimeout(openTimer);
      clearTimeout(rt);
      visible = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('mousemove', onMouse);
      canvas.removeEventListener('pointerdown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback) return <div className={`op-fallback ${night ? 'night' : ''}`} aria-hidden="true"><i /></div>;
  return <canvas ref={ref} className="op-canvas" aria-hidden="true" />;
}
