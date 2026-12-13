'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Bars, Card, Columns, Donut, Funnel, IcoTile, Kpi, LineChart, Seg, fmt, pct } from '@/components/admin/Dash';
import { Icon } from '@/components/Icon';
import { allListings } from '@/lib/admin';
import { adIsLive, useAds } from '@/lib/ads';
import { useAdminAnalytics, type Analytics } from '@/lib/analytics';
import { useUsers } from '@/lib/useUsers';
import { useApp } from '@/lib/store';
import { useReports } from '@/lib/reports';

type Metric = 'visitors' | 'searches' | 'views' | 'requests';
const METRICS: { id: Metric; label: string }[] = [
  { id: 'visitors', label: 'Посетители' },
  { id: 'searches', label: 'Поиски' },
  { id: 'views', label: 'Просмотры' },
  { id: 'requests', label: 'Запросы' },
];
const PAGE_NAMES: Record<string, string> = {
  '/': 'Главная и поиск',
  '/property': 'Объявление',
  '/booking': 'Бронирование',
  '/favorites': 'Избранное',
  '/trips': 'Мои поездки',
  '/messages': 'Сообщения',
  '/radar': 'Радар',
  '/profile': 'Профиль',
  '/login': 'Вход',
  '/welcome': 'Знакомство',
  '/host': 'Панель хозяина',
  '/coupons': 'Купоны',
  '/promo': 'Промо-страница',
};
const ROLE: Record<string, { text: string; cls: string }> = {
  guest: { text: 'Гость', cls: 'bg-[rgba(14,165,233,0.14)] text-[var(--adm-blue)]' },
  host: { text: 'Хозяин', cls: 'bg-[rgba(124,58,237,0.14)] text-[var(--adm-violet)]' },
  admin: { text: 'Админ', cls: 'bg-[rgba(219,39,119,0.14)] text-[var(--adm-pink)]' },
};
const HOURS = Array.from({ length: 24 }, (_, h) => String(h));
const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const ago = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 2) return 'сейчас';
  if (m < 60) return `${m} мин назад`;
  if (m < 60 * 24) return `${Math.round(m / 60)} ч назад`;
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};

/** Панель администратора: что требует внимания, аудитория, поиск, путь до брони, объявления, люди */
export default function AdminHome() {
  const { listings } = useApp();
  const { ads } = useAds();
  const { reports } = useReports();
  const { users } = useUsers();
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<Metric>('visitors');

  const rows = useMemo(() => allListings(listings), [listings]);
  const titles = useMemo(() => Object.fromEntries(rows.map((r) => [r.id, { title: r.property.title, place: r.settlement }])), [rows]);
  const { data, error, loading, demo } = useAdminAnalytics(days, titles);

  const complaints = reports.filter((r) => r.status === 'open');
  const complained = new Set(complaints.map((r) => r.propertyId)).size;
  const recheck = rows.filter((r) => r.status === 'blocked' && r.listing?.moderation?.recheckRequested);
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const people = Object.values(users);

  return (
    <AdminShell title="Обзор" subtitle="Панель администратора">
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--adm-muted)]">Аудитория, поиск и брони{demo ? ' · демо-данные' : ''}</p>
        <Seg
          label="Период"
          value={days}
          onChange={setDays}
          options={[
            { id: 7, label: '7 дней' },
            { id: 30, label: '30 дней' },
            { id: 90, label: '90 дней' },
          ]}
        />
      </div>

      {(complaints.length > 0 || recheck.length > 0) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {complaints.length > 0 && (
            <Link href="/admin/listings?f=reports" className="flex items-center gap-3 rounded-[20px] border border-[rgba(225,29,72,0.25)] bg-[rgba(225,29,72,0.08)] p-4 font-semibold text-[var(--adm-bad)]">
              <Icon name="shield" />
              <span className="flex-1">
                Новые жалобы: {complaints.length} на {complained} {complained === 1 ? 'объявление' : complained < 5 ? 'объявления' : 'объявлений'}
              </span>
              <Icon name="chevron" size={18} />
            </Link>
          )}
          {recheck.length > 0 && (
            <Link href="/admin/listings?f=recheck" className="flex items-center gap-3 rounded-[20px] border border-[rgba(124,58,237,0.25)] bg-[var(--adm-soft)] p-4 font-semibold">
              <Icon name="shield" />
              <span className="flex-1">Хозяева исправили и просят проверить: {recheck.length}</span>
              <Icon name="chevron" size={18} />
            </Link>
          )}
        </div>
      )}

      {error && <p className="adm-card mt-4 p-4 text-sm font-medium text-[var(--adm-bad)]">{error}</p>}
      {loading && !data && <div className="adm-card mt-4 h-40 animate-pulse" aria-label="Загружаем статистику" />}
      {data && <Dashboard a={data} days={days} metric={metric} setMetric={setMetric} />}

      {/* каталог и люди — живые цифры из базы */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Объявления" icon="listing" action={<MoreLink href="/admin/listings" />}>
          <MiniStats
            items={[
              { v: count('published'), l: 'в поиске', href: '/admin/listings?f=published' },
              { v: count('hidden'), l: 'скрыты', href: '/admin/listings?f=hidden' },
              { v: count('draft'), l: 'черновики', href: '/admin/listings?f=draft' },
              { v: count('blocked'), l: 'сняты', href: '/admin/listings?f=blocked', bad: count('blocked') > 0 },
            ]}
          />
        </Card>
        <Card title="Люди" icon="user" action={<MoreLink href="/admin/users" />}>
          <MiniStats
            items={[
              { v: people.filter((u) => u.role === 'guest').length, l: 'гостей', href: '/admin/users?f=guest' },
              { v: people.filter((u) => u.role === 'host').length, l: 'хозяев', href: '/admin/users?f=host' },
              { v: people.filter((u) => u.blocked).length, l: 'заблокировано', href: '/admin/users?f=blocked' },
              { v: people.filter((u) => u.age_range || u.gender).length, l: 'указали возраст', href: '/admin/ads' },
            ]}
          />
        </Card>
        <Card title="Реклама и купоны" icon="ads" action={<MoreLink href="/admin/ads" />}>
          <MiniStats
            items={[
              { v: ads.filter((a) => adIsLive(a)).length, l: 'показывается', href: '/admin/ads' },
              { v: ads.filter((a) => !adIsLive(a)).length, l: 'свободных мест', href: '/admin/ads' },
              { v: data?.actions.ad_click ?? 0, l: 'нажатий на рекламу' },
              { v: data?.actions.coupon_open ?? 0, l: 'купонов открыли', href: '/admin/coupons' },
            ]}
          />
        </Card>
      </div>

      <RecentUsers a={data} demoUsers={demo ? people : null} />

      {demo && <p className="mt-6 text-xs text-[var(--adm-muted)]">Демо-режим: показаны примеры, чтобы было видно, как выглядит панель. С базой здесь будут настоящие цифры.</p>}
    </AdminShell>
  );
}

/** Пустые поиски по месту: сумма и самые частые условия */
function zeroByPlace(list: Analytics['zero']) {
  const m = new Map<string, { n: number; f: Map<string, number> }>();
  for (const z of list) {
    const r = m.get(z.text) ?? { n: 0, f: new Map() };
    r.n += z.n;
    for (const f of z.filters.split(', ').filter(Boolean)) r.f.set(f, (r.f.get(f) ?? 0) + z.n);
    m.set(z.text, r);
  }
  return [...m.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .map(([label, r]) => ({ label, value: r.n, note: [...r.f.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f]) => f).join(', ') || undefined }));
}

function MoreLink({ href }: { href: string }) {
  return (
    <Link href={href} className="text-xs font-semibold text-[var(--adm-violet)] hover:underline">
      Все →
    </Link>
  );
}

function MiniStats({ items }: { items: { v: number; l: string; href?: string; bad?: boolean }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map((i) => {
        const body = (
          <>
            <span className={`block text-xl font-bold tabular-nums ${i.bad ? 'text-[var(--adm-bad)]' : ''}`}>{fmt(i.v)}</span>
            <span className="block truncate text-xs text-[var(--adm-muted)]">{i.l}</span>
          </>
        );
        const cls = 'block rounded-xl bg-[var(--adm-card-2)] px-3 py-2.5';
        return i.href ? (
          <Link key={i.l} href={i.href} className={`${cls} transition hover:ring-1 hover:ring-[var(--adm-violet)]`}>
            {body}
          </Link>
        ) : (
          <div key={i.l} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

function Dashboard({ a, days, metric, setMetric }: { a: Analytics; days: number; metric: Metric; setMetric: (m: Metric) => void }) {
  const k = a.kpi;
  const dev = a.devices;
  const devTotal = (dev.mobile ?? 0) + (dev.desktop ?? 0) + (dev.tablet ?? 0);
  const conv = pct(a.funnel[4], a.funnel[0]);
  const searchesWithZero = a.zero.reduce((s, z) => s + z.n, 0);

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2.5 md:gap-3 xl:grid-cols-4">
        <Kpi icon="visitors" label="Посетители" value={k.visitors[0]} prev={k.visitors[1]} days={days} />
        <Kpi icon="search" label="Поиски" value={k.searches[0]} prev={k.searches[1]} days={days} />
        <Kpi icon="booking" label="Запросы брони" value={k.requests[0]} prev={k.requests[1]} days={days} />
        <Kpi icon="user" label="Регистрации" value={k.signups[0]} prev={k.signups[1]} days={days} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Динамика по дням" icon="pulse" className="xl:col-span-2" action={<Seg label="Показатель" value={metric} onChange={setMetric} options={METRICS} />}>
          <LineChart label={METRICS.find((m) => m.id === metric)!.label} points={a.daily.slice(0, -1).map((d) => ({ day: d.day, value: d[metric] }))} />
        </Card>
        <Card title="Устройства" icon="devices">
          <Donut
            center={fmt(devTotal)}
            sub="посетителей"
            parts={[
              { label: 'Телефон', value: dev.mobile ?? 0, color: 'var(--adm-violet)' },
              { label: 'Компьютер', value: dev.desktop ?? 0, color: 'var(--adm-blue)' },
              { label: 'Планшет', value: dev.tablet ?? 0, color: 'var(--adm-pink)' },
            ]}
          />
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--adm-line)] pt-3 text-sm">
            <p>
              <span className="block text-lg font-bold tabular-nums">{pct(k.returning, k.visitors[0])}%</span>
              <span className="text-xs text-[var(--adm-muted)]">вернулись снова</span>
            </p>
            <p>
              <span className="block text-lg font-bold tabular-nums">{k.pages_per_visit ?? '—'}</span>
              <span className="text-xs text-[var(--adm-muted)]">страниц за визит</span>
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Путь до брони" icon="funnel" action={<span className="text-xs text-[var(--adm-muted)]">в бронь: <b className="text-[var(--adm-ink)]">{conv}%</b></span>}>
          <Funnel
            steps={[
              { label: 'Визиты', value: a.funnel[0] },
              { label: 'Искали жильё', value: a.funnel[1] },
              { label: 'Открыли объявление', value: a.funnel[2] },
              { label: 'Начали бронь', value: a.funnel[3] },
              { label: 'Отправили запрос', value: a.funnel[4] },
            ]}
          />
          <p className="mt-3 text-xs text-[var(--adm-muted)]">Подтверждено хозяевами: {fmt(k.confirmed[0])} из {fmt(k.requests[0])} запросов</p>
        </Card>
        <Card title="Откуда приходят" icon="globe">
          <Bars rows={a.sources.map((s) => ({ label: s.name, value: s.n }))} unit=" чел." />
        </Card>
        <Card title="Что делают на сайте" icon="pulse">
          <Bars
            rows={[
              { label: 'Смотрят объявления', value: a.actions.listing_view ?? 0 },
              { label: 'Листают фото в поиске', value: a.actions.photo_swipe ?? 0 },
              { label: 'Нажимают подборки', value: a.actions.category ?? 0 },
              { label: 'Добавляют в избранное', value: a.actions.favorite ?? 0 },
              { label: 'Пишут хозяевам', value: a.actions.chat_start ?? 0 },
              { label: 'Включают радар', value: a.actions.radar_create ?? 0 },
            ].filter((r) => r.value > 0)}
          />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Что ищут" icon="search">
          {a.queries.length ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[var(--adm-muted)]">
                  <th className="pb-2 font-medium">Место</th>
                  <th className="pb-2 text-right font-medium">Поисков</th>
                  <th className="pb-2 text-right font-medium">Находят</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-line)]">
                {a.queries.map((q) => (
                  <tr key={q.text}>
                    <td className="py-2 font-medium">{q.text}</td>
                    <td className="py-2 text-right tabular-nums">{fmt(q.n)}</td>
                    <td className={`py-2 text-right tabular-nums ${q.found === 0 ? 'font-semibold text-[var(--adm-bad)]' : 'text-[var(--adm-muted)]'}`}>{q.found ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="py-6 text-center text-sm text-[var(--adm-muted)]">Пока нет поисков с местом</p>
          )}
        </Card>
        <Card title="Ищут, но не находят" icon="search" action={<span className="text-xs text-[var(--adm-muted)]">{fmt(searchesWithZero)} раз</span>}>
          <p className="-mt-1 mb-3 text-xs text-[var(--adm-muted)]">Спрос без предложения: где и с какими условиями поиск дал 0 вариантов. Сюда стоит звать хозяев.</p>
          <Bars rows={zeroByPlace(a.zero)} empty="Все поиски что-то находят" />
        </Card>
        <Card title="Подборки и фильтры" icon="overview">
          <p className="mb-2 text-xs font-semibold text-[var(--adm-muted)]">Подборки</p>
          <Bars rows={a.categories.map((c) => ({ label: c.name, value: c.n }))} />
          <p className="mb-2 mt-4 text-xs font-semibold text-[var(--adm-muted)]">Фильтры в поиске</p>
          <Bars rows={a.filters.slice(0, 6).map((f) => ({ label: f.name, value: f.n }))} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Популярные объявления" icon="listing" className="xl:col-span-2">
          {a.listings.length ? (
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--adm-muted)]">
                    <th className="pb-2 font-medium">Объявление</th>
                    <th className="pb-2 text-right font-medium">Просмотры</th>
                    <th className="pb-2 text-right font-medium">В избранном</th>
                    <th className="pb-2 text-right font-medium">Начали бронь</th>
                    <th className="pb-2 text-right font-medium">Запросы</th>
                    <th className="pb-2 text-right font-medium">Конверсия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--adm-line)]">
                  {a.listings.map((l) => (
                    <tr key={l.id}>
                      <td className="max-w-[240px] py-2">
                        <Link href={`/admin/listings?q=${encodeURIComponent(l.title ?? l.id)}`} className="block truncate font-medium hover:underline">
                          {l.title ?? l.id}
                        </Link>
                        {l.place && <span className="block truncate text-xs text-[var(--adm-muted)]">{l.place}</span>}
                      </td>
                      <td className="py-2 text-right tabular-nums">{fmt(l.views)}</td>
                      <td className="py-2 text-right tabular-nums">{fmt(l.favs)}</td>
                      <td className="py-2 text-right tabular-nums">{fmt(l.opens)}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">{fmt(l.sent)}</td>
                      <td className="py-2 text-right tabular-nums text-[var(--adm-muted)]">{pct(l.sent, l.views)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-[var(--adm-muted)]">Объявления ещё не смотрели</p>
          )}
        </Card>
        <Card title="Когда заходят" icon="pulse">
          <p className="mb-2 text-xs font-semibold text-[var(--adm-muted)]">По часам (время Бишкека)</p>
          <Columns values={a.hours} labels={HOURS} every={3} title={(i) => `${i}:00–${i + 1}:00`} />
          <p className="mb-2 mt-5 text-xs font-semibold text-[var(--adm-muted)]">По дням недели, визиты</p>
          <Columns values={a.weekdays} labels={WEEK} title={(i) => WEEK[i]} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Популярные страницы" icon="overview">
          <Bars rows={a.pages.map((p) => ({ label: PAGE_NAMES[p.path] ?? p.path, value: p.n }))} />
        </Card>
        <Card title="Вовлечённость" icon="visitors">
          <div className="grid grid-cols-2 gap-3">
            {[
              { v: k.sessions[0], p: k.sessions[1], l: 'визитов' },
              { v: k.views[0], p: k.views[1], l: 'просмотров объявлений' },
              { v: k.favorites[0], p: k.favorites[1], l: 'добавлений в избранное' },
              { v: k.confirmed[0], p: k.confirmed[1], l: 'подтверждённых броней' },
            ].map((x) => (
              <div key={x.l} className="rounded-xl bg-[var(--adm-card-2)] p-3">
                <span className="block text-xl font-bold tabular-nums">{fmt(x.v)}</span>
                <span className="block text-xs text-[var(--adm-muted)]">{x.l}</span>
                <span className="mt-1 block text-xs text-[var(--adm-muted)]">
                  {x.p ? `${x.v >= x.p ? '+' : ''}${Math.round(((x.v - x.p) / x.p) * 100)}%` : '—'} к прошлому периоду
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

type DemoPerson = { id: string; full_name: string; avatar_url: string | null; role: string; blocked?: boolean; lastSeen?: string };

function RecentUsers({ a, demoUsers }: { a: Analytics | null; demoUsers: DemoPerson[] | null }) {
  const list = demoUsers
    ? [...demoUsers]
        .sort((x, y) => (y.lastSeen ?? '').localeCompare(x.lastSeen ?? ''))
        .slice(0, 8)
        .map((u) => ({ id: u.id, name: u.full_name, avatar: u.avatar_url, role: u.role, created_at: '', blocked: !!u.blocked, last_seen: u.lastSeen ?? null, actions: null as number | null }))
    : (a?.recent_users ?? []).map((u) => ({ ...u, actions: u.actions as number | null }));
  return (
    <section className="adm-card mt-4 p-4 md:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <IcoTile name="visitors" size="sm" />
        <h2 className="flex-1 text-[15px] font-semibold">Новые пользователи</h2>
        <MoreLink href="/admin/users" />
      </div>
      {list.length ? (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--adm-muted)]">
                <th className="pb-2 font-medium">Пользователь</th>
                <th className="pb-2 font-medium">Роль</th>
                <th className="pb-2 font-medium">Регистрация</th>
                <th className="pb-2 font-medium">Был на сайте</th>
                <th className="pb-2 text-right font-medium">Действий</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-line)]">
              {list.map((u) => (
                <tr key={u.id}>
                  <td className="py-2">
                    <span className="flex items-center gap-2.5">
                      <span className="adm-grad flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-[#fff]">
                        {u.avatar ? <img src={u.avatar} alt="" className="h-full w-full object-cover" /> : (u.name || '?').slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 truncate font-medium">{u.name || 'Без имени'}</span>
                      {u.blocked && <span className="rounded-full bg-[rgba(225,29,72,0.12)] px-2 py-0.5 text-[11px] font-semibold text-[var(--adm-bad)]">заблокирован</span>}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE[u.role]?.cls ?? ''}`}>{ROLE[u.role]?.text ?? u.role}</span>
                  </td>
                  <td className="py-2 text-[var(--adm-muted)]">{u.created_at ? new Date(u.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td className="py-2 text-[var(--adm-muted)]">{ago(u.last_seen)}</td>
                  <td className="py-2 text-right tabular-nums">{u.actions == null ? '—' : fmt(u.actions)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-[var(--adm-muted)]">Пока никого</p>
      )}
    </section>
  );
}
