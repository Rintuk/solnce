'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { LogoMark, Wordmark } from '@/components/Logo';
import { LakeHero } from './LakeHero';
import './leto.css';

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

export default function LetoPage() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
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
            <p className="leto-hint">Коснись воды — пойдут круги</p>
            <p className="leto-lead">Один день от рассвета до заката. Листай — и выбери, где проснуться завтра.</p>
            <span className="leto-scroll" aria-hidden="true">
              <span />
            </span>
          </div>
        </section>
      )}

      {/* Сцена: прокрутка ведёт день */}
      <div ref={track} className="leto-track" style={{ height: `${ACTS.length * 100 + 60}vh` }}>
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
            <Link href={a.word === 'ВЕЧЕР' ? '/' : `/?radar=${encodeURIComponent(JSON.stringify({ query: place(a.word) }))}`} className="leto-btn">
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

      {/* Финал */}
      <section className="leto-final">
        <div className="leto-stars" aria-hidden="true" />
        <div className="leto-final-inner">
          <Kapi pose="evening" height={220} className="mx-auto h-[180px] w-auto md:h-[220px]" />
          <h2 className="leto-final-title">Найди своё место у воды</h2>
          <p className="leto-final-text">Дома, коттеджи и пансионаты напрямую у хозяев — без комиссии. Радар сам сообщит, когда освободятся нужные даты.</p>
          <div className="leto-final-cta">
            <Link href="/" className="btn-3d flex h-14 items-center justify-center rounded-full bg-coral px-8 text-lg font-bold text-white">
              Найти жильё
            </Link>
            <Link href="/radar" className="flex h-14 items-center justify-center rounded-full border border-white/40 px-7 font-semibold text-white hover:bg-white/10">
              Включить радар
            </Link>
          </div>
          <p className="leto-final-brand">
            <Wordmark className="text-3xl text-white!" />
          </p>
        </div>
      </section>
    </div>
  );
}
