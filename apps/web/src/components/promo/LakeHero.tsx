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
uniform float uSeason;  // время года: 0 лето, 1 зима, 2 весна, 3 осень (lib/season.ts)
uniform float uTree;    // 1 — новогодняя ёлка на берегу
uniform float uRainbow; // 1 — весенняя радуга (выпадает не каждый раз)
const float H = 0.40; // линия горизонта (доля высоты снизу)

// хеш без sin: на части видеокарт sin больших чисел неточен и небо идёт «квадратами»
float hash(vec2 q) { vec3 p3 = fract(vec3(q.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// плавный шум для облачной фактуры Млечного Пути — из текстуры
${NOISE_GLSL}
vec2 moonPos() { return vec2(0.9 + uTilt * 0.04, H + 0.235); }

float aspect() { return uRes.x / uRes.y; }
vec2 sunPos() { return vec2(0.5 + uTilt * 0.10, H + mix(-0.10, 0.125, uIntro)); }

// ---------- времена года ----------
float isS(float k) { return 1.0 - step(0.5, abs(uSeason - k)); }

// деревья по гребню ближних холмов: зимой ели в снегу, осенью золотые тополя
vec4 trees(float x, float h, float near) {
  float w = isS(1.0);
  float au = isS(3.0);
  if (w + au < 0.5) return vec4(0.0);
  float xs = x * mix(60.0, 90.0, w);
  float cell = floor(xs);
  float fx = fract(xs) - 0.5;
  float r = hash(vec2(cell, 7.0));
  if (r < 0.3) return vec4(0.0);
  float th = mix(0.032, 0.02, w) * (0.6 + r * 0.7);
  float y = h - (near - 0.005);
  if (y < 0.0 || y > th) return vec4(0.0);
  float k = y / th;
  float hw = w > 0.5 ? (1.0 - k) * 0.42 : 0.30 * sqrt(max(0.0, 1.0 - pow(k * 2.0 - 1.0, 2.0)));
  if (abs(fx) > hw) return vec4(0.0);
  vec3 col;
  if (w > 0.5) {
    col = vec3(0.07, 0.19, 0.17);
    col = mix(col, vec3(0.92, 0.95, 1.0), step(0.72, fract(k * 4.0 + 0.1)) * 0.85); // снег на лапах
  } else {
    col = mix(vec3(0.98, 0.72, 0.16), vec3(0.88, 0.46, 0.10), hash(vec2(cell, 3.0)));
    col *= 0.85 + 0.25 * fx; // объём кроны
  }
  return vec4(col, 1.0);
}

// весна: красные (и изредка жёлтые) тюльпаны на ближних склонах
vec3 tulips(vec3 c, float x, float h, float near) {
  if (isS(2.0) < 0.5 || h > near) return c;
  vec2 g = vec2(x * 140.0, h * 260.0);
  vec2 cell = floor(g);
  float r = hash(cell + 11.0);
  if (r < 0.9) return c;
  vec3 tc = mix(vec3(0.92, 0.16, 0.14), vec3(1.0, 0.78, 0.22), step(0.975, r));
  return mix(c, tc * mix(0.4, 1.0, uIntro), smoothstep(0.32, 0.12, length(fract(g) - 0.5)));
}

// новогодняя ёлка с огоньками на берегу
vec4 nyTree(vec2 p, float night) {
  if (uTree < 0.5) return vec4(0.0);
  vec2 d = (p - vec2(0.80, H + 0.003)) * vec2(aspect(), 1.0);
  float th = 0.075;
  float k = d.y / th;
  if (k < 0.0 || k > 1.1) return vec4(0.0);
  float star = smoothstep(0.007, 0.003, length(d - vec2(0.0, th * 1.03)));
  if (k < 0.08) return abs(d.x) < 0.0025 ? vec4(vec3(0.25, 0.15, 0.08) * mix(1.0, 0.35, night), 1.0) : vec4(0.0);
  float kk = (k - 0.08) / 0.92;
  float tier = fract(kk * 3.0);
  float hw = (1.0 - kk) * 0.026 * (0.65 + 0.35 * (1.0 - tier));
  if (abs(d.x) > hw) return vec4(vec3(1.0, 0.85, 0.3), star);
  vec3 col = vec3(0.05, 0.30, 0.20) * mix(1.0, 0.35, night);
  vec2 g = d * vec2(260.0, 160.0);
  vec2 cell = floor(g);
  float r = hash(cell + 5.0);
  if (r > 0.8) {
    float tw = 0.5 + 0.5 * sin(uTime * (2.0 + r * 3.0) + r * 40.0);
    vec3 lc = r > 0.94 ? vec3(1.0, 0.3, 0.25) : (r > 0.87 ? vec3(1.0, 0.85, 0.35) : vec3(0.45, 0.8, 1.0));
    col = mix(col, lc, smoothstep(0.42, 0.1, length(fract(g) - 0.5)) * (0.45 + 0.55 * tw));
  }
  return vec4(max(col, star * vec3(1.0, 0.85, 0.3)), 1.0);
}

// весенняя радуга за горами
vec3 rainbow(vec3 c, vec2 p) {
  if (uRainbow < 0.5) return c;
  float r = length((p - vec2(0.28, H - 0.18)) * vec2(aspect(), 1.0));
  float b = (r - 0.62) / 0.05;
  if (b < 0.0 || b > 1.0) return c;
  vec3 hue = clamp(abs(fract(b * 0.8 + vec3(0.0, 0.33, 0.67)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return mix(c, hue, 0.24 * sin(b * 3.14159) * uIntro);
}

// пар над незамерзающим озером (зима), лёгкий утренний туман (весна)
float mist(vec2 uv) {
  float amt = isS(1.0) + isS(2.0) * 0.4;
  if (amt < 0.01) return 0.0;
  float band = exp(-pow((uv.y - (H - 0.015)) / 0.075, 2.0));
  float qx = uv.x * aspect();
  float n = vnoise(vec2(qx * 2.5 + uTime * 0.05, uv.y * 9.0 - uTime * 0.07)) * 0.6
          + vnoise(vec2(qx * 6.0 - uTime * 0.08, uv.y * 22.0 - uTime * 0.16)) * 0.4;
  return band * smoothstep(0.22, 0.8, n) * amt * 0.95;
}

// падающее: снег (зима), лепестки урюка (весна), листья (осень); дальние слои мельче и медленнее
vec4 falling(vec2 uv) {
  float w = isS(1.0);
  float sp = isS(2.0);
  float au = isS(3.0);
  if (w + sp + au < 0.5) return vec4(0.0);
  vec4 acc = vec4(0.0);
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float dens = mix(1.0, 0.5, sp) * mix(1.0, 0.35, au);
    float sc = (6.0 + fl * 5.0) * mix(1.0, 0.8, au);
    float spd = (0.075 - fl * 0.017) * mix(1.0, 0.7, sp + au);
    vec2 q = uv * vec2(aspect(), 1.0) * sc;
    q.y += uTime * spd * sc;
    q.x += (sin(uTime * 0.35 + fl * 1.7) * 0.5 + uTilt * (1.2 - fl * 0.3)) * sc * 0.08 + uTime * 0.02 * sc * (sp + au);
    vec2 cell = floor(q);
    float h = hash(cell + fl * 17.0);
    if (h > 0.62 * dens) continue;
    vec2 f = fract(q) - 0.5 + (vec2(hash(cell + 3.1), hash(cell + 5.7)) - 0.5) * 0.5;
    f.x += sin(uTime * (0.8 + h * 1.6) + h * 30.0) * 0.18;
    float a = 0.95 - fl * 0.25;
    vec3 col;
    float m;
    if (w > 0.5) {
      float s = 0.05 + h * 0.07;
      m = smoothstep(s, s * 0.35, length(f));
      col = vec3(1.0);
    } else {
      float ang = uTime * (0.6 + h) + h * 6.28;
      float cs = cos(ang);
      float sn = sin(ang);
      vec2 g = mat2(cs, -sn, sn, cs) * f;
      float s = (sp > 0.5 ? 0.07 : 0.10) + h * 0.05;
      m = smoothstep(s, s * 0.6, length(g * vec2(1.0, sp > 0.5 ? 1.8 : 2.4)));
      m *= 0.55 + 0.45 * abs(sin(ang * 1.3)); // кружится: то ребро, то плоскость
      col = sp > 0.5 ? mix(vec3(1.0, 0.97, 0.98), vec3(0.99, 0.72, 0.80), hash(cell + 9.0))
                     : mix(vec3(0.98, 0.70, 0.18), vec3(0.85, 0.38, 0.12), hash(cell + 9.0));
    }
    float ma = m * a;
    acc.rgb = acc.rgb * (1.0 - ma) + col * ma;
    acc.a = acc.a * (1.0 - ma) + ma;
  }
  return acc;
}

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
  if (hs > mix(0.972, 0.962, isS(1.0))) {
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
    float sdep = mix(mix(0.03, 0.09, isS(1.0)), 0.04, isS(2.0));
    float snowLine = tall - (sdep + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * max(smoothstep(0.1, 0.16, tall), isS(1.0));
    float snowy = step(snowLine, h) * step(mix(0.105, 0.0, isS(1.0)), tall);
    c = mix(rock, vec3(0.62, 0.68, 0.84), snowy * 0.85);
  }
  float far = 0.055 + 0.035 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 6.9 + 0.4) + 0.01 * sin(x * 15.0);
  float near = 0.035 + 0.028 * sin(x * 4.6 + 2.0) + 0.012 * sin(x * 11.0 + 1.0) + 0.006 * sin(x * 27.0);
  if (h < far) c = mix(c, mix(vec3(0.06, 0.08, 0.16), vec3(0.20, 0.23, 0.34), isS(1.0)), 0.85);
  if (h < near) c = mix(c, mix(vec3(0.02, 0.035, 0.07), vec3(0.19, 0.23, 0.33), isS(1.0)), 0.95); // зимой — снег в лунном свете
  vec4 ntr = trees(x, h, near);
  c = mix(c, ntr.rgb * 0.22, ntr.a);
  vec4 nny = nyTree(p, 1.0);
  c = mix(c, nny.rgb, nny.a);
  // зима: дымок из труб над посёлками
  if (isS(1.0) > 0.5) {
    for (int i = 0; i < 5; i++) {
      float hh = p.y - H - 0.006;
      if (hh > 0.0 && hh < 0.07) {
        float dx = (p.x - uVil[i] - 0.004) * aspect() - sin(hh * 70.0 - uTime * 1.2) * 0.006 * (hh / 0.07) - hh * 0.12;
        float a = exp(-pow(dx / (0.0015 + hh * 0.08), 2.0)) * smoothstep(0.07, 0.0, hh) * smoothstep(0.0, 0.008, hh);
        c = mix(c, vec3(0.42, 0.45, 0.58), a * 0.35);
      }
    }
  }
  // весна: светлячки у берега
  if (isS(2.0) > 0.5 && p.y > H && p.y < H + 0.06) {
    vec2 fg = vec2(p.x * aspect() * 22.0, (p.y - H) * 60.0);
    vec2 fc = floor(fg);
    float fr = hash(fc + 2.0);
    if (fr > 0.8) {
      vec2 ff = fract(fg) - 0.5 + 0.3 * vec2(sin(uTime * 0.7 + fr * 20.0), cos(uTime * 0.9 + fr * 13.0));
      float tw = pow(0.5 + 0.5 * sin(uTime * (1.2 + fr * 2.0) + fr * 50.0), 3.0);
      c += vec3(0.75, 1.0, 0.45) * exp(-length(ff) * 18.0) * tw * 0.9;
    }
  }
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
  dawn = mix(dawn, mix(vec3(0.98, 0.79, 0.82), vec3(0.76, 0.86, 0.97), pow(t, 0.55)), isS(1.0)); // зима: холодное розово-голубое
  dawn = mix(dawn, mix(vec3(1.0, 0.82, 0.74), vec3(0.84, 0.93, 0.98), pow(t, 0.6)), isS(2.0));   // весна: свежее
  dawn = mix(dawn, mix(vec3(1.0, 0.60, 0.34), vec3(0.98, 0.87, 0.70), pow(t, 0.65)), isS(3.0));  // осень: янтарное
  vec3 c = mix(night, dawn, uIntro);
  vec2 sp = sunPos();
  vec2 d = (p - sp) * vec2(aspect(), 1.0);
  float r = length(d);
  c += mix(vec3(1.0, 0.55, 0.30), vec3(1.0, 0.80, 0.82), isS(1.0)) * mix(0.75, 0.45, isS(1.0)) * exp(-r * 4.0) * uIntro; // зимнее солнце бледнее
  c += vec3(1.0, 0.80, 0.55) * 0.35 * exp(-r * 14.0) * uIntro;
  vec3 skyHaze = c;  // небо без диска солнца — для дымки на горах
  c = rainbow(c, p);
  vec3 disk = mix(vec3(1.0, 0.70, 0.38), vec3(1.0, 0.90, 0.62), smoothstep(0.06, 0.0, r));
  disk = mix(disk, mix(vec3(1.0, 0.88, 0.80), vec3(1.0, 0.98, 0.93), smoothstep(0.06, 0.0, r)), isS(1.0)); // зимнее солнце — бледное
  c = mix(c, disk, smoothstep(0.062, 0.056, r));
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
    float sdep = mix(mix(0.03, 0.09, isS(1.0)), 0.04, isS(2.0)); // зимой снег до подножия, весной ещё лежит
    float snowLine = tall - (sdep + 0.012 * sin(xt * 37.0) + 0.007 * sin(xt * 83.0)) * max(smoothstep(0.1, 0.16, tall), isS(1.0));
    float snowy = step(snowLine, h0) * step(mix(0.105, 0.0, isS(1.0)), tall);
    vec3 snow = mix(mix(vec3(0.75, 0.78, 0.90), vec3(1.0, 0.90, 0.88), uIntro), mix(vec3(0.80, 0.85, 0.95), vec3(0.98, 0.95, 0.98), uIntro), isS(1.0));
    c = mix(rock, snow, snowy * 0.95);
  }
  float far = 0.055 + 0.035 * sin(x * 2.7 + 1.3) + 0.02 * sin(x * 6.9 + 0.4) + 0.01 * sin(x * 15.0);
  float near = 0.035 + 0.028 * sin(x * 4.6 + 2.0) + 0.012 * sin(x * 11.0 + 1.0) + 0.006 * sin(x * 27.0);
  float h = p.y - H;
  vec3 haze = mix(vec3(0.20, 0.24, 0.36), vec3(0.55, 0.52, 0.55), uIntro);
  haze = mix(haze, mix(vec3(0.45, 0.50, 0.64), vec3(0.82, 0.86, 0.93), uIntro), isS(1.0));
  haze = mix(haze, mix(vec3(0.20, 0.26, 0.30), vec3(0.50, 0.60, 0.52), uIntro), isS(2.0));
  haze = mix(haze, mix(vec3(0.24, 0.22, 0.30), vec3(0.62, 0.52, 0.42), uIntro), isS(3.0));
  vec3 nearCol = mix(vec3(0.05, 0.09, 0.16), vec3(0.10, 0.27, 0.29), uIntro);
  nearCol = mix(nearCol, mix(vec3(0.35, 0.40, 0.52), vec3(0.86, 0.90, 0.96), uIntro), isS(1.0)); // снежные холмы
  nearCol = mix(nearCol, mix(vec3(0.06, 0.12, 0.10), vec3(0.24, 0.48, 0.26), uIntro), isS(2.0)); // молодая трава
  nearCol = mix(nearCol, mix(vec3(0.10, 0.08, 0.06), vec3(0.42, 0.32, 0.16), uIntro), isS(3.0)); // сухая осенняя
  if (h < far) c = mix(c, haze, 0.75);
  if (h < near) {
    c = mix(c, nearCol, 0.92);
    c = tulips(c, x, h, near);
  }
  vec4 tr = trees(x, h, near);
  c = mix(c, tr.rgb * mix(0.35, 1.0, uIntro), tr.a);
  vec4 ny = nyTree(p, 0.0);
  c = mix(c, ny.rgb, ny.a);
  // заголовок (текстура с текстом)
  vec4 tx = texture2D(uText, p);
  c = mix(c, tx.rgb, tx.a * ta);
  return c;
}

vec3 scene(vec2 uv) {
  // заголовок над водой рисует страница (HTML), в шейдере — только его отражение
  if (uv.y >= H) return sky(uv, 0.0);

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
  deep = mix(deep, mix(vec3(0.04, 0.18, 0.28), vec3(0.20, 0.45, 0.58), (1.0 - depth) * uIntro + 0.1), isS(1.0));
  deep = mix(deep, mix(vec3(0.02, 0.13, 0.18), vec3(0.04, 0.33, 0.38), (1.0 - depth) * uIntro + 0.1), isS(3.0));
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
    return c;
  }

  // солнечная дорожка и блёстки
  float sx = sunPos().x;
  float col = exp(-pow((uv.x - sx) * aspect() / (0.025 + depth * 0.28), 2.0));
  float glint = pow(max(0.0, sin(w.x * 38.0 + t * 2.6 + n.x * 300.0) * sin(w.y * 19.0 - t * 3.3 + n.y * 300.0)), 24.0);
  c += vec3(1.0, 0.9, 0.7) * glint * col * 2.4 * uIntro;
  c += vec3(1.0, 0.62, 0.38) * col * 0.22 * uIntro * (0.6 + 0.4 * sin(w.y * 6.0 - t * 2.0 + n.x * 120.0));
  // мягкая виньетка к краю воды
  c *= 1.0 - depth * 0.25;
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = scene(uv);
  // пар / туман над водой
  vec3 mc = uNight > 0.5 ? vec3(0.30, 0.34, 0.48) : mix(vec3(0.88, 0.90, 0.95), vec3(0.98, 0.96, 0.96), uIntro);
  c = mix(c, mc, mist(uv));
  // снег / лепестки / листья — поверх всего; ночью приглушённые
  vec4 fall = falling(uv);
  fall.rgb *= mix(vec3(1.0), vec3(0.62, 0.68, 0.88), uNight);
  c = c * (1.0 - fall.a) + fall.rgb;
  gl_FragColor = vec4(c, 1.0);
}`;

export function LakeHero({
  night = false,
  villages = [],
  onTap,
  reflect,
  season = 0,
  tree = false,
}: {
  night?: boolean;
  villages?: number[];
  onTap?: (clientX: number, clientY: number) => void;
  reflect?: string | null;
  /** Время года: 0 лето (как в промо), 1 зима, 2 весна, 3 осень — SEASON_CODE из lib/season.ts */
  season?: number;
  /** Новогодняя ёлка на берегу */
  tree?: boolean;
} = {}) {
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
    gl.uniform1f(U('uSeason'), season);
    gl.uniform1f(U('uTree'), tree ? 1 : 0);
    // радуга — весенний сюрприз: днём, примерно в каждом третьем открытии
    gl.uniform1f(U('uRainbow'), season === 2 && !night && Math.random() < 0.34 ? 1 : 0);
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
      <div className={`leto-lake-fallback ${night ? 'night' : ''} ${['', 'winter', 'spring', 'autumn'][season] ?? ''}`} aria-hidden="true">
      </div>
    );
  return <canvas ref={ref} className="leto-lake" aria-hidden="true" />;
}
