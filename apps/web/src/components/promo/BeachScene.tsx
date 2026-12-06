'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * «Пляж»: песок на переднем плане, бирюзовая вода с набегающими волнами и пеной,
 * за водой — горы со снежными вершинами. Режимы: день и закат.
 * Пальцем/мышкой можно писать на мокром песке — следующая волна стирает надпись.
 * Без WebGL или при «уменьшить движение» — спокойная картинка.
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSunset;  // 0 — день, 1 — закат
uniform float uTilt;
uniform float uRun;     // накат волны на берег 0..1
uniform float uWet;     // докуда мокрый песок после прошлой волны (0..1)
uniform sampler2D uDraw;
const float HS = 0.56;  // горизонт воды
const float SB = 0.30;  // линия берега (без наката)

float aspect() { return uRes.x / uRes.y; }
// хеш без sin: на части видеокарт sin больших чисел неточен и облака становятся «квадратами»
float hash(vec2 q) { vec3 p3 = fract(vec3(q.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 q) {
  vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec2 sunPos() { return mix(vec2(0.74 + uTilt * 0.04, 0.86), vec2(0.5 + uTilt * 0.06, HS + 0.07), uSunset); }

// линия берега: волнистая, при накате вода заходит на песок
float shoreAt(float x, float run) {
  float xx = x * aspect();
  return SB + 0.014 * sin(xx * 4.3 + 1.0) + 0.008 * sin(xx * 10.7 + 2.0) - run * 0.085 + 0.004 * sin(xx * 23.0 + uTime * 1.3);
}

vec3 sky(vec2 p) {
  float t = clamp((p.y - HS) / (1.0 - HS), 0.0, 1.0);
  vec3 day = mix(vec3(0.70, 0.88, 0.97), vec3(0.22, 0.58, 0.86), pow(t, 0.8));
  vec3 eve = mix(vec3(1.0, 0.62, 0.40), vec3(0.36, 0.25, 0.52), pow(t, 0.7));
  vec3 c = mix(day, eve, uSunset);
  vec2 sp = sunPos();
  float r = length((p - sp) * vec2(aspect(), 1.0));
  c += mix(vec3(1.0, 0.95, 0.80), vec3(1.0, 0.55, 0.25), uSunset) * mix(0.35, 0.8, uSunset) * exp(-r * mix(6.0, 3.5, uSunset));
  vec3 haze = c;  // небо без диска солнца — для дымки на горах
  c = mix(c, mix(vec3(1.0, 0.99, 0.92), vec3(1.0, 0.78, 0.45), uSunset), smoothstep(mix(0.045, 0.07, uSunset), mix(0.04, 0.064, uSunset), r));
  // лёгкие облака
  float cl = vnoise(vec2(p.x * aspect() * 2.2 + uTime * 0.01, p.y * 6.0)) * vnoise(vec2(p.x * aspect() * 5.0 - uTime * 0.015, p.y * 11.0));
  c = mix(c, mix(vec3(1.0), vec3(1.0, 0.80, 0.70), uSunset), smoothstep(0.28, 0.6, cl) * 0.55 * smoothstep(HS + 0.08, HS + 0.25, p.y));
  // горы за водой: высокие снежные пики и ближние зелёные холмы
  float xt = p.x * max(aspect(), 1.7) + uTilt * 0.04;
  float ridge = pow(1.0 - abs(sin(xt * 1.55 + 0.7)), 2.2) * 0.13 + pow(1.0 - abs(sin(xt * 3.7 + 2.1)), 2.0) * 0.06 + 0.012 * sin(xt * 23.0) + 0.006 * sin(xt * 51.0);
  float tall = 0.06 + ridge;
  float h = p.y - HS;
  if (h < tall) {
    vec3 rock = mix(vec3(0.42, 0.50, 0.62), vec3(0.50, 0.36, 0.48), uSunset);
    rock = mix(rock, haze, 0.38);
    float snowLine = tall - (0.03 + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * smoothstep(0.1, 0.16, tall);
    float snowy = step(snowLine, h) * step(0.105, tall);
    c = mix(rock, mix(vec3(0.97, 0.98, 1.0), vec3(1.0, 0.82, 0.78), uSunset), snowy * 0.95);
  }
  float x = p.x * aspect() + uTilt * 0.06;
  float near = 0.03 + 0.022 * sin(x * 4.6 + 2.0) + 0.01 * sin(x * 11.0 + 1.0) + 0.005 * sin(x * 27.0);
  if (h < near) c = mix(haze, mix(vec3(0.20, 0.42, 0.33), vec3(0.20, 0.18, 0.26), uSunset), 0.92);
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;
  if (uv.y >= HS) { gl_FragColor = vec4(sky(uv), 1.0); return; }

  float shore = shoreAt(uv.x, uRun);
  if (uv.y > shore) {
    // вода
    float depth = (HS - uv.y) / (HS - SB);  // 0 — горизонт, 1 — у берега
    float z = 1.0 / (depth + 0.04);
    vec2 w = vec2((uv.x - 0.5) * aspect() * z * 0.9, z);
    vec2 n = vec2(cos(w.x * 1.7 + t * 0.9 + w.y * 0.6), cos(w.y * 2.3 - t * 1.2)) * 0.55
           + vec2(cos(w.x * 4.9 - t * 1.6 + w.y * 1.3), cos(w.y * 5.7 + t * 1.9 + w.x * 0.7)) * 0.28
           + vec2(cos(w.x * 10.3 + t * 2.4), cos(w.y * 12.1 - t * 2.7)) * 0.14;
    n *= 0.010 + depth * 0.02;
    vec3 refl = sky(vec2(uv.x + n.x * 1.4, HS + (HS - uv.y) * 0.9 + n.y * 2.0));
    vec3 deep = mix(vec3(0.05, 0.38, 0.56), vec3(0.16, 0.24, 0.40), uSunset);
    vec3 shallow = mix(vec3(0.22, 0.80, 0.78), vec3(0.85, 0.52, 0.48), uSunset);
    vec3 water = mix(deep, shallow, smoothstep(0.3, 1.0, depth));
    vec3 c = mix(refl, water, 0.35 + depth * 0.45);
    // солнечная дорожка
    float sx = sunPos().x;
    float col = exp(-pow((uv.x - sx) * aspect() / (0.03 + depth * 0.3), 2.0));
    float glint = pow(max(0.0, sin(w.x * 38.0 + t * 2.6 + n.x * 300.0) * sin(w.y * 19.0 - t * 3.3 + n.y * 300.0)), 24.0);
    c += mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.72, 0.4), uSunset) * glint * col * mix(1.4, 2.6, uSunset);
    // пена у кромки и полосы прибоя
    float edge = uv.y - shore;
    float foam = smoothstep(0.016, 0.0, edge) * (0.55 + 0.45 * vnoise(vec2(uv.x * aspect() * 40.0, t * 1.5)));
    float surf = smoothstep(0.55, 1.0, sin((uv.y - shore) * 140.0 - t * 2.2) * 0.5 + 0.5) * smoothstep(0.06, 0.0, edge) * 0.35;
    c = mix(c, vec3(1.0), clamp(foam * 0.9 + surf, 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  // песок
  float g = hash(floor(gl_FragCoord.xy * 0.7));
  float dune = vnoise(vec2(uv.x * aspect() * 3.0, uv.y * 7.0));
  vec3 sand = mix(vec3(0.96, 0.86, 0.66), vec3(0.88, 0.74, 0.52), 1.0 - uv.y / SB * 0.6 + dune * 0.3);
  sand = mix(sand, sand * vec3(1.05, 0.86, 0.84), uSunset * 0.6);
  sand *= 0.95 + g * 0.08;
  // мокрый песок: после отката волны темнее и блестит
  float wetLine = shoreAt(uv.x, uWet);
  float wet = smoothstep(wetLine - 0.01, wetLine + 0.004, uv.y);
  vec3 wetCol = sand * vec3(0.72, 0.70, 0.70) + sky(vec2(uv.x, HS + (shore - uv.y) * 2.0)) * 0.12;
  sand = mix(sand, wetCol, wet);
  // надпись пальцем: бороздка с тенью и бликом
  vec2 tuv = vec2(uv.x, uv.y);
  float d0 = texture2D(uDraw, tuv).a;
  float d1 = texture2D(uDraw, tuv + vec2(0.0, 2.0 / uRes.y)).a;
  sand *= 1.0 - d0 * 0.32;
  sand += vec3(0.10) * max(0.0, d1 - d0);
  gl_FragColor = vec4(sand, 1.0);
}`;

export function BeachScene({ sunset = false, intro = 'Uplace', drawable = true }: { sunset?: boolean; intro?: string; drawable?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setFallback(true);
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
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
      console.warn('[beach] WebGL:', e);
      return setFallback(true);
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = U('uRes');
    const uTime = U('uTime');
    const uTilt = U('uTilt');
    const uRun = U('uRun');
    const uWet = U('uWet');
    gl.uniform1f(U('uSunset'), sunset ? 1 : 0);
    gl.uniform1i(U('uDraw'), 0);

    // холст для надписей на песке (рисуем белым, в шейдере это бороздка)
    const draw = document.createElement('canvas');
    const dg = draw.getContext('2d')!;
    const tex = gl.createTexture();
    let dirty = true;
    const upload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, draw);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      dirty = false;
    };
    // стартовая надпись на мокром песке у воды — её смоет одна из первых волн
    const writeIntro = () => {
      if (!intro) return;
      const w = draw.width;
      const h = draw.height;
      const css = getComputedStyle(canvas);
      const fam = [css.getPropertyValue('--font-script').trim(), 'cursive'].filter(Boolean).join(', ');
      dg.save();
      dg.fillStyle = '#fff';
      dg.textAlign = 'center';
      dg.textBaseline = 'middle';
      dg.font = `${Math.min(w * 0.13, h * 0.1)}px ${fam}`;
      dg.translate(w * 0.5, h * (1 - 0.215));
      dg.scale(1, 0.55); // надпись «лежит» на песке — сжата по вертикали
      dg.fillText(intro, 0, 0);
      dg.restore();
      dirty = true;
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, r.width < 640 ? 1.5 : 1.75);
      canvas.width = Math.max(2, Math.round(r.width * scale));
      canvas.height = Math.max(2, Math.round(r.height * scale));
      draw.width = canvas.width;
      draw.height = canvas.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      writeIntro();
      upload();
    };

    // письмо пальцем по песку
    let last: { x: number; y: number } | null = null;
    const toCanvas = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * draw.width, y: ((e.clientY - r.top) / r.height) * draw.height, v: 1 - (e.clientY - r.top) / r.height };
    };
    const stroke = (e: PointerEvent) => {
      if (!drawable) return;
      const p = toCanvas(e);
      if (p.v > 0.33) {
        last = null; // пишем только по песку
        return;
      }
      dg.strokeStyle = '#fff';
      dg.lineCap = 'round';
      dg.lineJoin = 'round';
      dg.lineWidth = Math.max(6, draw.width * 0.008);
      dg.beginPath();
      dg.moveTo(last?.x ?? p.x, last?.y ?? p.y);
      dg.lineTo(p.x, p.y);
      dg.stroke();
      last = { x: p.x, y: p.y };
      dirty = true;
    };
    let down = false;
    const onDown = (e: PointerEvent) => {
      down = true;
      last = null;
      stroke(e);
    };
    const onMove = (e: PointerEvent) => {
      if (down || e.pointerType === 'mouse' && e.buttons === 1) stroke(e);
    };
    const onUp = () => {
      down = false;
      last = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let tilt = 0;
    let tiltTarget = 0;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma != null) tiltTarget = Math.max(-1, Math.min(1, e.gamma / 35));
    };
    const onMouse = (e: MouseEvent) => {
      tiltTarget = (e.clientX / window.innerWidth - 0.5) * 0.8;
    };
    window.addEventListener('deviceorientation', onOrient);
    window.addEventListener('mousemove', onMouse);

    // волны: накат каждые ~5,5 с; на пике стираем надпись там, куда дошла вода
    const T = 5.5;
    let wet = 0;
    let lastCycle = -1;
    const t0 = performance.now();
    let raf = 0;
    let visible = true;
    const frame = () => {
      raf = 0;
      if (!visible) return;
      const t = (performance.now() - t0) / 1000;
      const cyc = Math.floor(t / T);
      const f = (t % T) / T;
      // крупная волна — каждая третья (первая — не раньше ~30 с, чтобы надпись успели увидеть)
      const big = cyc % 3 === 2 && cyc > 2 ? 1.0 : 0.62;
      const ease = (x: number) => x * x * (3 - 2 * x);
      const run = (f < 0.32 ? ease(f / 0.32) : 1 - ease((f - 0.32) / 0.68)) * big;
      if (f >= 0.32 && cyc !== lastCycle) {
        lastCycle = cyc;
        // вода дошла: стираем всё, что ниже кромки (с запасом)
        // от нижней точки наката до верха пляжа — всё, что было под водой
        // маленькая волна стирает только у самой воды, большая — до нижней кромки наката
        const reachV = big >= 1 ? 0.3 - 0.085 - 0.03 : 0.3 - big * 0.085 + 0.005;
        const yTop = (1 - 0.36) * draw.height;
        dg.clearRect(0, yTop, draw.width, (1 - reachV) * draw.height - yTop);
        dirty = true;
        wet = Math.max(wet, big);
      }
      wet = Math.max(run, wet - 0.0016);
      tilt += (tiltTarget - tilt) * 0.05;
      if (dirty) upload();
      gl.uniform1f(uTime, t);
      gl.uniform1f(uTilt, tilt);
      gl.uniform1f(uRun, run);
      gl.uniform1f(uWet, wet);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting && document.visibilityState === 'visible';
      start();
    });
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

    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback) return <div className={`beach-fallback ${sunset ? 'sunset' : ''}`} aria-hidden="true" />;
  return <canvas ref={ref} className="beach-canvas" aria-hidden="true" />;
}
