'use client';

import { AdTypePage } from '@/components/business/AdTypePage';
import { asset } from '@/lib/routes';

/** «Спонсор подборки» — подробно для рекламодателя */
export default function SponsorForBusiness() {
  return (
    <AdTypePage
      kind="hot"
      eyebrow="Спонсор подборки"
      title="Ваш логотип там, куда нажимают каждый день"
      lead="Кружки подборок на главной — «Горящие», «Первая линия», «Коттеджи» — первое, что трогают гости. Станьте единственным спонсором одной из них на месяц сезона."
      hero={<SponsorMock />}
      stepsLead="Один спонсор на одну подборку — никакой толкучки."
      steps={[
        { pose: 'pointing', who: 'Вы', title: 'Выбираете подборку', text: '«Горящие» — для тех, кто едет завтра, «Первая линия» — для любителей пляжа, «Отели», «Коттеджи», «Квартиры». Берите ту, что ближе вашим гостям.' },
        { pose: 'office', who: 'Мы', title: 'Ставим ваш логотип', text: 'Маленький значок с вашим логотипом появляется на кружке подборки — на телефоне и на компьютере, на весь оплаченный месяц.' },
        { pose: 'search', who: 'Гость', title: 'Открывает подборку', text: 'Над списком жилья — строка «При поддержке …» с вашим названием и коротким предложением. Помечено как реклама.' },
        { pose: 'phone', who: 'Гость', title: 'Переходит к вам', text: 'Нажатие на строку ведёт на ваш сайт, Instagram или в WhatsApp. Гость узнаёт о вас в тот момент, когда выбирает отдых.' },
      ]}
      extra={
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold md:text-3xl">Какую подборку выбрать</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['icon_hot', 'Горящие', 'Гости, которые едут в ближайшие дни. Хорошо для кафе, прокатов, такси и трансферов.'],
              ['icon_beachfront', 'Первая линия', 'Любители пляжа. Для водных развлечений, прогулок на катере, пляжных кафе.'],
              ['icon_villa', 'Коттеджи', 'Семьи и компании. Для доставки еды, шашлыка, бани, аренды мангалов.'],
              ['icon_apartment', 'Квартиры', 'Отдыхающие в городе. Для кафе, магазинов, экскурсий по округе.'],
              ['icon_hotel', 'Отели', 'Те, кто ценит сервис. Для спа, ресторанов, трансферов, туров.'],
            ].map(([icon, t, d]) => (
              <li key={t} className="flex gap-4 rounded-card bg-white p-5 shadow-soft">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_6px_18px_rgba(10,47,53,0.10)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={asset(`/icons/${icon}.svg`)} width={30} height={30} alt="" className="dark:hidden" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={asset(`/icons/${icon}.dark.svg`)} width={30} height={30} alt="" className="hidden dark:inline" />
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="mt-1 block text-sm text-muted">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      }
      benefitsTitle="Почему это работает"
      benefits={[
        { icon: 'sparkle', title: 'Только вы', text: 'У подборки один спонсор на месяц. Конкурент на этом месте не появится, пока длится ваше размещение.' },
        { icon: 'users', title: 'Точная аудитория', text: 'Каждая подборка — свой тип отдыхающих. Вы выбираете тех, кому ваше предложение нужнее всего.' },
        { icon: 'heart', title: 'Мягкая реклама', text: 'Не мешает, а сопровождает выбор жилья: маленький логотип и одна строка — без всплывающих окон.' },
        { icon: 'calendar', title: 'Месяц сезона', text: 'Размещение на месяц: июнь, июль, август — или любой другой. Можно продлить на следующий.' },
      ]}
      priceTitle="Цена — за месяц"
      priceText="Фиксированная сумма за месяц спонсорства одной подборки. Июль и август дороже, межсезонье — дешевле. Без оплаты за клики — точную цену назовём в ответ на заявку."
      priceList={['Без предоплаты до запуска', 'Поможем с логотипом и текстом', 'Право продлить раньше других']}
      faq={[
        { q: 'Что нужно от меня?', a: 'Логотип (лучше квадратный, на прозрачном фоне), название и одна строка о предложении — до 70 знаков. И ссылка: сайт, Instagram или WhatsApp.' },
        { q: 'Можно взять несколько подборок?', a: 'Да, если они свободны. Например, «Горящие» и «Первая линия» в одном месяце.' },
        { q: 'Если подборка уже занята?', a: 'Предложим другую или запишем вас первым на следующий месяц.' },
        { q: 'Логотип не потеряется на телефоне?', a: 'Значок небольшой, но заметный. А строка «При поддержке …» над списком жилья — крупная и с вашим названием.' },
        { q: 'Когда начнётся?', a: 'Спонсорство подборок включим к сезону. Оставьте заявку сейчас — свободные месяцы распределяем по очереди.' },
      ]}
      finalTitle="Забронируем подборку на сезон?"
      finalText="Лучшие месяцы — июль и август — разбирают первыми."
    />
  );
}

/** Кружки подборок, у одного — логотип спонсора */
function SponsorMock() {
  const items = [
    ['icon_hot', 'Горящие'],
    ['icon_beachfront', 'Первая линия'],
    ['icon_villa', 'Коттеджи'],
    ['icon_hotel', 'Отели'],
  ];
  return (
    <div className="w-[290px] rotate-[2deg] sm:w-[310px] rounded-[26px] bg-[#FAF7F2] p-4 text-[#0A2F35] shadow-[0_24px_48px_rgba(10,47,53,0.28)]" aria-label="Пример спонсорства подборки">
      <div className="flex justify-between">
        {items.map(([i, t], n) => (
          <span key={i} className="flex w-[66px] flex-col items-center gap-1.5">
            <span
              className={`relative flex h-14 w-14 items-center justify-center rounded-full bg-white ${n === 0 ? 'shadow-[0_0_0_3px_rgba(0,168,150,0.25),0_8px_20px_rgba(0,168,150,0.35)]' : 'shadow-[0_6px_18px_rgba(10,47,53,0.10)]'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset(`/icons/${i}.svg`)} width={30} height={30} alt="" />
              {n === 0 && (
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#FF6B4A] font-display text-[11px] font-bold text-white">
                  Б
                </span>
              )}
            </span>
            <span className={`whitespace-nowrap text-[11px] ${n === 0 ? 'font-semibold' : 'font-medium text-[#0A2F35]/80'}`}>{t}</span>
          </span>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF6B4A] font-display font-bold text-white">Б</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] text-[#5C7276]">При поддержке · реклама</span>
          <span className="block text-sm font-semibold leading-tight">Кафе «Бриз» — завтраки у воды</span>
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2" aria-hidden="true">
        <span className="h-20 rounded-xl bg-[linear-gradient(160deg,#BFE7E1,#7FD8C9)]" />
        <span className="h-20 rounded-xl bg-[linear-gradient(160deg,#F6EFD9,#E9D8A6)]" />
      </div>
    </div>
  );
}
