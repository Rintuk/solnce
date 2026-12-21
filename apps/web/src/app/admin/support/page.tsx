'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { getProperty } from '@solnce/api-client';
import { AdminShell } from '@/components/admin/AdminShell';
import { TicketBookings } from '@/components/admin/BookingCancel';
import { Seg } from '@/components/admin/Dash';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { Composer, RateStars, StatusPill, Thread, TopicIcon } from '@/components/support/SupportParts';
import { useAuth } from '@/lib/auth';
import { dbOn, fetchNames, sb } from '@/lib/db';
import { routes } from '@/lib/routes';
import {
  REPLY_TEMPLATES,
  STATUS_STAFF,
  TOPICS,
  ago,
  markTicketRead,
  overdue,
  sendTicketMessage,
  topicOf,
  updateTicket,
  useThread,
  useTickets,
  type Ticket,
  type TicketTopic,
} from '@/lib/support';

type View = 'queue' | 'waiting' | 'closed' | 'all';

export default function AdminSupportPage() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );
}

function Page() {
  const sp = useSearchParams();
  const router = useRouter();
  const active = sp.get('t');
  const { tickets, ready, error } = useTickets('all');
  const [view, setView] = useState<View>('queue');
  const [topic, setTopic] = useState<TicketTopic | ''>('');
  const [urgent, setUrgent] = useState(false);
  const [q, setQ] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});

  // имена авторов: из базы — одним запросом, в демо — из обращения
  useEffect(() => {
    if (!dbOn()) return;
    const missing = [...new Set(tickets.map((t) => t.userId))].filter((id) => !(id in names));
    if (missing.length) void fetchNames(missing).then((n) => setNames((p) => ({ ...p, ...n })));
  }, [tickets, names]);
  const nameOf = (t: Ticket) => names[t.userId] || t.meta.name || 'Пользователь';

  const counts = useMemo(
    () => ({
      queue: tickets.filter((t) => t.status === 'new' || t.status === 'progress').length,
      fresh: tickets.filter((t) => t.status === 'new').length,
      waiting: tickets.filter((t) => t.status === 'waiting').length,
      late: tickets.filter(overdue).length,
      rated: tickets.filter((t) => t.rating),
    }),
    [tickets],
  );
  const avg = counts.rated.length ? counts.rated.reduce((s, t) => s + (t.rating ?? 0), 0) / counts.rated.length : 0;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^№\s*/, '');
    const out = tickets.filter((t) => {
      if (view === 'queue' && !(t.status === 'new' || t.status === 'progress')) return false;
      if (view === 'waiting' && t.status !== 'waiting') return false;
      if (view === 'closed' && t.status !== 'closed') return false;
      if (topic && t.topic !== topic) return false;
      if (urgent && t.priority !== 'high') return false;
      if (s && !`${t.no} ${t.subject} ${t.lastPreview} ${names[t.userId] ?? t.meta.name ?? ''}`.toLowerCase().includes(s)) return false;
      return true;
    });
    // очередь: срочные, потом непрочитанные, потом те, кто ждёт дольше
    if (view === 'queue')
      out.sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high') || Number(b.staffUnread) - Number(a.staffUnread) || a.updatedAt.localeCompare(b.updatedAt));
    return out;
  }, [tickets, view, topic, urgent, q, names]);

  const current = tickets.find((t) => t.id === active) ?? null;
  const open = (id: string | null) => router.replace(id ? `/admin/support?t=${id}` : '/admin/support', { scroll: false });

  return (
    <AdminShell title="Поддержка">
      <div className={`mt-4 grid-cols-2 gap-3 md:grid-cols-4 ${current ? 'hidden lg:grid' : 'grid'}`}>
        <Tile label="В очереди" value={counts.queue} note={counts.fresh ? `${counts.fresh} новых` : 'новых нет'} accent={counts.fresh > 0} />
        <Tile label="Без ответа > 24 ч" value={counts.late} note={counts.late ? 'ответьте первыми' : 'всё в срок'} accent={counts.late > 0} />
        <Tile label="Ждём пользователя" value={counts.waiting} note="закроются сами через 7 дней" />
        <Tile label="Оценка поддержки" value={avg ? avg.toFixed(1).replace('.', ',') : '—'} note={counts.rated.length ? `${counts.rated.length} оценок` : 'оценок пока нет'} />
      </div>

      {error && <p className="mt-4 rounded-2xl bg-coral-soft p-4 text-sm font-medium text-coral-text">{error}</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        {/* очередь */}
        <section className={`adm-card flex min-w-0 flex-col p-3 lg:sticky lg:top-[85px] lg:h-[calc(100vh-110px)] ${current ? 'hidden lg:flex' : ''}`}>
          <div className="no-scrollbar overflow-x-auto">
            <Seg
              label="Какие обращения"
              value={view}
              onChange={setView}
              options={[
                { id: 'queue', label: `Очередь ${counts.queue || ''}`.trim() },
                { id: 'waiting', label: 'Ждём' },
                { id: 'closed', label: 'Решённые' },
                { id: 'all', label: 'Все' },
              ]}
            />
          </div>
          <div className="mt-2.5 flex gap-2">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--adm-line)] bg-[var(--adm-card-2)] px-3">
              <Icon name="search" size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="№, тема, имя" className="min-w-0 flex-1 bg-transparent text-sm outline-none" aria-label="Поиск обращений" />
            </label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value as TicketTopic | '')}
              className="h-10 max-w-[130px] rounded-full border border-[var(--adm-line)] bg-[var(--adm-card-2)] px-3 text-sm"
              aria-label="Тема"
            >
              <option value="">Все темы</option>
              {TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <label className="mt-2 flex cursor-pointer items-center gap-2 px-1 text-sm text-[var(--adm-muted)]">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-4 w-4 accent-[#7C3AED]" />
            Только срочные
          </label>

          <ul className="no-scrollbar -mx-1 mt-2 flex-1 space-y-1 overflow-y-auto px-1">
            {!ready ? (
              [0, 1, 2].map((i) => <li key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--adm-card-2)]" />)
            ) : list.length === 0 ? (
              <li className="flex flex-col items-center py-10 text-center">
                <Kapi pose="happy" height={100} />
                <p className="mt-2 font-semibold">{view === 'queue' ? 'Очередь пуста' : 'Ничего не найдено'}</p>
                <p className="text-sm text-[var(--adm-muted)]">{view === 'queue' ? 'Все обращения разобраны' : 'Измените фильтры'}</p>
              </li>
            ) : (
              list.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => open(t.id)}
                    className={`flex w-full gap-3 rounded-2xl p-3 text-left transition ${
                      t.id === active ? 'bg-[var(--adm-soft)] shadow-[var(--adm-glow)]' : 'hover:bg-[var(--adm-card-2)]'
                    }`}
                  >
                    <TopicIcon topic={t.topic} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-xs text-[var(--adm-muted)]">
                        <b className="text-[var(--adm-ink)]">№ {t.no}</b>
                        <span className="truncate">· {nameOf(t)}</span>
                        <span className={`ml-auto shrink-0 ${overdue(t) ? 'font-bold text-coral-text' : ''}`}>{ago(t.updatedAt)}</span>
                      </span>
                      <span className={`mt-0.5 block truncate text-[15px] ${t.staffUnread ? 'font-bold' : 'font-medium'}`}>{t.subject}</span>
                      <span className="block truncate text-[13px] text-[var(--adm-muted)]">
                        {t.lastFromStaff ? 'Вы: ' : ''}
                        {t.lastPreview}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusPill status={t.status} labels={STATUS_STAFF} />
                        {t.priority === 'high' && <span className="rounded-full bg-coral px-2 py-0.5 text-[11px] font-bold text-white">Срочно</span>}
                        {t.staffUnread && <span className="h-2 w-2 rounded-full bg-[#7C3AED]" aria-label="Не прочитано" />}
                      </span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* переписка */}
        {current ? (
          <Detail key={current.id} t={current} name={nameOf(current)} onBack={() => open(null)} />
        ) : (
          <section className="adm-card hidden flex-col items-center justify-center p-10 text-center lg:flex lg:h-[calc(100vh-110px)]">
            <Kapi pose="office" height={150} />
            <p className="mt-3 font-display text-xl font-bold">Выберите обращение</p>
            <p className="mt-1 max-w-xs text-sm text-[var(--adm-muted)]">Слева — очередь: сверху срочные и те, кто ждёт дольше всех.</p>
          </section>
        )}
      </div>
    </AdminShell>
  );
}

function Tile({ label, value, note, accent = false }: { label: string; value: number | string; note: string; accent?: boolean }) {
  return (
    <div className="adm-card p-3.5 md:p-4">
      <p className="truncate text-[13px] text-[var(--adm-muted)]">{label}</p>
      <p className={`mt-1 text-[24px] font-bold leading-none tabular-nums md:text-[28px] ${accent ? 'adm-grad-text' : ''}`}>{value}</p>
      <p className={`mt-1.5 truncate text-xs ${accent ? 'font-semibold text-coral-text' : 'text-[var(--adm-muted)]'}`}>{note}</p>
    </div>
  );
}

/** Карточка пользователя: из базы — профиль и счётчики */
interface Who {
  avatar?: string | null;
  role?: string;
  contact?: string;
  since?: string;
  trips?: number;
  objects?: number;
  reports?: number;
}
function useWho(userId: string): Who {
  const [who, setWho] = useState<Who>({});
  useEffect(() => {
    const c = sb();
    if (!c) return;
    let alive = true;
    const count = async (table: string, col: string) => {
      const { count: n, error } = await c.from(table).select('id', { count: 'exact', head: true }).eq(col, userId);
      return error ? undefined : n ?? 0;
    };
    void (async () => {
      const { data: p } = await c.from('profiles').select('avatar_url, role, email, telegram_username, created_at').eq('id', userId).maybeSingle();
      const [trips, objects, reports] = await Promise.all([count('bookings', 'guest_id'), count('listings', 'owner_id'), count('reports', 'reporter_id')]);
      if (!alive) return;
      const r = (p ?? {}) as Record<string, string | null>;
      setWho({
        avatar: r.avatar_url,
        role: r.role ?? undefined,
        contact: r.telegram_username ? `@${r.telegram_username}` : r.email ?? undefined,
        since: r.created_at ?? undefined,
        trips,
        objects,
        reports,
      });
    })();
    return () => {
      alive = false;
    };
  }, [userId]);
  return who;
}

const ROLE: Record<string, string> = { guest: 'Гость', host: 'Хозяин', admin: 'Администратор' };

function Detail({ t, name, onBack }: { t: Ticket; name: string; onBack: () => void }) {
  const { profile } = useAuth();
  const me = profile?.id ?? '';
  const { messages, ready } = useThread(t.id, 'staff');
  const who = useWho(t.userId);
  const box = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState(false);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const listing = t.listingId ? getProperty(t.listingId) : undefined;
  const topic = topicOf(t.topic);

  useEffect(() => {
    if (t.staffUnread) void markTicketRead(t, 'staff');
  }, [t]);

  const act = async (fn: () => Promise<void>) => {
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не получилось');
    }
  };
  const role = who.role ?? t.meta.role;

  return (
    <section className="adm-card flex min-w-0 flex-col overflow-hidden lg:h-[calc(100vh-110px)]">
      {/* шапка */}
      <header className="border-b border-[var(--adm-line)] p-4">
        <div className="flex items-start gap-3">
          <button type="button" onClick={onBack} className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--adm-card-2)] lg:hidden" aria-label="К очереди">
            <Icon name="back" size={20} />
          </button>
          <TopicIcon topic={t.topic} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[var(--adm-muted)]">
              <b className="text-[var(--adm-ink)]">№ {t.no}</b> · {topic.label} · {new Date(t.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold leading-snug md:text-xl">{t.subject}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusPill status={t.status} labels={STATUS_STAFF} />
              <button
                type="button"
                onClick={() => void act(() => updateTicket(t, { priority: t.priority === 'high' ? 'normal' : 'high', staff: true }))}
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold transition ${t.priority === 'high' ? 'bg-coral text-white' : 'border border-[var(--adm-line)] text-[var(--adm-muted)] hover:text-[var(--adm-ink)]'}`}
              >
                {t.priority === 'high' ? '🔥 Срочно' : 'Отметить срочным'}
              </button>
            </div>
          </div>
          <div className="hidden shrink-0 gap-2 sm:flex">
            <StatusButtons t={t} act={act} />
          </div>
        </div>
        <div className="mt-3 flex gap-2 sm:hidden">
          <StatusButtons t={t} act={act} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        {/* переписка */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={box} className="min-h-[240px] flex-1 overflow-y-auto bg-[var(--adm-card-2)] p-3 md:p-4">
            {!ready ? <div className="h-24 animate-pulse rounded-2xl bg-[var(--adm-card)]" /> : <Thread messages={messages} side="staff" userName={name} container={box} />}
            {t.rating && (
              <div className="mx-auto mt-4 flex max-w-sm flex-col items-center rounded-2xl bg-[var(--adm-card)] p-3 text-center">
                <p className="text-xs font-semibold text-[var(--adm-muted)]">Оценка пользователя</p>
                <RateStars value={t.rating} size={22} />
                {t.ratingComment && <p className="mt-1 text-sm">«{t.ratingComment}»</p>}
              </div>
            )}
          </div>
          <div className="border-t border-[var(--adm-line)] p-3">
            {err && <p className="mb-2 text-sm font-medium text-coral-text">{err}</p>}
            <Composer
              tone={note ? 'note' : 'normal'}
              draft={draft}
              onDraft={setDraft}
              placeholder={note ? 'Заметка для своих — пользователь не увидит' : 'Ответ пользователю… (Ctrl+Enter — отправить)'}
              onSend={(body, files) => sendTicketMessage(t, me, body, files, { staff: true, internal: note })}
              tools={
                <div className="flex items-center gap-2 px-1 pb-2">
                  <div role="group" aria-label="Тип сообщения" className="inline-flex shrink-0 rounded-full bg-[var(--adm-card-2)] p-0.5 text-xs font-semibold">
                    <button type="button" aria-pressed={!note} onClick={() => setNote(false)} className={`rounded-full px-3 py-1 ${!note ? 'adm-grad text-[#fff]' : 'text-[var(--adm-muted)]'}`}>
                      Ответ
                    </button>
                    <button type="button" aria-pressed={note} onClick={() => setNote(true)} className={`rounded-full px-3 py-1 ${note ? 'bg-[#D9B44A] text-[#2B2614]' : 'text-[var(--adm-muted)]'}`}>
                      Заметка
                    </button>
                  </div>
                  {!note && (
                    <div className="no-scrollbar flex min-w-0 gap-1.5 overflow-x-auto">
                      {REPLY_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => setDraft((d) => (d.trim() ? `${d.trimEnd()}\n\n${tpl.text}` : tpl.text))}
                          className="shrink-0 rounded-full border border-[var(--adm-line)] px-2.5 py-1 text-xs font-medium text-[var(--adm-muted)] transition hover:border-[#7C3AED] hover:text-[var(--adm-ink)]"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              }
            />
          </div>
        </div>

        {/* о пользователе */}
        <aside className="shrink-0 border-t border-[var(--adm-line)] p-4 text-sm xl:w-[250px] xl:overflow-y-auto xl:border-l xl:border-t-0">
          <div className="flex items-center gap-3">
            <Avatar src={who.avatar} name={name} className="h-11 w-11 bg-sand-soft text-base font-bold" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{name}</p>
              <p className="truncate text-xs text-[var(--adm-muted)]">{[role && (ROLE[role] ?? role), who.contact].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          {(who.trips !== undefined || who.objects !== undefined) && (
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
              {(
                [
                  ['Поездки', who.trips],
                  ['Объекты', who.objects],
                  ['Жалобы', who.reports],
                ] as const
              ).map(([l, v]) => (
                <span key={l} className="rounded-xl bg-[var(--adm-card-2)] py-2">
                  <b className="block text-base tabular-nums">{v ?? '—'}</b>
                  <span className="text-[11px] text-[var(--adm-muted)]">{l}</span>
                </span>
              ))}
            </div>
          )}
          <dl className="mt-4 space-y-2.5">
            {who.since && <Fact k="На сайте с" v={new Date(who.since).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })} />}
            {t.meta.device && <Fact k="Устройство" v={t.meta.device} />}
            {t.meta.from && <Fact k="Пришёл со страницы" v={t.meta.from} />}
            {t.bookingId && <Fact k="Бронь" v={t.bookingId.slice(0, 8)} />}
          </dl>
          <TicketBookings t={t} />
          {listing && (
            <Link href={routes.property(listing.id)} className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--adm-line)] p-2.5 font-medium hover:border-[#7C3AED]">
              <Icon name="home" size={16} />
              <span className="min-w-0 flex-1 truncate">{listing.title}</span>
              <Icon name="chevron" size={14} />
            </Link>
          )}
          <Link href="/admin/users" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--adm-muted)] hover:text-[var(--adm-ink)]">
            Все пользователи <Icon name="chevron" size={12} />
          </Link>
        </aside>
      </div>
    </section>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-[var(--adm-muted)]">{k}</dt>
      <dd className="break-words">{v}</dd>
    </div>
  );
}

function StatusButtons({ t, act }: { t: Ticket; act: (fn: () => Promise<void>) => Promise<void> }) {
  const btn = 'h-9 rounded-full px-3.5 text-sm font-semibold transition';
  if (t.status === 'closed')
    return (
      <button type="button" onClick={() => void act(() => updateTicket(t, { status: 'progress', staff: true }))} className={`${btn} border border-[var(--adm-line)] hover:border-[#7C3AED]`}>
        Открыть снова
      </button>
    );
  return (
    <>
      {t.status === 'new' && (
        <button type="button" onClick={() => void act(() => updateTicket(t, { status: 'progress', staff: true }))} className={`${btn} border border-[var(--adm-line)] hover:border-[#7C3AED]`}>
          Взять в работу
        </button>
      )}
      <button type="button" onClick={() => void act(() => updateTicket(t, { status: 'closed', staff: true }))} className={`${btn} adm-grad text-[#fff] shadow-[var(--adm-glow)]`}>
        ✓ Решено
      </button>
    </>
  );
}
