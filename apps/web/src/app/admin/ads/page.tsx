'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { AdBlock } from '@/components/AdBlock';
import { Icon } from '@/components/Icon';
import { MAX_ADS, adIsLive, safeAdHref, useAds, type AdSlot } from '@/lib/ads';
import { AD_LEAD_KINDS, useAdLeads } from '@/lib/adLeads';
import { AGE_RANGES, GENDERS, fetchAudienceStats, type AudienceRow } from '@/lib/audience';
import { PHOTO_LIMITS, compressImage, deletePhoto, savePhoto } from '@/lib/photos';
import { dbOn } from '@/lib/db';

const inp = 'h-11 w-full rounded-btn border border-line bg-white px-3 text-sm outline-none focus:border-teal';

/** Реклама на главной: места, рекламодатели, сроки, пауза */
export default function AdminAdsPage() {
  const { ads, ready, saveAds } = useAds();
  const [open, setOpen] = useState<string | null>(null);
  const update = (id: string, patch: Partial<AdSlot>) => saveAds(ads.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...ads];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    saveAds(next);
  };
  const remove = (a: AdSlot) => {
    if (a.image) void deletePhoto(a.image);
    saveAds(ads.filter((x) => x.id !== a.id));
  };
  const add = () => {
    const id = `ad-${Date.now().toString(36)}`;
    saveAds([...ads, { id }]);
    setOpen(id);
  };
  const live = ads.filter((a) => adIsLive(a)).length;

  return (
    <AdminShell title="Реклама" subtitle={ready ? `Показывается: ${live} из ${ads.length} мест` : undefined}>
      <Link href="/admin/coupons" className="mt-5 flex items-center gap-3 rounded-card bg-teal-soft p-4 font-semibold text-teal-text">
        <Icon name="gift" />
        <span className="flex-1">Купоны партнёров: акции, точки и ПИНы, погашения</span>
        <Icon name="chevron" size={18} />
      </Link>
      <Leads />
      <Audience />

      <h2 className="mt-8 font-display text-xl font-bold">Места на главной</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Блоки на главной под поиском. Пустое место гости видят как «Место для рекламы». Реклама показывается, пока заполнены заголовок и ссылка, она не на паузе и срок не истёк.
      </p>

      <ul className="mt-5 space-y-4">
        {ads.map((a, i) => (
          <li key={a.id} className="rounded-card bg-white p-4 shadow-soft">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Место {i + 1}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${adIsLive(a) ? 'bg-teal-soft text-teal-text' : a.paused ? 'bg-sand-soft text-ink' : 'bg-line text-ink'}`}>
                {adIsLive(a) ? 'Показывается' : a.paused ? 'На паузе' : a.title ? 'Не показывается' : 'Свободно'}
              </span>
              <span className="ml-auto flex gap-1">
                <IconBtn label="Выше" disabled={i === 0} onClick={() => move(i, -1)} icon="back" rotate="rotate-90" />
                <IconBtn label="Ниже" disabled={i === ads.length - 1} onClick={() => move(i, 1)} icon="back" rotate="-rotate-90" />
              </span>
            </div>
            {a.advertiser && <p className="mt-1 text-sm text-muted">{a.advertiser}{a.until ? ` · до ${new Date(a.until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : ''}</p>}

            <div className="mt-3 max-w-md">
              <AdBlock ad={a} large={i === 0} preview />
            </div>

            {open === a.id ? (
              <AdForm ad={a} onChange={(patch) => update(a.id, patch)} onDone={() => setOpen(null)} onRemove={() => remove(a)} canRemove={ads.length > 1} />
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => setOpen(a.id)} className="btn-3d h-10 rounded-btn bg-coral px-4 text-sm font-semibold text-white">
                  {a.title ? 'Изменить' : 'Заполнить'}
                </button>
                {a.title && (
                  <button type="button" onClick={() => update(a.id, { paused: !a.paused })} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold">
                    {a.paused ? 'Показывать' : 'На паузу'}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {ads.length < MAX_ADS && (
        <button type="button" onClick={add} className="mt-4 flex h-11 items-center gap-2 rounded-btn border border-dashed border-teal px-4 text-sm font-semibold text-teal-text hover:bg-teal-soft">
          <Icon name="plus" size={16} /> Добавить место
        </button>
      )}
      {!dbOn() && <p className="mt-6 text-xs text-muted">Демо-режим: реклама хранится в этом браузере. После подключения Supabase — общая для всех.</p>}
    </AdminShell>
  );
}

function IconBtn({ label, disabled, onClick, icon, rotate }: { label: string; disabled: boolean; onClick: () => void; icon: 'back'; rotate: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white disabled:opacity-30">
      <Icon name={icon} size={16} className={rotate} />
    </button>
  );
}

function AdForm({ ad, onChange, onDone, onRemove, canRemove }: { ad: AdSlot; onChange: (p: Partial<AdSlot>) => void; onDone: () => void; onRemove: () => void; canRemove: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState(ad.href ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const linkOk = !link.trim() || !!safeAdHref(link);

  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/') || f.size > PHOTO_LIMITS.maxBytes) return setErr('Нужна картинка до 15 МБ');
    setErr('');
    setBusy(true);
    try {
      const ref = await savePhoto(await compressImage(f), 'ads');
      if (ad.image) void deletePhoto(ad.image);
      onChange({ image: ref });
    } catch {
      setErr('Не удалось загрузить картинку');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-3 rounded-btn bg-cream p-3">
      <label className="block text-sm font-semibold">
        Заголовок
        <input value={ad.title ?? ''} maxLength={40} onChange={(e) => onChange({ title: e.target.value })} placeholder="Например: Кафе «Бриз» — скидка 10%" className={`${inp} mt-1 font-normal`} />
      </label>
      <label className="block text-sm font-semibold">
        Подпись
        <input value={ad.note ?? ''} maxLength={70} onChange={(e) => onChange({ note: e.target.value })} placeholder="Чолпон-Ата, у набережной" className={`${inp} mt-1 font-normal`} />
      </label>
      <label className="block text-sm font-semibold">
        Ссылка рекламодателя
        <input
          value={link}
          inputMode="url"
          onChange={(e) => setLink(e.target.value)}
          onBlur={() => onChange({ href: link.trim() ? (safeAdHref(link) ?? undefined) : undefined })}
          placeholder="https://… или instagram.com/…"
          className={`${inp} mt-1 font-normal ${linkOk ? '' : 'border-coral'}`}
        />
        {!linkOk && <span className="mt-1 block text-xs font-normal text-coral-text">Проверьте ссылку</span>}
      </label>
      <div>
        <p className="text-sm font-semibold">Картинка</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => file.current?.click()} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold disabled:opacity-50">
            {busy ? 'Загружаем…' : ad.image ? 'Заменить картинку' : 'Загрузить картинку'}
          </button>
          {ad.image && (
            <button type="button" onClick={() => {
                if (ad.image) void deletePhoto(ad.image);
                onChange({ image: undefined });
              }} className="h-10 px-2 text-sm font-semibold text-coral-text">
              Убрать
            </button>
          )}
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
        </div>
        {err && <p className="mt-1 text-xs text-coral-text">{err}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Рекламодатель <span className="font-normal text-muted">для себя</span>
          <input value={ad.advertiser ?? ''} maxLength={60} onChange={(e) => onChange({ advertiser: e.target.value })} placeholder="Имя, телефон" className={`${inp} mt-1 font-normal`} />
        </label>
        <label className="block text-sm font-semibold">
          Показывать до <span className="font-normal text-muted">необязательно</span>
          <input type="date" value={ad.until ?? ''} onChange={(e) => onChange({ until: e.target.value || undefined })} className={`${inp} mt-1 font-normal`} />
        </label>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            onChange({ href: link.trim() ? (safeAdHref(link) ?? undefined) : undefined });
            onDone();
          }}
          className="btn-3d h-11 flex-1 rounded-btn bg-coral text-sm font-semibold text-white"
        >
          Готово
        </button>
        <button
          type="button"
          onClick={() => {
            if (ad.image) void deletePhoto(ad.image);
            setLink('');
            onChange({ title: undefined, note: undefined, href: undefined, image: undefined, advertiser: undefined, until: undefined, paused: undefined });
          }}
          className="btn-3d-light h-11 rounded-btn border border-line px-3 text-sm font-semibold"
        >
          Очистить
        </button>
        {canRemove && (
          <button type="button" onClick={onRemove} className="btn-3d-light h-11 rounded-btn border border-line px-3 text-sm font-semibold text-coral-text">
            Удалить место
          </button>
        )}
      </div>
    </div>
  );
}

/** Заявки рекламодателей со страницы /business */
function Leads() {
  const { leads, ready, setStatus } = useAdLeads();
  const [showDone, setShowDone] = useState(false);
  const fresh = leads.filter((l) => l.status === 'new');
  const list = showDone ? leads : fresh;
  return (
    <section className="mt-4 rounded-card bg-white p-4 shadow-soft md:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl font-bold">Заявки рекламодателей</h2>
        {fresh.length > 0 && <span className="rounded-full bg-coral px-2 py-0.5 text-xs font-semibold text-white">{fresh.length} новых</span>}
        <Link href="/business" className="ml-auto text-sm font-semibold text-teal-text underline underline-offset-2">
          Страница для рекламодателей
        </Link>
      </div>
      {!ready ? (
        <div className="mt-3 h-16 animate-pulse rounded-btn bg-cream" aria-label="Загружаем" />
      ) : list.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{showDone ? 'Заявок пока нет.' : 'Новых заявок нет.'}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {list.map((l) => (
            <li key={l.id} className={`flex flex-wrap items-start gap-3 py-3 ${l.status === 'done' ? 'opacity-60' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {l.business} <span className="font-normal text-muted">· {l.name}</span>
                </p>
                <p className="text-sm">
                  <span className="font-medium">{l.contact}</span>
                  <span className="text-muted"> · {AD_LEAD_KINDS.find((k) => k.id === l.kind)?.label ?? l.kind} · {new Date(l.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</span>
                </p>
                {l.message && <p className="mt-1 whitespace-pre-line text-sm text-ink/80">{l.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => void setStatus(l.id, l.status === 'new' ? 'done' : 'new')}
                className="h-9 rounded-full border border-line px-3 text-sm font-semibold hover:border-muted"
              >
                {l.status === 'new' ? 'Обработана' : 'Вернуть в новые'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {leads.length > fresh.length && (
        <button type="button" onClick={() => setShowDone((v) => !v)} className="mt-2 text-sm font-semibold underline underline-offset-4">
          {showDone ? 'Только новые' : `Показать обработанные (${leads.length - fresh.length})`}
        </button>
      )}
    </section>
  );
}

/** Аудитория: кто указал возраст и пол — только общие цифры, без людей (для разговора с рекламодателями) */
function Audience() {
  const [rows, setRows] = useState<AudienceRow[] | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void fetchAudienceStats().then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, []);
  if (rows === null) return null; // демо-режим без базы
  const total = rows?.filter((r) => r.dim === 'role').reduce((n, r) => n + r.people, 0) ?? 0;
  const count = (dim: AudienceRow['dim'], value: string) => rows?.find((r) => r.dim === dim && r.value === value)?.people ?? 0;
  const groups = [
    { title: 'Возраст', dim: 'age' as const, items: AGE_RANGES },
    { title: 'Пол', dim: 'gender' as const, items: GENDERS },
    { title: 'Роль', dim: 'role' as const, items: [{ id: 'guest', label: 'Гости' }, { id: 'host', label: 'Хозяева' }] },
  ];
  return (
    <section className="mt-4 rounded-card bg-white p-4 shadow-soft md:p-5">
      <h2 className="font-display text-xl font-bold">Аудитория</h2>
      <p className="mt-1 text-sm text-muted">
        Участников: {total}. Возраст и пол — по желанию, поэтому указали не все. Рекламодателям показываем только такие общие цифры, без имён.
      </p>
      {rows === undefined ? (
        <div className="mt-3 h-24 animate-pulse rounded-btn bg-cream" aria-label="Загружаем" />
      ) : (
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {groups.map((g) => {
            const known = g.items.reduce((n, it) => n + count(g.dim, it.id), 0);
            return (
              <div key={g.dim}>
                <h3 className="text-sm font-semibold">
                  {g.title} <span className="font-normal text-muted">· указали {known} из {total}</span>
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {g.items.map((it) => {
                    const n = count(g.dim, it.id);
                    const pct = known ? Math.round((n / known) * 100) : 0;
                    return (
                      <li key={it.id} className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-2 text-sm" title={`${it.label}: ${n} чел. (${pct}% из указавших)`}>
                        <span>{it.label}</span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-cream">
                          <span className="block h-full rounded-full bg-teal" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="text-right tabular-nums text-muted">
                          {n} · {pct}%
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
