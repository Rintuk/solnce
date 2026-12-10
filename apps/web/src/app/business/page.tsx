'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { AD_LEAD_KINDS, sendAdLead, type AdLeadKind } from '@/lib/adLeads';
import { useAuth } from '@/lib/auth';

/** Места для рекламы — что увидит рекламодатель (цены и запуск — после оформления ИП) */
const PLACES: { kind: AdLeadKind; icon: IconName; title: string; text: string; more?: string }[] = [
  { kind: 'banner', icon: 'megaphone', title: 'Баннер на главной', text: 'Большая карточка под поиском — её видит каждый, кто ищет жильё.', more: '/business/banner' },
  { kind: 'hot', icon: 'sparkle', title: 'Спонсор подборки', text: 'Ваш логотип в кружке подборки на главной: «Горящие», «Первая линия» и другие — на месяц сезона.', more: '/business/sponsor' },
  { kind: 'coupon', icon: 'gift', title: 'Купоны для гостей', text: 'Скидка в кафе, прокате или на экскурсии. Гость показывает QR-код — вы видите, что реклама сработала.', more: '/business/coupons' },
  { kind: 'resort', icon: 'home', title: 'Пансионатам и отелям', text: 'Кабинет для многих номеров и коттеджей, единый календарь и продвижение в поиске.', more: '/business/resorts' },
];

const inp = 'h-12 w-full rounded-btn border border-line bg-white px-4 text-[15px] outline-none transition focus:border-teal';

export default function BusinessPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8 md:py-10">
      <section className="flex flex-col items-center gap-6 rounded-card bg-[linear-gradient(135deg,#F4E6CC_0%,#F8EEDC_55%,#FCF6EA_100%)] dark:bg-[linear-gradient(135deg,#0A2F35_0%,#134850_55%,#1F6268_100%)] px-6 py-8 text-[#0A2F35] shadow-soft dark:text-[#fff] md:flex-row md:px-12 md:py-12">
        <div className="flex-1">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-coral-text dark:text-[rgb(255_255_255/0.8)]">Рекламодателям</p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight md:text-[44px]">Реклама на Uplace</h1>
          <p className="mt-3 max-w-xl text-base text-[#0A2F35]/80 dark:text-[rgb(255_255_255/0.9)] md:text-lg">
            Расскажите о своём кафе, прокате, экскурсиях или пансионате тем, кто прямо сейчас ищет жильё рядом с вами.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0A2F35]/[0.07] px-4 dark:bg-[rgb(255_255_255/0.15)] py-1.5 text-sm font-semibold">
            <Icon name="calendar" size={16} /> Запуск скоро — оставьте заявку, и мы свяжемся первыми
          </p>
        </div>
        <Kapi pose="deal" height={180} className="shrink-0" />
      </section>

      <h2 className="mt-10 font-display text-2xl font-bold md:text-3xl">Где можно разместиться</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {PLACES.map((p) => {
          const body = (
            <>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
                <Icon name={p.icon} size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{p.title}</span>
                <span className="mt-1 block text-sm text-muted">{p.text}</span>
                {p.more && (
                  <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-teal-text">
                    Как это работает <Icon name="chevron" size={16} />
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={p.kind} id={p.kind === 'resort' ? 'pansionaty' : undefined}>
              {p.more ? (
                <Link href={p.more} className="flex h-full gap-4 rounded-card bg-white p-5 shadow-soft ring-teal transition hover:-translate-y-0.5 hover:ring-2">
                  {body}
                </Link>
              ) : (
                <div className="flex h-full gap-4 rounded-card bg-white p-5 shadow-soft">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <section id="zayavka" className="mt-10 grid scroll-mt-24 gap-6 md:grid-cols-[1fr_1.2fr] md:gap-10">
        <div>
          <h2 className="font-display text-2xl font-bold md:text-3xl">Оставить заявку</h2>
          <p className="mt-3 text-muted">Напишите, что хотите рассказать гостям. Мы ответим, предложим место и цену до начала сезона.</p>
          <ul className="mt-5 space-y-3 text-sm">
            {['Без предоплаты до запуска', 'Покажем, сколько людей увидели рекламу', 'Поможем с текстом и фото'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-soft text-teal-text">
                  <Icon name="check" size={14} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <LeadForm />
      </section>
    </div>
  );
}

function LeadForm() {
  const { profile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [business, setBusiness] = useState('');
  const [contact, setContact] = useState(profile?.phone ?? '');
  const [kind, setKind] = useState<AdLeadKind>('banner');
  // со страницы «Купоны для гостей» приходят с ?kind=coupon — сразу выбираем этот вид
  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get('kind');
    if (k && AD_LEAD_KINDS.some((x) => x.id === k)) setKind(k as AdLeadKind);
  }, []);
  const [message, setMessage] = useState('');
  // ловушка для ботов: людям поле не видно
  const [trap, setTrap] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const ok = name.trim().length >= 2 && business.trim().length >= 2 && contact.trim().length >= 5;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || state === 'sending') return;
    if (trap) return setState('sent');
    setState('sending');
    setError('');
    const r = await sendAdLead({ name, business, contact, kind, message });
    if (r.error) {
      setError(r.error);
      setState('idle');
    } else setState('sent');
  };

  if (state === 'sent')
    return (
      <div className="flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
        <Kapi pose="success" height={140} />
        <p className="mt-4 font-display text-2xl font-bold">Заявка отправлена!</p>
        <p className="mt-2 max-w-sm text-muted">Спасибо! Мы свяжемся с вами по указанному контакту.</p>
        <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          На главную
        </Link>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4 rounded-card bg-white p-5 shadow-soft md:p-6">
      <label className="block text-sm font-semibold">
        Как к вам обращаться
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className={`${inp} mt-1.5`} placeholder="Имя" />
      </label>
      <label className="block text-sm font-semibold">
        Название бизнеса
        <input value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={120} className={`${inp} mt-1.5`} placeholder="Кафе «Бриз», Чолпон-Ата" />
      </label>
      <label className="block text-sm font-semibold">
        Телефон, WhatsApp или Telegram
        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} autoComplete="tel" className={`${inp} mt-1.5`} placeholder="+996 … или @username" />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold">Что интересно</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {AD_LEAD_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              className={`h-10 rounded-full border px-4 text-sm font-medium transition ${kind === k.id ? 'border-teal bg-teal-soft text-teal-text' : 'border-line hover:border-muted'}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        Пара слов о себе <span className="font-normal text-muted">— необязательно</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600} rows={3} className="mt-1.5 w-full rounded-btn border border-line bg-white px-4 py-3 text-[15px] outline-none transition focus:border-teal" placeholder="Что предлагаете гостям, где находитесь" />
      </label>
      <input value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="website" />
      {error && <p className="rounded-btn bg-coral-soft px-4 py-3 text-sm font-semibold text-coral-text">{error}</p>}
      <button type="submit" disabled={!ok || state === 'sending'} className="btn-3d h-13 w-full rounded-btn bg-coral py-3.5 text-base font-semibold text-white hover:bg-coral-dark disabled:opacity-50">
        {state === 'sending' ? 'Отправляем…' : 'Отправить заявку'}
      </button>
      <p className="text-center text-xs text-muted">
        Отправляя заявку, вы соглашаетесь на{' '}
        <Link href="/privacy" className="underline underline-offset-2">
          обработку данных
        </Link>
        .
      </p>
    </form>
  );
}
