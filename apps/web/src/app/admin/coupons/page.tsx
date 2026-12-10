'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Stat } from '@/components/admin/AdminShell';
import { Icon } from '@/components/Icon';
import { NO_DB, prettyCode, scheduleLabel, useCouponAdmin, type Partner, type PromoAdmin } from '@/lib/coupons';
import { sb } from '@/lib/db';

/** Админка купонов: партнёры → точки (ПИН) → акции, статистика и последние погашения */
export default function AdminCoupons() {
  const a = useCouponAdmin();
  const [pin, setPin] = useState<{ point: string; pin: string } | null>(null);
  const [editing, setEditing] = useState<Partial<PromoAdmin> | null>(null);
  const [err, setErr] = useState('');
  const say = (e?: string) => setErr(e ?? '');

  if (!sb())
    return (
      <AdminShell title="Купоны" subtitle="Реклама">
        <p className="mt-4 text-muted">{NO_DB}</p>
      </AdminShell>
    );

  const issued = (id: string) => a.coupons.filter((c) => c.promo_id === id).length;
  const redeemed = (id: string) => a.coupons.filter((c) => c.promo_id === id && c.status === 'redeemed').length;
  const pointName = (id: string | null) => a.points.find((p) => p.id === id)?.name ?? '—';
  const promoName = (id: string) => {
    const p = a.promos.find((x) => x.id === id);
    return p ? `${p.offer} · ${a.partners.find((x) => x.id === p.partner_id)?.name ?? ''}` : '—';
  };
  const today = new Date().toISOString().slice(0, 10);
  const live = a.promos.filter((p) => !p.paused && p.starts <= today && p.ends >= today);
  const recent = a.coupons.filter((c) => c.status === 'redeemed').sort((x, y) => (y.redeemed_at ?? '').localeCompare(x.redeemed_at ?? '')).slice(0, 15);

  return (
    <AdminShell title="Купоны" subtitle="Реклама">
      <p className="mt-1 text-sm text-muted">
        Партнёр → точки с ПИНом для сотрудников → акции. Цена акции фиксированная.{' '}
        <Link href="/admin/ads" className="font-semibold text-teal-text underline underline-offset-2">
          Баннеры и заявки
        </Link>
      </p>
      {err && <p className="mt-3 rounded-btn bg-coral-soft px-4 py-2 text-sm font-semibold text-coral-text">{err}</p>}

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={live.length} label="акций идёт" />
        <Stat value={a.partners.length} label="партнёров" />
        <Stat value={a.coupons.length} label="купонов выдано" />
        <Stat value={a.coupons.filter((c) => c.status === 'redeemed').length} label="погашено" />
      </div>

      {pin && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-card bg-teal-soft p-4">
          <Icon name="shield" className="text-teal-text" />
          <span className="flex-1 text-sm">
            Новый ПИН точки «{pin.point}»: <b className="font-mono text-xl tracking-[3px]">{pin.pin}</b> — передайте заведению. Больше он не покажется, храним только хеш.
          </span>
          <button type="button" onClick={() => setPin(null)} className="h-10 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
            Записал
          </button>
        </div>
      )}

      {editing && (
        <PromoForm
          value={editing}
          partners={a.partners}
          onCancel={() => setEditing(null)}
          onSave={async (p) => {
            const e = await a.savePromo(p);
            say(e);
            if (!e) setEditing(null);
          }}
        />
      )}

      <section className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Партнёры</h2>
          <NewPartner onAdd={async (name, contact) => say(await a.savePartner({ name, contact }))} />
        </div>
        {a.ready && a.partners.length === 0 && <p className="text-sm text-muted">Партнёров пока нет. Добавьте первого — по заявке с /business.</p>}
        {a.partners.map((pa) => (
          <article key={pa.id} className="rounded-card bg-white p-4 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-semibold">{pa.name}</h3>
                {pa.contact && <p className="text-sm text-muted">{pa.contact}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing({ partner_id: pa.id })}
                  className="h-10 rounded-btn bg-coral px-4 text-sm font-semibold text-white"
                >
                  + Акция
                </button>
                <button
                  type="button"
                  onClick={async () => confirm(`Удалить партнёра «${pa.name}» вместе с точками, акциями и купонами?`) && say(await a.deletePartner(pa.id))}
                  className="h-10 rounded-btn border border-line px-3 text-sm font-semibold text-muted"
                >
                  Удалить
                </button>
              </div>
            </div>

            <h4 className="mt-4 text-sm font-semibold text-muted">Точки и ПИН</h4>
            <ul className="mt-1 divide-y divide-line">
              {a.points
                .filter((p) => p.partner_id === pa.id)
                .map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <b>{p.name}</b>
                      {p.address && <span className="text-muted"> · {p.address}</span>}
                    </span>
                    <span className={p.has_pin ? 'text-teal-text' : 'font-semibold text-coral-text'}>{p.has_pin ? 'ПИН задан' : 'Нет ПИНа'}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (p.has_pin && !confirm('Старый ПИН перестанет работать. Сменить?')) return;
                        const r = await a.newPin(p.id);
                        say(r.error);
                        if (r.pin) setPin({ point: p.name, pin: r.pin });
                      }}
                      className="font-semibold text-teal-text underline underline-offset-2"
                    >
                      {p.has_pin ? 'Сменить ПИН' : 'Выдать ПИН'}
                    </button>
                    <button type="button" onClick={async () => confirm(`Удалить точку «${p.name}»?`) && say(await a.deletePoint(p.id))} className="text-muted underline underline-offset-2">
                      удалить
                    </button>
                  </li>
                ))}
            </ul>
            <NewPoint onAdd={async (name, address) => say(await a.savePoint({ partner_id: pa.id, name, address }))} />

            <h4 className="mt-4 text-sm font-semibold text-muted">Акции</h4>
            <div className="mt-2 space-y-2">
              {a.promos.filter((p) => p.partner_id === pa.id).length === 0 && <p className="text-sm text-muted">Акций нет.</p>}
              {a.promos
                .filter((p) => p.partner_id === pa.id)
                .map((p) => {
                  const on = !p.paused && p.starts <= today && p.ends >= today && issued(p.id) < p.total_limit;
                  return (
                    <div key={p.id} className="rounded-btn border border-line p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <b className="flex-1">{p.offer}</b>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? 'bg-teal-soft text-teal-text' : 'bg-sand-soft text-muted'}`}>
                          {p.paused ? 'Пауза' : on ? 'Идёт' : p.starts > today ? 'Ещё не началась' : 'Закончилась'}
                        </span>
                        <button type="button" onClick={() => setEditing(p)} className="text-sm font-semibold text-teal-text underline underline-offset-2">
                          Изменить
                        </button>
                        <button type="button" onClick={async () => say(await a.savePromo({ ...p, paused: !p.paused }))} className="text-sm font-semibold text-muted underline underline-offset-2">
                          {p.paused ? 'Запустить' : 'Пауза'}
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {p.starts} — {p.ends} · {scheduleLabel(p.days, p.hour_from, p.hour_to)} · {p.city || 'все города'} · купон {p.coupon_days} дн. · цена{' '}
                        {p.price != null ? `${p.price} сом` : '—'} {p.paid ? '(оплачено)' : '(не оплачено)'}
                      </p>
                      <Funnel views={p.views} clicks={p.clicks} issued={issued(p.id)} redeemed={redeemed(p.id)} limit={p.total_limit} />
                    </div>
                  );
                })}
            </div>
          </article>
        ))}
      </section>

      {recent.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">Последние погашения</h2>
          <div className="mt-2 overflow-x-auto rounded-card bg-white shadow-soft">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Когда</th>
                  <th className="px-4 py-2.5 font-semibold">Код</th>
                  <th className="px-4 py-2.5 font-semibold">Акция</th>
                  <th className="px-4 py-2.5 font-semibold">Точка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recent.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5">{c.redeemed_at ? new Date(c.redeemed_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</td>
                    <td className="px-4 py-2.5 font-mono">{prettyCode(c.code)}</td>
                    <td className="px-4 py-2.5">{promoName(c.promo_id)}</td>
                    <td className="px-4 py-2.5">{pointName(c.point_id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AdminShell>
  );
}

function Funnel({ views, clicks, issued, redeemed, limit }: { views: number; clicks: number; issued: number; redeemed: number; limit: number }) {
  const rows = [
    { label: 'Показы', v: views, note: '' },
    { label: 'Нажатия', v: clicks, note: views ? `${((clicks / views) * 100).toFixed(1)}%` : '' },
    { label: 'Выдано', v: issued, note: `из ${limit}` },
    { label: 'Погашено', v: redeemed, note: issued ? `${Math.round((redeemed / issued) * 100)}% выданных` : '' },
  ];
  const max = Math.max(1, views, clicks, issued);
  return (
    <div className="mt-2 grid gap-1.5 sm:grid-cols-2 sm:gap-x-6">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="flex justify-between text-xs">
            <span>{r.label}</span>
            <span className="font-semibold">
              {r.v} {r.note && <span className="font-normal text-muted">· {r.note}</span>}
            </span>
          </div>
          <div className="mt-0.5 h-2 rounded bg-teal-soft">
            <div className="h-full rounded bg-teal" style={{ width: `${r.v ? Math.max(1.5, (r.v / max) * 100) : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const inp = 'h-11 w-full rounded-btn border border-line bg-white px-3 text-sm';

function NewPartner({ onAdd }: { onAdd: (name: string, contact: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return;
        await onAdd(name.trim(), contact.trim());
        setName('');
        setContact('');
      }}
      className="flex flex-wrap gap-2"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Название: Кафе «Бриз»" aria-label="Название партнёра" className={`${inp} w-56`} maxLength={80} />
      <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Контакт (для нас)" aria-label="Контакт партнёра" className={`${inp} w-48`} maxLength={120} />
      <button type="submit" className="h-11 rounded-btn bg-ink px-4 text-sm font-semibold text-white dark:bg-teal dark:text-[#0A2F35]">
        + Партнёр
      </button>
    </form>
  );
}

function NewPoint({ onAdd }: { onAdd: (name: string, address: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return;
        await onAdd(name.trim(), address.trim());
        setName('');
        setAddress('');
      }}
      className="mt-2 flex flex-wrap gap-2"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Точка: Бриз · Чолпон-Ата" aria-label="Название точки" className={`${inp} w-56`} maxLength={80} />
      <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Адрес" aria-label="Адрес точки" className={`${inp} w-56`} maxLength={160} />
      <button type="submit" className="h-11 rounded-btn border border-line px-4 text-sm font-semibold">
        + Точка
      </button>
    </form>
  );
}

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function PromoForm({
  value,
  partners,
  onSave,
  onCancel,
}: {
  value: Partial<PromoAdmin>;
  partners: Partner[];
  onSave: (p: Omit<PromoAdmin, 'id' | 'views' | 'clicks' | 'created_at'> & { id?: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({
    partner_id: value.partner_id ?? partners[0]?.id ?? '',
    offer: value.offer ?? '',
    terms: value.terms ?? '',
    city: value.city ?? '',
    starts: value.starts ?? today,
    ends: value.ends ?? '',
    days: value.days ?? [1, 2, 3, 4, 5, 6, 7],
    hours: value.hour_from != null,
    hour_from: value.hour_from ?? 12,
    hour_to: value.hour_to ?? 17,
    coupon_days: value.coupon_days ?? 7,
    total_limit: value.total_limit ?? 100,
    per_user: value.per_user ?? 1,
    price: value.price ?? null,
    paid: value.paid ?? false,
    paused: value.paused ?? false,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const [busy, setBusy] = useState(false);
  const ok = f.partner_id && f.offer.trim().length >= 2 && f.ends && f.ends >= f.starts && f.days.length > 0 && (!f.hours || f.hour_to > f.hour_from);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        setBusy(true);
        await onSave({
          id: value.id,
          partner_id: f.partner_id,
          offer: f.offer.trim(),
          terms: f.terms.trim(),
          city: f.city.trim() || null,
          starts: f.starts,
          ends: f.ends,
          days: [...f.days].sort(),
          hour_from: f.hours ? f.hour_from : null,
          hour_to: f.hours ? f.hour_to : null,
          coupon_days: f.coupon_days,
          total_limit: f.total_limit,
          per_user: f.per_user,
          price: f.price,
          paid: f.paid,
          paused: f.paused,
        });
        setBusy(false);
      }}
      className="mt-5 rounded-card border-2 border-teal bg-white p-4 shadow-soft"
    >
      <h2 className="font-display text-xl font-semibold">{value.id ? 'Изменить акцию' : 'Новая акция'}</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold text-muted">
          Партнёр
          <select value={f.partner_id} onChange={(e) => set('partner_id', e.target.value)} className={`${inp} mt-1`}>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-muted">
          Скидка или подарок (до 60 знаков)
          <input value={f.offer} onChange={(e) => set('offer', e.target.value)} placeholder="−15% на всё меню" maxLength={60} className={`${inp} mt-1`} />
        </label>
        <label className="text-sm font-semibold text-muted md:col-span-2">
          Условия — видят гость и официант
          <input value={f.terms} onChange={(e) => set('terms', e.target.value)} placeholder="Кроме алкоголя и табака" maxLength={300} className={`${inp} mt-1`} />
        </label>
        <label className="text-sm font-semibold text-muted">
          Город, где показывать (пусто — везде)
          <input value={f.city} onChange={(e) => set('city', e.target.value)} placeholder="Чолпон-Ата" maxLength={60} className={`${inp} mt-1`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold text-muted">
            С
            <input type="date" value={f.starts} onChange={(e) => set('starts', e.target.value)} className={`${inp} mt-1`} />
          </label>
          <label className="text-sm font-semibold text-muted">
            По
            <input type="date" value={f.ends} min={f.starts} onChange={(e) => set('ends', e.target.value)} className={`${inp} mt-1`} />
          </label>
        </div>
        <fieldset className="text-sm font-semibold text-muted">
          <legend>Дни недели</legend>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {DAYS.map((d, i) => {
              const on = f.days.includes(i + 1);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('days', on ? f.days.filter((x) => x !== i + 1) : [...f.days, i + 1])}
                  className={`h-10 w-11 rounded-btn border text-sm font-semibold ${on ? 'border-teal bg-teal-soft text-teal-text' : 'border-line text-muted'}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="text-sm font-semibold text-muted">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.hours} onChange={(e) => set('hours', e.target.checked)} className="h-5 w-5 accent-teal" />
            Только в часы
          </label>
          {f.hours && (
            <div className="mt-1 flex items-center gap-2">
              <input type="number" min={0} max={23} value={f.hour_from} onChange={(e) => set('hour_from', +e.target.value)} aria-label="С часа" className={`${inp} w-20`} />
              —
              <input type="number" min={1} max={24} value={f.hour_to} onChange={(e) => set('hour_to', +e.target.value)} aria-label="До часа" className={`${inp} w-20`} />
              <span className="font-normal">ч, по Бишкеку</span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm font-semibold text-muted">
            Купон живёт, дн.
            <input type="number" min={1} max={60} value={f.coupon_days} onChange={(e) => set('coupon_days', +e.target.value)} className={`${inp} mt-1`} />
          </label>
          <label className="text-sm font-semibold text-muted">
            Всего купонов
            <input type="number" min={1} max={100000} value={f.total_limit} onChange={(e) => set('total_limit', +e.target.value)} className={`${inp} mt-1`} />
          </label>
          <label className="text-sm font-semibold text-muted">
            На гостя
            <input type="number" min={1} max={10} value={f.per_user} onChange={(e) => set('per_user', +e.target.value)} className={`${inp} mt-1`} />
          </label>
        </div>
        <div className="grid grid-cols-2 items-end gap-3">
          <label className="text-sm font-semibold text-muted">
            Цена акции, сом
            <input
              type="number"
              min={0}
              value={f.price ?? ''}
              onChange={(e) => set('price', e.target.value === '' ? null : +e.target.value)}
              className={`${inp} mt-1`}
            />
          </label>
          <label className="flex h-11 items-center gap-2 text-sm font-semibold text-muted">
            <input type="checkbox" checked={f.paid} onChange={(e) => set('paid', e.target.checked)} className="h-5 w-5 accent-teal" />
            Оплачено
          </label>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">Гость получает 3 балла за погашенный купон (не больше трёх раз в месяц), если у него включены баллы.</p>
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={!ok || busy} className="h-11 rounded-btn bg-coral px-5 font-semibold text-white disabled:opacity-50">
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <button type="button" onClick={onCancel} className="h-11 rounded-btn border border-line px-4 font-semibold">
          Отмена
        </button>
      </div>
    </form>
  );
}
