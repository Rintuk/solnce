'use client';

import { AdTypePage } from '@/components/business/AdTypePage';

/** «Пансионатам и отелям» — подключение как бизнес: кабинет, категории номеров, шахматка */
export default function ResortsForBusiness() {
  return (
    <AdTypePage
      kind="resort"
      eyebrow="Пансионатам и отелям"
      title="Все номера — в одном кабинете"
      lead="Подключите пансионат, базу отдыха или отель как бизнес: категории номеров, общий календарь занятости и брони напрямую от гостей — без комиссии с каждой брони."
      hero={<ChessMock />}
      stepsTitle="Как подключиться"
      stepsLead="От заявки до первых броней — четыре шага."
      steps={[
        { pose: 'office', who: 'Вы', title: 'Оставляете заявку', text: 'Название, посёлок, сколько номеров и корпусов, контакты. Подойдёт и мини-пансионат на 5 номеров, и большая база отдыха.' },
        { pose: 'verify', who: 'Мы', title: 'Проверяем объект', text: 'Документы и звонок, при желании — выезд. Проверенный объект получает значок «Проверено» — гостям спокойнее.' },
        { pose: 'host', who: 'Вы', title: 'Заводите номера', text: 'Одна карточка пансионата и внутри — категории: «Стандарт 2-местный», «Люкс», «Коттедж на 6». У каждой — фото, удобства, цены по сезонам и сколько таких номеров.' },
        { pose: 'success', who: 'Гость', title: 'Бронирует напрямую', text: 'Гость выбирает категорию и даты, вы подтверждаете. Оплата — вам напрямую, как привыкли. Наша комиссия — ноль.' },
      ]}
      extra={
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold md:text-3xl">Два тарифа — по размеру</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {[
              {
                name: 'Мини',
                who: 'До 10 номеров',
                items: ['Кабинет пансионата', 'Категории номеров и шахматка', 'Один администратор', 'Значок «Проверенный объект»'],
              },
              {
                name: 'Бизнес',
                who: 'Больше 10 номеров',
                items: ['Всё из «Мини»', 'Несколько администраторов с правами', 'Синхронизация с Booking.com и Airbnb (iCal)', 'Отчёты и приоритет в поиске по посёлку', 'Договор и счёт для юрлиц'],
              },
            ].map((t, i) => (
              <div key={t.name} className={`rounded-card p-6 shadow-soft ${i === 1 ? 'bg-ink text-white dark:bg-teal-soft dark:text-ink' : 'bg-white'}`}>
                <p className={`text-xs font-semibold uppercase tracking-[0.12em] ${i === 1 ? 'text-[#7FD8C9] dark:text-teal-text' : 'text-teal-text'}`}>{t.who}</p>
                <p className="mt-1 font-display text-3xl font-bold">«{t.name}»</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {t.items.map((x) => (
                    <li key={x} className="flex items-start gap-2">
                      <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${i === 1 ? 'bg-[#7FD8C9] dark:bg-teal' : 'bg-teal'}`} />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">Номеров стало больше — переход из «Мини» в «Бизнес» прямо в кабинете, без новой регистрации.</p>
        </section>
      }
      benefitsTitle="Что вы получаете"
      benefits={[
        { icon: 'calendar', title: 'Шахматка без двойных броней', text: 'Общий календарь по всем номерам. Гость бронирует категорию, а конкретный номер назначаете вы.' },
        { icon: 'card', title: 'Без комиссии с броней', text: 'Платите только за тариф. Гость платит вам напрямую — никаких процентов с каждого заезда.' },
        { icon: 'users', title: 'Гости, которые ищут сервис', text: 'В поиске — фильтр «Пансионат / отель» и значок на карточке. Вас находят те, кто хочет сервис и территорию.' },
        { icon: 'chart', title: 'Видно, что работает', text: 'Просмотры, запросы и загрузка по дням — понятно, какие номера и даты продаются лучше.' },
      ]}
      priceTitle="Цена — подписка по тарифу"
      priceText="Помесячно, на сезон или на год — на сезон и год выгоднее. Цена «Бизнеса» зависит от числа номеров. Точную сумму назовём в ответ на заявку; для первых пансионатов — пробный период бесплатно."
      priceList={['Без комиссии с броней', 'Пробный период первым пансионатам', 'Поможем завести номера и фото', 'Договор и счёт для юрлиц']}
      faq={[
        { q: 'Чем это отличается от частного жилья?', a: 'Частный хозяин сдаёт 1–2 объекта бесплатно. Пансионату нужны категории номеров, общий календарь и несколько администраторов — это и есть кабинет «Мини» или «Бизнес».' },
        { q: 'У нас уже есть Booking.com', a: 'В тарифе «Бизнес» календарь синхронизируется через iCal: бронь на Booking.com закроет даты у нас, и наоборот.' },
        { q: 'Можно продавать номер с питанием?', a: 'Да: «с завтраком», «полный пансион», трансфер, детские цены — указываются в категории номера.' },
        { q: 'Какие документы нужны?', a: 'Данные юрлица или ИП и подтверждение, что объект ваш или вы им управляете. Подскажем по ходу проверки.' },
        { q: 'Когда можно подключиться?', a: 'Подключение пансионатов открываем к сезону. Оставьте заявку — первые пансионаты подключим с пробным периодом.' },
      ]}
      finalTitle="Подключим ваш пансионат?"
      finalText="Оставьте заявку — поможем завести номера к сезону."
    />
  );
}

/** Шахматка: категории × дни, занятые клетки */
function ChessMock() {
  const days = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const rows: [string, number[]][] = [
    ['Стандарт · 101', [1, 1, 0, 0, 2, 2, 2]],
    ['Стандарт · 102', [0, 0, 0, 1, 1, 1, 0]],
    ['Люкс · 201', [2, 2, 2, 0, 0, 1, 1]],
    ['Коттедж № 3', [0, 1, 1, 1, 1, 0, 0]],
  ];
  const cell = ['bg-[#F1EEE7]', 'bg-[#00A896]', 'bg-[#FF6B4A]'];
  return (
    <div className="w-[284px] rotate-[2deg] sm:w-[320px] rounded-[26px] bg-white p-4 text-[#0A2F35] shadow-[0_24px_48px_rgba(10,47,53,0.28)]" aria-label="Пример шахматки пансионата">
      <p className="font-display text-lg font-bold">Пансионат «Жемчужина»</p>
      <p className="text-xs text-[#5C7276]">Шахматка · июль</p>
      <div className="mt-3 grid grid-cols-[84px_repeat(7,1fr)] sm:grid-cols-[96px_repeat(7,1fr)] gap-1 text-[10px]">
        <span />
        {days.map((d) => (
          <span key={d} className="text-center font-semibold text-[#5C7276]">
            {d}
          </span>
        ))}
        {rows.map(([name, r]) => (
          <div key={name} className="contents">
            <span className="truncate py-1 font-semibold">{name}</span>
            {r.map((v, i) => (
              <span key={i} className={`h-6 rounded-md ${cell[v]}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-3 text-[11px] text-[#5C7276]">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#00A896]" /> бронь с Uplace
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FF6B4A]" /> из Booking.com
        </span>
      </div>
    </div>
  );
}
