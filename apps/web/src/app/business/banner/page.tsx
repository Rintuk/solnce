'use client';

import { AdTypePage } from '@/components/business/AdTypePage';
import { Icon } from '@/components/Icon';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { asset } from '@/lib/routes';

/** «Баннер на главной» — подробно для рекламодателя */
export default function BannerForBusiness() {
  return (
    <AdTypePage
      kind="banner"
      eyebrow="Баннер на главной"
      title="Первое, что видят, когда ищут отдых"
      lead="Большая карточка с фото прямо под поиском жилья. Её видит каждый, кто ищет жильё, — ещё до того, как выбрал, где жить."
      hero={<BannerMock />}
      stepsLead="От фото до первых гостей — четыре шага."
      steps={[
        { pose: 'office', who: 'Вы', title: 'Присылаете фото и текст', text: 'Яркое фото, заголовок до 40 знаков и подпись до 70: «Ужин с видом на озеро — 5 минут от пляжа». Плюс ссылка: сайт, Instagram или WhatsApp.' },
        { pose: 'verify', who: 'Мы', title: 'Проверяем и ставим', text: 'Смотрим, чтобы фото читалось и на телефоне, при необходимости подскажем текст. Показываем, как баннер будет выглядеть, — и запускаем.' },
        { pose: 'search', who: 'Гость', title: 'Видит баннер под поиском', text: 'На компьютере — в ряду под строкой поиска, на телефоне — в ленте карточек. Баннер помечен «Реклама», как требует закон.' },
        { pose: 'phone', who: 'Гость', title: 'Нажимает — и попадает к вам', text: 'Ссылка открывается в новой вкладке: ваш сайт, страница в Instagram или сразу чат в WhatsApp.' },
      ]}
      extra={
        <section className="mt-12 grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="font-display text-2xl font-bold md:text-3xl">Кому подходит</h2>
            <p className="mt-3 text-muted">Всем, кто ждёт гостей рядом с жильём на Uplace и хочет, чтобы о нём узнали ещё на этапе планирования поездки.</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['cafe', 'Кафе и рестораны'],
              ['boat', 'Прогулки на катере'],
              ['excursion', 'Экскурсии и туры'],
              ['spa', 'Спа и бани'],
              ['jetski', 'Прокат и развлечения'],
              ['party', 'Праздники и события'],
            ].map(([k, t]) => (
              <li key={k} className="flex items-center gap-3 rounded-card bg-white p-3 shadow-soft">
                <Kapi pose={k as KapiPose} height={44} className="shrink-0" />
                <span className="font-semibold">{t}</span>
              </li>
            ))}
          </ul>
        </section>
      }
      benefitsTitle="Почему это работает"
      benefits={[
        { icon: 'search', title: 'Самое видное место', text: 'Главная — страница, с которой начинается каждый поиск. Баннер стоит до списка жилья, его не пролистать.' },
        { icon: 'users', title: 'Люди уже собираются в путь', text: 'Это не случайная аудитория соцсетей: на Uplace заходят те, кто прямо сейчас выбирает, где жить — в отпуске, в командировке или после переезда.' },
        { icon: 'calendar', title: 'Срок, который нужен вам', text: 'Неделя, месяц или весь сезон. Картинку и текст можно сменить во время размещения — например, под новое меню.' },
        { icon: 'sparkle', title: 'Мало мест — нет толкучки', text: 'Всего несколько баннеров на главной, первый — крупный. Ваша реклама не теряется среди десятков других.' },
      ]}
      priceTitle="Цена — за срок размещения"
      priceText="Фиксированная сумма за неделю, месяц или сезон. Первое, крупное место стоит дороже остальных. Без оплаты за клики и без скрытых платежей — точную цену назовём в ответ на заявку."
      priceList={['Без предоплаты до запуска', 'Поможем с фото и текстом', 'Смена картинки — бесплатно']}
      faq={[
        { q: 'Какое нужно фото?', a: 'Горизонтальное, яркое, без мелкого текста на картинке — его не прочитать на телефоне. Если фото нет, подскажем, что снять.' },
        { q: 'Куда может вести ссылка?', a: 'На ваш сайт, страницу в Instagram, 2ГИС или сразу в чат WhatsApp — куда вам удобнее принимать гостей.' },
        { q: 'Можно поменять баннер во время размещения?', a: 'Да. Пришлите новое фото или текст — заменим. Удобно под сезонное меню или акцию выходного дня.' },
        { q: 'Что нельзя рекламировать?', a: 'Запрещённые законом товары и услуги, обман и сомнительные «заработки». Каждый баннер проверяем перед показом.' },
        { q: 'Когда начнутся показы?', a: 'Баннеры включим к запуску сезона. Оставьте заявку сейчас — мы свяжемся первыми и забронируем место.' },
        { q: 'Сколько стоит?', a: 'Зависит от места (крупное первое или обычное) и срока. Назовём цену в ответ на заявку.' },
      ]}
      finalTitle="Забронируем место на главной?"
      finalText="Оставьте заявку — поможем с баннером и поставим к сезону."
    />
  );
}

/** Как выглядит главная с баннером */
function BannerMock() {
  return (
    <div className="w-[300px] rotate-[2deg] rounded-[26px] bg-[#FAF7F2] p-3 text-[#0A2F35] shadow-[0_24px_48px_rgba(10,47,53,0.28)]" aria-label="Пример баннера на главной">
      <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 shadow-sm">
        <Icon name="search" size={16} className="text-[#00796B]" />
        <span className="text-xs font-semibold">Поиск места</span>
      </div>
      <div className="mt-2.5 flex justify-between px-1">
        {['icon_hot', 'icon_beachfront', 'icon_villa', 'icon_hotel'].map((i) => (
          <span key={i} className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element -- в макете всегда светлая иконка */}
            <img src={asset(`/icons/${i}.svg`)} width={22} height={22} alt="" />
          </span>
        ))}
      </div>
      <div className="relative mt-3 h-40 overflow-hidden rounded-2xl bg-[linear-gradient(160deg,#F7C59F_0%,#F49D7A_35%,#2EC4B6_70%,#0B6E68_100%)]">
        <span className="absolute inset-x-0 bottom-[38%] h-10 bg-[linear-gradient(180deg,transparent,#0B6E6855)]" aria-hidden="true" />
        <span className="absolute right-2.5 top-2.5 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#5C7276]">Реклама</span>
        <span className="absolute inset-0 bg-gradient-to-t from-[#0A2F35]/70 via-transparent to-transparent" />
        <span className="absolute bottom-0 left-0 p-3 text-white">
          <span className="block font-display text-lg font-bold leading-tight">Ужин с видом на озеро</span>
          <span className="block text-xs text-white/90">Кафе «Бриз» · 5 минут от пляжа</span>
        </span>
      </div>
      <div className="mt-2.5 h-14 rounded-2xl bg-white" aria-hidden="true" />
    </div>
  );
}
