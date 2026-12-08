'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { LogoMark, Wordmark } from '@/components/Logo';
import { Marck_Script } from 'next/font/google';
import { LakeHero } from './LakeHero';
import './leto.css';

// Промо открывают по адресу ветки (там демо без базы) — кнопки ведут на рабочий сайт
const LIVE = 'https://solnce.pages.dev';

/**
 * ПРОБА (ветка promo-leto): промо-страница «Лето на Иссык-Куле».
 * Прокрутка ведёт день от рассвета к закату: небо меняет цвета, солнце идёт по дуге,
 * огромное название места прокатывается по буквам, Капи влетает на сцену, вокруг разлетаются детали.
 */
type Act = {
  word: string;
  title: string;
  text: string;
  pose: KapiPose;
  /** небо сверху, небо снизу, акцент, вода */
  sky: [string, string];
  accent: string;
  water: string;
  time: string;
};

const ACTS: Act[] = [
  { word: 'БОСТЕРИ', time: '07:00', title: 'Утро у воды', text: 'Тёплый песок, тихая вода и первый кофе с видом на горы. Жильё в двух шагах от пляжа.', pose: 'beach', sky: ['#FFE3CF', '#FFB896'], accent: '#FF6B4A', water: '#4FC3C9' },
  { word: 'ЧОЛПОН-АТА', time: '11:00', title: 'Прогулка на катере', text: 'Катера, катамараны и самая прозрачная вода — Иссык-Куль виден до дна.', pose: 'boat', sky: ['#D6F1FA', '#7FCDE6'], accent: '#00A896', water: '#2E9FC4' },
  { word: 'КАРАКОЛ', time: '14:00', title: 'Горы рядом', text: 'Ущелья, водопады и альпийские луга — час от берега, и ты в горах.', pose: 'mountains', sky: ['#DDF3E6', '#8ED1B0'], accent: '#00796B', water: '#3AA89A' },
  { word: 'ТАМГА', time: '17:00', title: 'Скорость и брызги', text: 'Гидроциклы, сапы и волны — день, который хочется повторить.', pose: 'jetski', sky: ['#C9EEF0', '#3CC6BC'], accent: '#0A6E8A', water: '#1C8FA8' },
  { word: 'ВЕЧЕР', time: '20:30', title: 'Шашлык на закате', text: 'Огонь, друзья и небо, которое горит над озером. Лучшее время дня.', pose: 'bbq', sky: ['#FFC08F', '#8A5A9E'], accent: '#F2B544', water: '#5E5A9A' },
];

/** Детали, разлетающиеся вокруг Капи (позиции — в % от центра сцены) */
const BURST = [
  { x: -34, y: -30, s: 1.0, k: 'spark' },
  { x: 32, y: -34, s: 0.8, k: 'ring' },
  { x: -40, y: 6, s: 0.7, k: 'dot' },
  { x: 40, y: 2, s: 1.1, k: 'spark' },
  { x: -26, y: 34, s: 0.9, k: 'wave' },
  { x: 28, y: 32, s: 0.7, k: 'dot' },
  { x: 2, y: -44, s: 0.6, k: 'ring' },
  { x: -10, y: 40, s: 0.6, k: 'spark' },
] as const;

/** «ЧОЛПОН-АТА» → «Чолпон-Ата» */
const place = (w: string) => w.toLowerCase().replace(/(^|[-\s])(\S)/g, (_, s: string, c: string) => s + c.toUpperCase());

/** Рукописный шрифт для «Загадай» (с кириллицей) */
const script = Marck_Script({ subsets: ['latin', 'cyrillic'], weight: '400', variable: '--font-script', display: 'swap' });

/** Огни посёлков на ночном берегу (x — доля ширины, совпадает с огнями в шейдере) */
const VILLAGES = [
  { name: 'Балыкчы', x: 0.1, minor: true },
  { name: 'Чолпон-Ата', x: 0.3 },
  { name: 'Бостери', x: 0.48 },
  { name: 'Каракол', x: 0.7 },
  { name: 'Тамга', x: 0.88, minor: true },
];
/** На узком экране — три посёлка, шире друг от друга */
const VILLAGES_MOBILE = [
  { name: 'Чолпон-Ата', x: 0.2 },
  { name: 'Бостери', x: 0.52 },
  { name: 'Каракол', x: 0.82 },
];
/** Светлячки над водой — одинаковые на сервере и в браузере (без Math.random) */
const FLIES = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37 + 11) % 96,
  y: 8 + ((i * 23) % 30),
  d: (i * 0.7) % 5,
  t: 6 + (i % 5) * 1.3,
}));

export default function LetoPage() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const wishRef = useRef<HTMLHeadingElement>(null);
  const [wishOn, setWishOn] = useState(false);
  useEffect(() => {
    const el = wishRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => en.isIntersecting && setWishOn(true), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // бумажные фонарики: касание финала — фонарик улетает вверх и становится звездой
  const [lanterns, setLanterns] = useState<{ id: number; x: number; y: number; sway: number }[]>([]);
  const launch = (cx: number, cy: number) => {
    const sec = document.querySelector('.leto-final-night')?.getBoundingClientRect();
    if (!sec) return;
    const id = Date.now() + Math.random();
    setLanterns((ls) => [...ls.slice(-9), { id, x: cx - sec.left, y: cy - sec.top, sway: Math.round((Math.random() - 0.5) * 60) }]);
  };

  // только на этой странице: прокрутка примагничивается к моментам дня
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.scrollSnapType;
    html.style.scrollSnapType = 'y mandatory';
    // под финалом и при «оттягивании» страницы в конце — ночной цвет, а не цвет сайта
    const prevHtmlBg = html.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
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
      // непрерывные значения — без перерисовки React: солнце, параллакс, полоса прогресса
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

  return (
    <div className="leto">
      {/* Вступление */}
      {reduced ? (
        <section className="leto-intro">
          <div className="leto-intro-inner">
            <LogoMark size={92} />
            <p className="leto-kicker">Uplace · лето 2027</p>
            <h1 className="leto-h1">
              Лето
              <br />
              на&nbsp;Иссык-Куле
            </h1>
            <p className="leto-lead">Один день от рассвета до заката. Листай — и выбери, где проснуться завтра.</p>
          </div>
        </section>
      ) : (
        /* «живое озеро»: рассвет, рябь, солнечная дорожка, заголовок отражается в воде; касание — круги */
        <section className="leto-intro leto-intro-sparks leto-intro-lake">
          <LakeHero />
          <h1 className="leto-hero-title">
            <span className="leto-hero-line l1" data-text="Лето" data-reflect="#E2552F">
              Лето
            </span>
            <span className="leto-hero-line l2" data-text="НА ИССЫК-КУЛЕ" data-reflect="#0A2F35">
              на Иссык-Куле
            </span>
          </h1>
          <p className="leto-kicker leto-intro-top">Uplace · лето 2027</p>
          <div className="leto-intro-bottom">
            <p className="leto-hint">Прикоснись к озеру — почувствуй Иссык-Куль!</p>
            <p className="leto-lead">Один день от рассвета до заката. Листай — и выбери, где проснуться завтра.</p>
            <span className="leto-scroll" aria-hidden="true">
              <span />
            </span>
          </div>
        </section>
      )}

      {/* Сцена: прокрутка ведёт день */}
      <div ref={track} className="leto-track" style={{ height: `${ACTS.length * 100 + 60}vh` }}>
        {/* точки «примагничивания»: середина каждого момента дня */}
        {ACTS.map((x, i) => (
          <span key={x.word} className="leto-snap" style={{ top: `${((i + 0.5) / ACTS.length) * (ACTS.length * 100 - 40)}vh` }} aria-hidden="true" />
        ))}
        <div
          ref={stage}
          className="leto-stage"
          style={
            {
              '--sky1': a.sky[0],
              '--sky2': a.sky[1],
              '--accent': a.accent,
              '--water': a.water,
            } as React.CSSProperties
          }
        >
          {/* солнце по дуге: восход → зенит → закат */}
          <div className="leto-sun" aria-hidden="true" />

          {/* огромное слово позади */}
          <div className="leto-word" aria-hidden="true" key={`w-${act}`} style={{ '--len': a.word.length } as React.CSSProperties}>
            {a.word.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${i * 45}ms` }}>
                {ch}
              </span>
            ))}
          </div>

          {/* горы и вода — параллакс */}
          <svg className="leto-mountains far" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 400 L0 250 L140 160 L260 230 L420 110 L560 220 L700 140 L860 240 L1000 120 L1160 220 L1300 150 L1440 230 L1440 400 Z" />
          </svg>
          <svg className="leto-mountains near" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 400 L0 300 L200 210 L330 280 L520 190 L700 300 L880 200 L1060 290 L1240 210 L1440 300 L1440 400 Z" />
          </svg>
          <div className="leto-water" aria-hidden="true">
            <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w1">
              <path d="M0 40 Q 180 10 360 40 T 720 40 T 1080 40 T 1440 40 V120 H0 Z" />
            </svg>
            <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w2">
              <path d="M0 50 Q 180 20 360 50 T 720 50 T 1080 50 T 1440 50 V120 H0 Z" />
            </svg>
          </div>

          {/* Капи и разлетающиеся детали */}
          <div className="leto-hero" key={`h-${act}`}>
            <div className="leto-burst" aria-hidden="true">
              {BURST.map((b, i) => (
                <i
                  key={i}
                  className={`b-${b.k}`}
                  style={{ '--x': `${b.x}%`, '--y': `${b.y}%`, '--s': b.s, animationDelay: `${120 + i * 40}ms` } as React.CSSProperties}
                />
              ))}
            </div>
            <div className="leto-kapi">
              <Kapi pose={a.pose} height={420} priority className="h-full w-auto" />
            </div>
          </div>

          {/* текст акта */}
          <div className="leto-copy" key={`c-${act}`}>
            <p className="leto-time">
              {String(act + 1).padStart(2, '0')} / {String(ACTS.length).padStart(2, '0')} · {a.time}
            </p>
            <h2 className="leto-title">{a.title}</h2>
            <p className="leto-text">{a.text}</p>
            <Link href={a.word === 'ВЕЧЕР' ? `${LIVE}/` : `${LIVE}/?radar=${encodeURIComponent(JSON.stringify({ query: place(a.word) }))}`} className="leto-btn">
              Жильё {a.word === 'ВЕЧЕР' ? 'у воды' : `— ${place(a.word)}`}
            </Link>
          </div>

          {/* точки навигации и полоса дня */}
          <nav className="leto-dots" aria-label="Время дня">
            {ACTS.map((x, i) => (
              <button key={x.word} type="button" aria-label={`${x.time} — ${x.title}`} aria-current={i === act} onClick={() => goTo(i)} />
            ))}
          </nav>
          <div className="leto-progress" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>

      {/* Финал: ночное озеро — луна, звёзды, огни посёлков; касание запускает фонарик */}
      <section className="leto-final leto-final-night">
        {reduced ? <div className="leto-stars" aria-hidden="true" /> : <LakeHero key={narrow ? 'n' : 'w'} night villages={(narrow ? VILLAGES_MOBILE : VILLAGES).map((v) => v.x)} onTap={launch} />}
        {!reduced && (
          <div className="leto-flies" aria-hidden="true">
            {FLIES.map((f, i) => (
              <i key={i} style={{ left: `${f.x}%`, bottom: `${f.y}%`, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` } as React.CSSProperties} />
            ))}
          </div>
        )}
        <div className="leto-lanterns" aria-hidden="true">
          {lanterns.map((l) => (
            <i key={l.id} style={{ left: l.x, top: l.y, '--sway': `${l.sway}px` } as React.CSSProperties} />
          ))}
        </div>
        <ul className="leto-villages" aria-label="Посёлки на берегу">
          {(narrow ? VILLAGES_MOBILE : VILLAGES).map((v) => (
            <li key={v.name} className={'minor' in v && v.minor ? 'minor' : ''} style={{ left: `${v.x * 100}%` }}>
              <Link href={`${LIVE}/?radar=${encodeURIComponent(JSON.stringify({ query: v.name }))}`}>{v.name}</Link>
            </li>
          ))}
        </ul>
        <div className="leto-final-inner">
          {/* «Загадай» пишется в небе от руки, «лето» — лунным серебром; оба отражаются в воде */}
          <h2 ref={wishRef} className={`leto-wish ${script.variable} ${wishOn ? 'is-on' : ''}`} aria-label="Загадай лето — и оно сбудется на Иссык-Куле">
            <span className="leto-wish-line w-script" data-text="Загадай" data-reflect="#C9D4FF" aria-hidden="true">
              <svg viewBox="0 0 600 150" role="presentation">
                <text x="50%" y="78%" textAnchor="middle">
                  Загадай
                </text>
              </svg>
            </span>
            <span className="leto-wish-line w-leto" data-text="лето" data-reflect="#C9D4FF" aria-hidden="true">
              лето
            </span>
            <span className="leto-wish-line w-caps" data-text="И ОНО СБУДЕТСЯ НА ИССЫК-КУЛЕ" data-reflect="#AEB9E0" aria-hidden="true">
              и оно сбудется на Иссык-Куле
            </span>
          </h2>
        </div>
        <div className="leto-final-bottom">
          <div className="leto-final-cta">
            <Link href={`${LIVE}/`} className="leto-night-btn">
              Найти жильё
            </Link>
            <Link href={`${LIVE}/radar`} className="leto-night-btn">
              Включить радар
            </Link>
          </div>
          <p className="leto-night-note">
            {reduced ? '' : 'Коснись воды — загадай желание фонариком. '}
            Жильё для отпуска бронируй напрямую у хозяев, без комиссии
          </p>
          <Wordmark className="text-3xl text-white!" />
        </div>
      </section>
    </div>
  );
}
