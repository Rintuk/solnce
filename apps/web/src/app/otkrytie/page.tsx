'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Marck_Script } from 'next/font/google';
import type { PropertyType } from '@solnce/types';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { Wordmark } from '@/components/Logo';
import { PROMO_SEEN_KEY, PROMO_SESSION_KEY } from '@/lib/promoBoot';
import { DoorScene } from './DoorScene';
import './open.css';

/** Поиск по типам жилья (адрес — от корня сайта) */
const search = (types: PropertyType[]) => `/?radar=${encodeURIComponent(JSON.stringify({ types }))}`;
/** На адресе ветки (демо без базы) кнопки ведут на боевой сайт; на самом сайте — по своим адресам */
const liveBase = () => (/^promo-[\w-]+\.solnce\.pages\.dev$/.test(location.hostname) ? 'https://uplace.kg' : '');

/**
 * ПРОБА (ветка promo-open): промо к открытию «Открыто — двери Uplace».
 * Первый экран — дверь посреди гор, за ней летний день. Дальше за каждой дверью свой мир:
 * юрта, дом, квартира, пансионат, палатка — и дверь хозяина. Финал — та же дверь ночью.
 */
type Door = 'yurt' | 'house' | 'flat' | 'hotel' | 'tent' | 'host';
type Act = {
  door: Door;
  word: string;
  label: string;
  title: string;
  text: string;
  pose: KapiPose;
  href: string;
  btn: string;
  /** небо сверху и снизу, свет из двери, мир за дверью (верх, низ) */
  sky: [string, string];
  light: string;
  inside: [string, string];
};

const ACTS: Act[] = [
  { door: 'yurt', word: 'ЮРТА', label: 'Дверь юрты', title: 'Ночь в юрте', text: 'Войлок, кошма и звёзды над джайлоо. Проснуться в горах и пить чай у очага.', pose: 'mountains', href: search(['yurt']), btn: 'Юрты', sky: ['#171A3A', '#5A3868'], light: '#FFB25E', inside: ['#FFE6B0', '#F08A4B'] },
  { door: 'house', word: 'ДОМ', label: 'Калитка дома', title: 'Свой дом у воды', text: 'Двор, тишина и берег в двух шагах. Для семьи и большой компании.', pose: 'family', href: search(['house', 'townhouse']), btn: 'Дома', sky: ['#0F3442', '#2D7479'], light: '#FFD27A', inside: ['#FFF5DC', '#7FD3D9'] },
  { door: 'flat', word: 'КВАРТИРА', label: 'Дверь квартиры', title: 'Квартира в городе', text: 'На сутки, на месяц или надолго. Ключи — напрямую у хозяина, без посредников.', pose: 'city', href: search(['apartment']), btn: 'Квартиры', sky: ['#161D33', '#3A4874'], light: '#FFC98A', inside: ['#FFEACB', '#F29E5C'] },
  { door: 'hotel', word: 'ПАНСИОНАТ', label: 'Двери пансионата', title: 'Номер с завтраком', text: 'Пансионаты, отели и гостевые дома: бассейн, пляж и всё уже включено.', pose: 'beach', href: search(['pension', 'recreation', 'hotel', 'guesthouse', 'aparthotel', 'hostel']), btn: 'Пансионаты и отели', sky: ['#0C3536', '#1D6A66'], light: '#8FF2E2', inside: ['#EFFFFC', '#5ED6E0'] },
  { door: 'tent', word: 'ПАЛАТКА', label: 'Полог палатки', title: 'Под открытым небом', text: 'Палатки и глэмпинги — когда хочется уснуть под шум реки и треск костра.', pose: 'discovery', href: search(['tent']), btn: 'Палатки и глэмпинги', sky: ['#0B1726', '#21423A'], light: '#FF9F45', inside: ['#FFD08A', '#C2410C'] },
  { door: 'host', word: 'ХОЗЯЕВАМ', label: 'Твоя дверь', title: 'Открой свою дверь', text: 'Сдаёшь жильё? Гости пишут напрямую, а мы не берём ни сома с брони — 0% комиссии.', pose: 'success', href: '/host', btn: 'Сдать жильё', sky: ['#271A3A', '#86485C'], light: '#FFD27A', inside: ['#FFF6E0', '#FFC46B'] },
];

/** Детали, разлетающиеся вокруг Капи (позиции — в % от центра) */
const BURST = [
  { x: -34, y: -30, s: 1.0, k: 'spark' },
  { x: 32, y: -34, s: 0.8, k: 'ring' },
  { x: -40, y: 6, s: 0.7, k: 'dot' },
  { x: 40, y: 2, s: 1.1, k: 'spark' },
  { x: 2, y: -44, s: 0.6, k: 'ring' },
  { x: -12, y: 38, s: 0.6, k: 'spark' },
] as const;

/** Рукописный шрифт для «Входи» (с кириллицей) */
const script = Marck_Script({ subsets: ['latin', 'cyrillic'], weight: '400', variable: '--font-script', display: 'swap' });

/** Огни посёлков у подножия гор в финале (x — доля ширины, совпадает с огнями в шейдере) */
const PLACES = [
  { name: 'Бишкек', x: 0.1 },
  { name: 'Чолпон-Ата', x: 0.25 },
  { name: 'Каракол', x: 0.75 },
  { name: 'Ош', x: 0.9 },
];
/** На узком экране дверь шире — по краям только два огня */
const PLACES_MOBILE = [
  { name: 'Чолпон-Ата', x: 0.15 },
  { name: 'Бишкек', x: 0.85 },
];

export default function OpenPage() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [LIVE, setLive] = useState('');
  // промо показываем гостю один раз: открыл — больше не перекидываем с главной
  useEffect(() => {
    setLive(liveBase());
    try {
      localStorage.setItem(PROMO_SEEN_KEY, '1');
      sessionStorage.setItem(PROMO_SESSION_KEY, '1');
    } catch {
      /* приватный режим — не страшно */
    }
  }, []);
  const wishRef = useRef<HTMLHeadingElement>(null);
  const [wishOn, setWishOn] = useState(false);
  // финал: касание зажигает окошко чьего-то дома
  const [windows, setWindows] = useState<{ id: number; x: number; y: number }[]>([]);
  const light = (cx: number, cy: number) => {
    const sec = document.querySelector('.op-final')?.getBoundingClientRect();
    if (!sec) return;
    const y = cy - sec.top;
    if (y < sec.height * 0.62) return; // только на земле
    setWindows((ws) => [...ws.slice(-11), { id: Date.now() + Math.random(), x: cx - sec.left, y }]);
  };

  useEffect(() => {
    const el = wishRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => en.isIntersecting && setWishOn(true), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // только на этой странице: прокрутка примагничивается к дверям, фон под страницей — цвет ночи
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.scrollSnapType;
    const prevHtmlBg = html.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
    html.style.scrollSnapType = 'y mandatory';
    html.style.backgroundColor = '#030817';
    document.body.style.backgroundColor = '#030817';
    return () => {
      html.style.scrollSnapType = prev;
      html.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
    };
  }, []);

  useEffect(() => {
    setReduced(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    setNarrow(window.innerWidth < 640);
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = track.current;
      const st = stage.current;
      if (!el || !st) return;
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
      st.style.setProperty('--p', p.toFixed(4));
      const i = Math.min(ACTS.length - 1, Math.floor(p * ACTS.length));
      setAct((a) => (a === i ? a : i));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const a = ACTS[act];
  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const total = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + (total * (i + 0.5)) / ACTS.length, behavior: reduced ? 'auto' : 'smooth' });
  };
  const places = narrow ? PLACES_MOBILE : PLACES;

  return (
    <div className="op">
      <Link href={`${LIVE}/`} className="op-skip">
        Пропустить
      </Link>
      {/* Первый экран: дверь посреди гор, за ней — летний день */}
      <section className="op-intro">
        <DoorScene rest={0.3} />
        <h1 className="op-hero-title">
          <span className="op-hero-line l1">Открыто</span>
          <span className="op-hero-line l2">двери Uplace</span>
        </h1>
        <p className="op-kicker">Uplace · открытие</p>
        <div className="op-intro-bottom">
          {!reduced && <p className="op-hint">Коснись — дверь откроется шире</p>}
          <p className="op-lead">Жильё для отдыха и жизни — напрямую у хозяев. Листай: за каждой дверью свой мир.</p>
          <span className="op-scroll" aria-hidden="true">
            <span />
          </span>
        </div>
      </section>

      {/* Двери: прокрутка открывает следующую */}
      <div ref={track} className="op-track" style={{ height: `${ACTS.length * 100 + 60}vh` }}>
        {ACTS.map((x, i) => (
          <span key={x.word} className="op-snap" style={{ top: `${((i + 0.5) / ACTS.length) * (ACTS.length * 100 - 40)}vh` }} aria-hidden="true" />
        ))}
        <div
          ref={stage}
          className="op-stage"
          style={
            {
              '--sky1': a.sky[0],
              '--sky2': a.sky[1],
              '--light': a.light,
              '--in1': a.inside[0],
              '--in2': a.inside[1],
            } as React.CSSProperties
          }
        >
          <div className="op-word" aria-hidden="true" key={`w-${act}`} style={{ '--len': a.word.length } as React.CSSProperties}>
            {a.word.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${i * 45}ms` }}>
                {ch}
              </span>
            ))}
          </div>
          <div className="op-ground" aria-hidden="true" />

          {/* дверь этого мира: открывается, и из неё выходит Капи */}
          <div className={`op-door d-${a.door}`} key={`d-${act}`} aria-hidden="true">
            <div className="op-glow" />
            <div className="op-spill" />
            <div className="op-frame">
              <div className="op-in">
                <i className="op-in-scene" />
              </div>
              <div className="op-leaf l" />
              <div className="op-leaf r" />
              {a.door === 'flat' && <b className="op-plate">27</b>}
              {a.door === 'host' && <b className="op-sign">Открыто</b>}
            </div>
            <div className="op-burst">
              {BURST.map((b, i) => (
                <i key={i} className={`b-${b.k}`} style={{ '--x': `${b.x}%`, '--y': `${b.y}%`, '--s': b.s, animationDelay: `${700 + i * 40}ms` } as React.CSSProperties} />
              ))}
            </div>
            <div className="op-kapi">
              <Kapi pose={a.pose} height={420} priority className="h-full w-auto" />
            </div>
          </div>

          <div className="op-copy" key={`c-${act}`}>
            <p className="op-num">
              {String(act + 1).padStart(2, '0')} / {String(ACTS.length).padStart(2, '0')} · {a.label}
            </p>
            <h2 className="op-title">{a.title}</h2>
            <p className="op-text">{a.text}</p>
            <Link href={LIVE + a.href} className="op-glass">
              {a.btn}
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <nav className="op-dots" aria-label="Двери">
            {ACTS.map((x, i) => (
              <button key={x.word} type="button" aria-label={x.label} aria-current={i === act} onClick={() => goTo(i)} />
            ))}
          </nav>
          <div className="op-progress" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>

      {/* Финал: та же дверь, но ночью и настежь; касание земли зажигает окошко */}
      <section className="op-final">
        <DoorScene key={narrow ? 'n' : 'w'} night rest={1} villages={places.map((p) => p.x)} onTap={light} />
        <div className="op-windows" aria-hidden="true">
          {windows.map((w) => (
            <i key={w.id} style={{ left: w.x, top: w.y }} />
          ))}
        </div>
        <ul className="op-places" aria-label="Города и посёлки">
          {places.map((p) => (
            <li key={p.name} style={{ left: `${p.x * 100}%` }}>
              <Link href={`${LIVE}/?radar=${encodeURIComponent(JSON.stringify({ query: p.name }))}`}>{p.name}</Link>
            </li>
          ))}
        </ul>
        <h2 ref={wishRef} className={`op-wish ${script.variable} ${wishOn ? 'is-on' : ''}`} aria-label="Входи — открыто. Твоё место уже ждёт">
          <span className="w-script" aria-hidden="true">
            <svg viewBox="0 0 600 150" role="presentation">
              <text x="50%" y="78%" textAnchor="middle">
                Входи
              </text>
            </svg>
          </span>
          <span className="w-main" aria-hidden="true">
            открыто
          </span>
          <span className="w-caps" aria-hidden="true">
            твоё место уже ждёт
          </span>
        </h2>
        <div className="op-final-bottom">
          <div className="op-final-cta">
            <Link href={`${LIVE}/`} className="op-glass">
              Найти жильё
            </Link>
            <Link href={`${LIVE}/host`} className="op-glass">
              Сдать своё
            </Link>
          </div>
          <p className="op-note">
            {reduced ? '' : 'Коснись земли — зажги огонёк чьего-то дома. '}
            Бронируй напрямую у хозяев. Хозяевам — 0% комиссии с брони
          </p>
          <Wordmark className="text-3xl text-[#fff]! opacity-90" />
        </div>
      </section>
    </div>
  );
}
