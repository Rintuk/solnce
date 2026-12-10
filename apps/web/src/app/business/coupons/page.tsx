'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { QrCode } from '@/components/coupons/QrCode';
import { OtherTypes } from '@/components/business/AdTypePage';
import { BRAND } from '@/lib/brand';

/** «Купоны для гостей» — подробно для рекламодателя: как работает акция, погашение, защита, статистика, цена */

const LEAD = '/business?kind=coupon#zayavka';

const STEPS: { pose: KapiPose; who: string; title: string; text: string }[] = [
  {
    pose: 'office',
    who: 'Вы',
    title: 'Придумываете скидку',
    text: '«−15% на всё меню», «второй час проката в подарок». Задаёте правила: даты, дни и часы, сколько всего купонов и на какой срок. Мы всё настраиваем.',
  },
  {
    pose: 'search',
    who: 'Гость',
    title: 'Видит её рядом с жильём',
    text: 'Карточка «Скидки рядом» — на странице жилья в вашем городе и в поездке после подтверждения брони. Её видят люди, которые уже едут к вам.',
  },
  {
    pose: 'discount',
    who: 'Гость',
    title: 'Берёт купон',
    text: 'Одним нажатием. У каждого купона свой QR-код, привязанный к аккаунту гостя. Купон лежит в разделе «Мои купоны» и сгорает в срок.',
  },
  {
    pose: 'hooray',
    who: 'Официант',
    title: 'Гасит за 10 секунд',
    text: 'Наводит камеру своего телефона на QR, вводит ПИН заведения и нажимает «Погасить». Приложение и аккаунт не нужны.',
  },
];

const SAFE: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: 'Свой QR у каждого купона', text: 'Одна картинка на всех не сработает: каждый купон уникален и гасится только один раз.' },
  { icon: 'smartphone', title: 'Скриншот не пройдёт', text: 'На купоне идут часы с секундами и двигается Капи — официант сразу видит живой экран. Повторно — «Уже использован».' },
  { icon: 'users', title: 'ПИН знают только ваши', text: 'У каждой точки свой ПИН. Уволился сотрудник — меняем за минуту. После 5 неверных попыток — пауза 15 минут.' },
  { icon: 'calendar', title: 'Ваши правила', text: 'Только по будням, только днём, один купон на человека, не больше 300 на акцию — купон вне правил не погасится.' },
];

const FAQ: { q: string; a: string }[] = [
  { q: 'Официанту нужно ставить приложение?', a: 'Нет. Подойдёт обычная камера любого телефона: QR открывает страницу нашего сайта, там поле для ПИНа и кнопка «Погасить».' },
  { q: 'А если камера не читает QR?', a: 'Под QR есть короткий код вида UP-7K3F-92XQ. Его можно ввести вручную на странице погашения вместе с ПИНом.' },
  { q: 'Как узнать, что гость пришёл именно по рекламе?', a: 'Каждое погашение записывается: когда, какой купон и на какой точке. Вы видите, сколько людей увидели акцию, взяли купон и реально пришли.' },
  { q: 'У меня несколько точек', a: 'Заведём каждую отдельно со своим ПИНом. В отчёте будет видно, где гасили купоны.' },
  { q: 'Можно остановить акцию раньше?', a: 'Да, в любой момент — новые купоны перестанут выдаваться. Уже выданные можно погасить до конца их срока.' },
  { q: 'Что делать, если сотрудник уволился?', a: 'Напишите нам — сменим ПИН точки, старый сразу перестанет работать.' },
  { q: 'Что получает гость?', a: 'Вашу скидку и немного бонусных баллов Uplace за погашенный купон — чтобы ему хотелось пользоваться купонами снова.' },
  { q: 'Сколько стоит?', a: 'Фиксированная цена за акцию — без процентов с чека и без оплаты за каждого гостя. Цена зависит от срока и города, назовём её в ответ на заявку.' },
];

export default function CouponsForBusiness() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8 md:py-10">
      <Link href="/business" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <Icon name="back" size={16} /> Реклама на Uplace
      </Link>

      {/* Обложка: обещание + купон, как его видит гость */}
      <section className="mt-3 grid items-center gap-8 overflow-hidden rounded-card bg-[linear-gradient(135deg,#F4E6CC_0%,#F8EEDC_55%,#FCF6EA_100%)] dark:bg-[linear-gradient(135deg,#0A2F35_0%,#134850_55%,#1F6268_100%)] px-6 py-8 text-[#0A2F35] shadow-soft dark:text-[#fff] md:grid-cols-[1.15fr_1fr] md:px-12 md:py-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-coral-text dark:text-[rgb(255_255_255/0.8)]">Купоны для гостей</p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight md:text-[44px]">Приводите гостей, а не просто показы</h1>
          <p className="mt-3 max-w-xl text-base text-[#0A2F35]/80 dark:text-[rgb(255_255_255/0.9)] md:text-lg">
            Гость берёт купон со скидкой в Uplace, приходит к вам и показывает QR. Официант гасит его камерой телефона — и вы видите каждого, кто пришёл по рекламе.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={LEAD} className="btn-3d flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white hover:bg-coral-dark">
              Оставить заявку
            </Link>
            <a href="#kak" className="flex h-12 items-center rounded-btn bg-[#0A2F35]/[0.08] px-6 font-semibold text-[#0A2F35] transition hover:bg-[#0A2F35]/[0.14] dark:bg-[rgb(255_255_255/0.15)] dark:text-[#fff] dark:hover:bg-[rgb(255_255_255/0.25)]">
              Как это работает
            </a>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <CouponMock />
        </div>
      </section>

      {/* Четыре шага */}
      <section id="kak" className="mt-12 scroll-mt-24">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Как это работает</h2>
        <p className="mt-2 max-w-2xl text-muted">Четыре шага — от вашей идеи до гостя за столиком.</p>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative flex flex-col rounded-card bg-white p-5 shadow-soft">
              <span className="absolute left-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-coral font-bold text-white">{i + 1}</span>
              <div className="flex h-32 items-end justify-center">
                <Kapi pose={s.pose} height={118} />
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-teal-text">{s.who}</p>
              <p className="mt-1 font-display text-xl font-semibold leading-snug">{s.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Что видит официант */}
      <section className="mt-12 grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="font-display text-2xl font-bold md:text-3xl">Что видит официант</h2>
          <p className="mt-3 text-muted">
            Страница погашения открывается прямо из камеры. Скидка, условия и имя гостя — сверху, ниже поле для ПИНа. Ответ — крупно и однозначно, спорить не о чем.
          </p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {['Без приложения и без входа в аккаунт', 'Условия скидки перед глазами — «кроме алкоголя»', 'Время и точка каждого погашения записываются'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
                  <Icon name="check" size={14} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <RedeemDemo />
      </section>

      {/* Защита */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Защита от обмана</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {SAFE.map((s) => (
            <li key={s.title} className="flex gap-4 rounded-card bg-white p-5 shadow-soft">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
                <Icon name={s.icon} size={22} />
              </span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="mt-1 block text-sm text-muted">{s.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Результат и цена */}
      <section className="mt-12 grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="rounded-card bg-white p-6 shadow-soft">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">Видно, что реклама сработала</h2>
          </div>
          <p className="mt-2 text-sm text-muted">По каждой акции — путь от показа до гостя у вас в заведении. Цифры ниже — пример.</p>
          <Funnel />
        </div>
        <div className="flex flex-col rounded-card bg-sand-soft p-6">
          <h2 className="font-display text-2xl font-bold">Цена — за акцию</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Фиксированная сумма за весь срок акции. Без процентов с чека, без оплаты за каждого гостя и без скрытых платежей. Цена зависит от срока и города — назовём её в ответ на заявку.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {['Без предоплаты до запуска', 'Поможем придумать скидку и текст', 'Остановить акцию можно в любой момент'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Icon name="check" size={16} className="shrink-0 text-teal-text" />
                {t}
              </li>
            ))}
          </ul>
          <Link href={LEAD} className="btn-3d mt-auto flex h-12 items-center justify-center rounded-btn bg-coral font-semibold text-white hover:bg-coral-dark max-md:mt-5 md:mt-6">
            Узнать цену
          </Link>
        </div>
      </section>

      {/* Вопросы */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Частые вопросы</h2>
        <div className="mt-4 divide-y divide-line rounded-card bg-white shadow-soft">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <Icon name="down" size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Финал */}
      <section className="mt-12 flex flex-col items-center gap-5 rounded-card bg-teal-soft px-6 py-8 text-center md:flex-row md:px-10 md:text-left">
        <Kapi pose="deal" height={130} className="shrink-0" />
        <div className="flex-1">
          <p className="font-display text-2xl font-bold">Запустим вашу первую акцию?</p>
          <p className="mt-1 text-muted">Оставьте заявку — поможем со скидкой и запустим к сезону.</p>
        </div>
        <Link href={LEAD} className="btn-3d flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white hover:bg-coral-dark">
          Оставить заявку
        </Link>
      </section>

      <OtherTypes current="coupon" />
    </div>
  );
}

/** Купон, как его видит гость: QR, код, живая полоска */
function CouponMock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="stay-light w-[290px] rotate-[2deg] overflow-hidden rounded-[26px] bg-white text-[#0A2F35] shadow-[0_24px_48px_rgba(10,47,53,0.28)]" aria-label="Пример купона">
      <div className="px-5 pb-2 pt-4 text-center">
        <p className="text-xs font-semibold text-[#00796B]">Кафе «Бриз» · пример</p>
        <p className="font-display text-xl font-bold">−15% на всё меню</p>
      </div>
      <div className="flex justify-center pb-1">
        <div className="rounded-xl border border-[#E6DFD3] p-1.5">
          <QrCode value={`${BRAND.siteUrl}/business/coupons`} size={168} label="Пример QR-кода купона" />
        </div>
      </div>
      <p className="pb-3 text-center font-mono text-base font-bold tracking-[2px]">UP-7K3F-92XQ</p>
      <div className="coupon-live h-1.5" aria-hidden="true" />
      <div className="flex items-center gap-2.5 bg-[#E3F5F2] px-4 py-2">
        <span className="coupon-kapi shrink-0">
          <Kapi pose="happy" height={40} />
        </span>
        <span className="min-w-0 flex-1 text-xs font-semibold text-[#00796B]">Купон живой — не скриншот</span>
        <span className="font-mono text-base font-bold tabular-nums">{time}</span>
      </div>
    </div>
  );
}

type Demo = 'ok' | 'used' | 'expired';
const DEMO: Record<Demo, { tab: string; pose: KapiPose; tone: string; title: string; text: string }> = {
  ok: { tab: 'Купон действует', pose: 'hooray', tone: 'bg-teal-soft text-teal-text', title: 'Погашено', text: '−15% для гостя Айгуль К. Купон больше не действует.' },
  used: { tab: 'Уже гасили', pose: 'empty', tone: 'bg-coral-soft text-coral-text', title: 'Уже использован', text: 'Купон погашен вчера в 19:42. Скидку повторно не дают.' },
  expired: { tab: 'Срок вышел', pose: 'empty', tone: 'bg-coral-soft text-coral-text', title: 'Просрочен', text: 'Срок купона закончился. Скидку по нему не дают.' },
};

/** Мини-демо страницы погашения: переключатель ситуаций и ответ */
function RedeemDemo() {
  const [d, setD] = useState<Demo>('ok');
  const r = DEMO[d];
  return (
    <div className="rounded-card bg-white p-5 shadow-soft">
      <div role="tablist" aria-label="Ситуация" className="flex flex-wrap gap-2">
        {(Object.keys(DEMO) as Demo[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={d === k}
            onClick={() => setD(k)}
            className={`h-9 rounded-full border px-3.5 text-sm font-medium transition ${d === k ? 'border-teal bg-teal-soft text-teal-text' : 'border-line hover:border-muted'}`}
          >
            {DEMO[k].tab}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-btn border border-line p-3.5">
        <p className="text-xs font-semibold text-teal-text">Кафе «Бриз»</p>
        <p className="font-display text-lg font-bold">−15% на всё меню</p>
        <p className="text-xs text-muted">Гость: Айгуль К. · кроме алкоголя и табака</p>
        {d === 'ok' && (
          <div className="mt-3 flex gap-2">
            <span className="flex h-11 flex-1 items-center justify-center rounded-btn border border-line font-mono text-xl tracking-[8px] text-muted" aria-hidden="true">
              ••••••
            </span>
            <span className="flex h-11 items-center rounded-btn bg-teal px-4 text-sm font-bold text-white" aria-hidden="true">
              Погасить
            </span>
          </div>
        )}
      </div>
      <div role="status" className={`mt-3 flex items-center gap-4 rounded-btn p-4 ${r.tone}`}>
        <Kapi pose={r.pose} height={72} className="shrink-0" />
        <div>
          <p className="font-display text-2xl font-bold">{r.title}</p>
          <p className="mt-0.5 text-sm text-ink">{r.text}</p>
        </div>
      </div>
    </div>
  );
}

/** Воронка-пример: показы → нажатия → выдано → погашено */
function Funnel() {
  const rows = [
    { label: 'Увидели акцию', v: 4820, w: 100 },
    { label: 'Открыли подробности', v: 610, w: 12.7 },
    { label: 'Взяли купон', v: 188, w: 3.9 },
    { label: 'Пришли к вам', v: 74, w: 1.5 },
  ];
  return (
    <div className="mt-5 space-y-3.5">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="flex justify-between text-sm">
            <span className={i === 3 ? 'font-semibold' : ''}>{r.label}</span>
            <span className="font-bold">{r.v.toLocaleString('ru-RU')}</span>
          </div>
          <div className="mt-1 h-2.5 rounded bg-teal-soft">
            <div className={`h-full rounded ${i === 3 ? 'bg-coral' : 'bg-teal'}`} style={{ width: `${Math.max(2, r.w)}%` }} />
          </div>
        </div>
      ))}
      <p className="pt-1 text-sm">
        <b>74 гостя</b> реально пришли — это 39% тех, кто взял купон.
      </p>
    </div>
  );
}
