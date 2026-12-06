'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { Wordmark } from '@/components/Logo';
import { LakeHero } from '@/components/promo/LakeScene';
import './why.css';

/**
 * ПРОБА (ветка promo-why): промо «Зачем Uplace» — по стандарту промо (см. «Лето на Иссык-Куле»).
 * 1) хаос переписок смывает волна → живое озеро и заголовок «Отпуск без переписок»;
 * 2) выгоды по моментам с переключателем «Ищу / Сдаю», у каждой — Капи и мини-экран функции;
 * 3) ночной финал с призывом начать.
 */
type Mock = 'map' | 'zero' | 'radar' | 'offer' | 'review' | 'weather' | 'listing' | 'request' | 'demand' | 'rating' | 'stats';
type Moment = { word: string; title: string; text: string; pose: KapiPose; mock: Mock; sky: [string, string]; accent: string };

const GUEST: Moment[] = [
  { word: 'КАРТА', title: 'Всё свободное — на карте', text: 'Даты, цена, гости — и сразу видно, что свободно. Без звонков и «а на двенадцатое есть?».', pose: 'map', mock: 'map', sky: ['#E3F4FA', '#9ED8EA'], accent: '#00A896' },
  { word: '0%', title: 'Без комиссии', text: 'Платишь хозяину напрямую, как договоритесь. Мы не берём ни сома с брони.', pose: 'deal', mock: 'zero', sky: ['#FFF1E2', '#FFC9A3'], accent: '#FF6B4A' },
  { word: 'РАДАР', title: 'Радар ловит за тебя', text: 'Нет свободного? Включи радар — пришлю, когда освободятся даты или упадёт цена.', pose: 'found', mock: 'radar', sky: ['#E2F6F1', '#93DCCB'], accent: '#00796B' },
  { word: 'СКИДКА', title: 'Хозяева предлагают цену', text: 'Покажи свой бюджет — хозяева рядом предложат цену только для тебя.', pose: 'discount', mock: 'offer', sky: ['#FFF3D9', '#FFD27A'], accent: '#E2552F' },
  { word: 'ОТЗЫВЫ', title: 'Только честные отзывы', text: 'Оставить отзыв может лишь тот, кто правда жил. Никаких накруток.', pose: 'success', mock: 'review', sky: ['#EEEAFB', '#C7BCF0'], accent: '#5A4AA8' },
  { word: 'ПОГОДА', title: 'Солнце — по прогнозу', text: 'Погода прямо в календаре бронирования: выбирай солнечные дни.', pose: 'beach', mock: 'weather', sky: ['#FFE6D2', '#FFB38A'], accent: '#FF6B4A' },
];

const HOST: Moment[] = [
  { word: 'БЕСПЛАТНО', title: 'Разместись за 10 минут', text: 'Фото, цены, календарь — и объявление в поиске. Размещение бесплатное.', pose: 'host', mock: 'listing', sky: ['#E3F4FA', '#9ED8EA'], accent: '#00A896' },
  { word: 'ЗАПРОСЫ', title: 'Все гости — в одном окне', text: 'Запросы, чат и календарь занятости в одном месте. Никаких тетрадок и пропущенных.', pose: 'phone', mock: 'request', sky: ['#FFF1E2', '#FFC9A3'], accent: '#FF6B4A' },
  { word: 'СПРОС', title: 'Видишь, кто ищет рядом', text: 'Гости с бюджетом в твоём посёлке. Сделай им цену — и забери бронь, пока другие ждут.', pose: 'search', mock: 'demand', sky: ['#E2F6F1', '#93DCCB'], accent: '#00796B' },
  { word: 'РЕЙТИНГ', title: 'Знаешь, кого пускаешь', text: 'Оценки гостей от других хозяев. Видят только хозяева — честно и без обид.', pose: 'verify', mock: 'rating', sky: ['#EEEAFB', '#C7BCF0'], accent: '#5A4AA8' },
  { word: 'ЦИФРЫ', title: 'Видно, что работает', text: 'Просмотры, запросы, оценки — статистика по каждому объекту.', pose: 'office', mock: 'stats', sky: ['#FFF3D9', '#FFD27A'], accent: '#E2552F' },
];

/** Сообщения из «старого» поиска жилья — их смывает волна */
const CHAOS = [
  { t: 'А фото есть?', x: 8, y: 14, side: 'l' },
  { t: 'Свободно на 12-е?', x: 52, y: 10, side: 'r' },
  { t: 'Сколько за ночь??', x: 14, y: 30, side: 'l' },
  { t: 'Скиньте геолокацию', x: 50, y: 26, side: 'r' },
  { t: '📞 Пропущенный вызов (3)', x: 22, y: 46, side: 'call' },
  { t: 'Уже сдали, извините', x: 46, y: 42, side: 'r' },
  { t: 'А до пляжа далеко?', x: 6, y: 58, side: 'l' },
  { t: 'Предоплату на карту', x: 54, y: 60, side: 'r' },
  { t: 'Алло? Вас не слышно', x: 18, y: 72, side: 'l' },
];

/** Огни посёлков в финале */
const VILLAGES = [
  { name: 'Балыкчы', x: 0.1, minor: true },
  { name: 'Чолпон-Ата', x: 0.3 },
  { name: 'Бостери', x: 0.48 },
  { name: 'Каракол', x: 0.7 },
  { name: 'Тамга', x: 0.88, minor: true },
];
const VILLAGES_MOBILE = [
  { name: 'Чолпон-Ата', x: 0.2 },
  { name: 'Бостери', x: 0.52 },
  { name: 'Каракол', x: 0.82 },
];

export default function WhyPage() {
  const [mode, setMode] = useState<'guest' | 'host'>('guest');
  const moments = mode === 'guest' ? GUEST : HOST;
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [washed, setWashed] = useState(false);

  // хаос переписок ~5 с (успеть прочитать), затем его смывает волна
  useEffect(() => {
    const r = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    setReduced(r);
    setNarrow(window.innerWidth < 640);
    // сообщения — раз в 0,75 с, последнее видно к ~7 с; затем 3 с паузы, чтобы человек понял, что происходит
    const t = setTimeout(() => setWashed(true), r ? 0 : 10000);
    return () => clearTimeout(t);
  }, []);

  // только на этой странице: примагничивание прокрутки и ночной фон под финалом
  useEffect(() => {
    const html = document.documentElement;
    const prev = { snap: html.style.scrollSnapType, bg: html.style.backgroundColor, body: document.body.style.backgroundColor };
    html.style.scrollSnapType = 'y mandatory';
    html.style.backgroundColor = '#030817';
    document.body.style.backgroundColor = '#030817';
    return () => {
      html.style.scrollSnapType = prev.snap;
      html.style.backgroundColor = prev.bg;
      document.body.style.backgroundColor = prev.body;
    };
  }, []);

  // прокрутка ведёт моменты
  useEffect(() => {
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
      const i = Math.min(moments.length - 1, Math.floor(p * moments.length));
      setAct((a) => (a === i ? a : i));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
  }, [moments.length]);

  const switchMode = (m: 'guest' | 'host') => {
    if (m === mode) return;
    setMode(m);
    setAct(0);
    // к первому моменту новой истории
    requestAnimationFrame(() => {
      const el = track.current;
      if (el) window.scrollTo({ top: el.offsetTop + ((el.offsetHeight - window.innerHeight) * 0.5) / (m === 'guest' ? GUEST.length : HOST.length), behavior: 'auto' });
    });
  };

  const a = moments[Math.min(act, moments.length - 1)];
  const villages = narrow ? VILLAGES_MOBILE : VILLAGES;
  const trackVh = moments.length * 100 + 60;

  return (
    <div className="why">
      {/* 1. Было → стало: переписки смывает волна */}
      <section className="why-intro">
        <LakeHero />
        {!washed && (
          <div className="why-chaos" aria-hidden="true">
            {CHAOS.map((c, i) => (
              <span key={i} className={`why-bubble ${c.side}`} style={{ left: `${c.x}%`, top: `${c.y}%`, animationDelay: `${0.4 + i * 0.75}s` }}>
                {c.t}
              </span>
            ))}
          </div>
        )}
        {!reduced && <div className={`why-wave ${washed ? 'go' : ''}`} aria-hidden="true" />}
        <p className="why-kicker">Uplace · аренда у Иссык-Куля напрямую</p>
        <h1 className={`why-title ${washed ? 'is-on' : ''}`}>
          <span className="leto-hero-line t1" data-text="Отпуск" data-reflect="#E2552F">
            Отпуск
          </span>
          <span className="leto-hero-line t2" data-text="БЕЗ ПЕРЕПИСОК" data-reflect="#0A2F35">
            без переписок
          </span>
        </h1>
        <div className="why-intro-bottom">
          <p className="why-hint">Смотри, как это работает</p>
          <p className="why-lead">Жильё, хозяева и цены — в одном месте. Листай вниз.</p>
          <span className="why-scroll" aria-hidden="true">
            <span />
          </span>
        </div>
      </section>

      {/* 2. Выгоды по моментам */}
      <div ref={track} className="why-track" style={{ height: `${trackVh}vh` }}>
        {moments.map((m, i) => (
          <span key={`${mode}-${m.word}`} className="why-snap" style={{ top: `${((i + 0.5) / moments.length) * (moments.length * 100 - 40)}vh` }} aria-hidden="true" />
        ))}
        <div
          ref={stage}
          className="why-stage"
          style={{ '--sky1': a.sky[0], '--sky2': a.sky[1], '--accent': a.accent } as React.CSSProperties}
        >
          <div className="why-toggle" role="tablist" aria-label="Для кого">
            <button type="button" role="tab" aria-selected={mode === 'guest'} onClick={() => switchMode('guest')}>
              Я ищу жильё
            </button>
            <button type="button" role="tab" aria-selected={mode === 'host'} onClick={() => switchMode('host')}>
              Я сдаю жильё
            </button>
          </div>

          <div className="why-word" aria-hidden="true" key={`w-${mode}-${act}`} style={{ '--len': a.word.length } as React.CSSProperties}>
            {a.word.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${i * 40}ms` }}>
                {ch}
              </span>
            ))}
          </div>

          <div className="why-copy" key={`c-${mode}-${act}`}>
            <p className="why-step">
              {String(act + 1).padStart(2, '0')} / {String(moments.length).padStart(2, '0')}
            </p>
            <h2 className="why-h2">{a.title}</h2>
            <p className="why-text">{a.text}</p>
          </div>

          <div className="why-visual" key={`v-${mode}-${act}`}>
            <div className="why-phone">
              <MockScreen kind={a.mock} />
            </div>
            <div className="why-kapi">
              <Kapi pose={a.pose} height={300} className="h-full w-auto" />
            </div>
          </div>

          <nav className="why-dots" aria-label="Выгоды">
            {moments.map((m, i) => (
              <span key={m.word} aria-current={i === act} />
            ))}
          </nav>
          <div className="why-progress" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>

      {/* 3. Финал: ночное озеро */}
      <section className="why-final">
        {reduced ? <div className="why-night-fallback" aria-hidden="true" /> : <LakeHero key={narrow ? 'n' : 'w'} night villages={villages.map((v) => v.x)} />}
        <ul className="why-villages" aria-label="Посёлки">
          {villages.map((v) => (
            <li key={v.name} className={'minor' in v && v.minor ? 'minor' : ''} style={{ left: `${v.x * 100}%` }}>
              <Link href={`/?radar=${encodeURIComponent(JSON.stringify({ query: v.name }))}`}>{v.name}</Link>
            </li>
          ))}
        </ul>
        <h2 className="why-final-title">
          <span className="leto-wish-line f1" data-text="Всё рядом" data-reflect="#C9D4FF">
            Всё рядом
          </span>
          <span className="leto-wish-line f2" data-text="ЖИЛЬЁ · ХОЗЯЕВА · ОЗЕРО" data-reflect="#AEB9E0">
            жильё · хозяева · озеро
          </span>
        </h2>
        <div className="why-final-bottom">
          <div className="why-cta">
            <Link href="/" className="why-btn">
              Найти жильё
            </Link>
            <Link href="/login?mode=register" className="why-btn">
              Разместить жильё
            </Link>
          </div>
          <p className="why-note">Бесплатно для гостей и хозяев. Бронь — напрямую, без комиссии.</p>
          <Wordmark className="text-3xl text-white!" />
        </div>
      </section>
    </div>
  );
}

/** Мини-экран функции — стилизованный, без настоящих данных */
function MockScreen({ kind }: { kind: Mock }) {
  switch (kind) {
    case 'map':
      return (
        <div className="m-map">
          <div className="m-search">🔍 Бостери · 12–18 июля · 2 гостя</div>
          <div className="m-lake" />
          {[
            [22, 40, '6 500'],
            [48, 30, '9 000'],
            [66, 52, '4 800'],
            [36, 66, '12 000'],
          ].map(([x, y, p], i) => (
            <span key={i} className="m-pin" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${0.3 + i * 0.15}s` }}>
              {p} с
            </span>
          ))}
        </div>
      );
    case 'zero':
      return (
        <div className="m-card">
          <p className="m-small">Итого за 6 ночей</p>
          <div className="m-row">
            <span>Проживание</span>
            <b>39 000 с</b>
          </div>
          <div className="m-row hl">
            <span>Комиссия сервиса</span>
            <b>0 с</b>
          </div>
          <div className="m-row">
            <span>Оплата</span>
            <b>хозяину напрямую</b>
          </div>
          <div className="m-big">0%</div>
        </div>
      );
    case 'radar':
      return (
        <div className="m-notif-wrap">
          <div className="m-notif">
            <span className="m-ic">📡</span>
            <div>
              <b>Радар: освободились даты — Бостери</b>
              <p>Дом у озера свободно 12.07–18.07</p>
            </div>
          </div>
          <div className="m-notif second">
            <span className="m-ic">📉</span>
            <div>
              <b>Радар: цена снизилась</b>
              <p>Коттедж «Сосны»: 9 000 → 7 500 с</p>
            </div>
          </div>
        </div>
      );
    case 'offer':
      return (
        <div className="m-card">
          <p className="m-tag">🎁 Только для вас</p>
          <p className="m-title">Дом с садом · Чолпон-Ата</p>
          <div className="m-price">
            <s>8 000 с</s> <b>6 400 с</b>
          </div>
          <p className="m-small">Предложение действует 3 часа</p>
          <span className="m-btn">Забронировать</span>
        </div>
      );
    case 'review':
      return (
        <div className="m-card">
          <div className="m-stars">★★★★★</div>
          <p className="m-quote">«Чисто, тихо, до воды две минуты. Хозяйка встретила с чаем».</p>
          <p className="m-small">Айгуль · жила в июле</p>
          <p className="m-ok">✓ Отзыв после настоящей поездки</p>
        </div>
      );
    case 'weather':
      return (
        <div className="m-card">
          <p className="m-small">Июль</p>
          <div className="m-cal">
            {['☀️ 27°', '☀️ 28°', '🌤️ 25°', '☀️ 29°', '⛅ 24°', '☀️ 28°', '☀️ 30°'].map((w, i) => (
              <span key={i} className={i >= 1 && i <= 4 ? 'sel' : ''}>
                <i>{w}</i>
                {12 + i}
              </span>
            ))}
          </div>
        </div>
      );
    case 'listing':
      return (
        <div className="m-card">
          <div className="m-photo" />
          <p className="m-title">Гостевой дом «Ак-Терек»</p>
          <p className="m-small">Бостери · до 6 гостей · 5 500 с/ночь</p>
          <p className="m-ok">✓ Опубликовано · видно в поиске</p>
        </div>
      );
    case 'request':
      return (
        <div className="m-card">
          <p className="m-tag">Новый запрос</p>
          <p className="m-title">Айгуль · 12–18 июля · 2 гостя</p>
          <p className="m-quote">«Едем с ребёнком, приедем вечером».</p>
          <div className="m-two">
            <span className="m-btn">Подтвердить</span>
            <span className="m-btn ghost">Написать</span>
          </div>
        </div>
      );
    case 'demand':
      return (
        <div className="m-card">
          <p className="m-tag">📡 Спрос рядом</p>
          <p className="m-title">Гость ищет в Бостери</p>
          <p className="m-small">12–18 июля · 3 гостя · бюджет до 5 000 с</p>
          <div className="m-price">
            <s>5 500 с</s> <b>5 000 с</b>
          </div>
          <span className="m-btn">Предложить цену</span>
        </div>
      );
    case 'rating':
      return (
        <div className="m-card">
          <p className="m-title">Бакыт · запрос на бронь</p>
          <p className="m-badge">★ 4,9 · 7 отзывов хозяев</p>
          <p className="m-quote">«Аккуратный, вежливый, оставил порядок».</p>
          <p className="m-small">Видят только хозяева</p>
        </div>
      );
    case 'stats':
      return (
        <div className="m-card">
          <p className="m-small">Просмотры за неделю</p>
          <div className="m-bars">
            {[38, 52, 46, 70, 64, 88, 96].map((h, i) => (
              <span key={i} style={{ height: `${h}%`, animationDelay: `${0.2 + i * 0.07}s` }} />
            ))}
          </div>
          <div className="m-row">
            <span>Запросы</span>
            <b>12</b>
          </div>
          <div className="m-row">
            <span>Оценка гостей</span>
            <b>★ 4,9</b>
          </div>
        </div>
      );
  }
}
