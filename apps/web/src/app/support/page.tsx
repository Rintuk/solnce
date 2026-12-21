"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { formatRange, getProperty } from "@solnce/api-client";
import { AfterPause } from "@/components/AfterPause";
import { Icon } from "@/components/Icon";
import { Kapi } from "@/components/kapi/Kapi";
import { PageTitle } from "@/components/PageTitle";
import {
  Composer,
  FilePicker,
  RateStars,
  StatusPill,
  Thread,
  TopicIcon,
} from "@/components/support/SupportParts";
import { useAuth, useRole } from "@/lib/auth";
import { routes } from "@/lib/routes";
import { useApp } from "@/lib/store";
import {
  STATUS_USER,
  TOPICS,
  ago,
  collectMeta,
  createTicket,
  markTicketRead,
  sendTicketMessage,
  topicOf,
  updateTicket,
  useThread,
  useTickets,
  type Ticket,
  type TicketTopic,
} from "@/lib/support";

/** Поддержка: ?new=1 — новое обращение, ?t=… — переписка, без параметров — «Мои обращения» */
export default function SupportPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Support />
    </Suspense>
  );
}

const Skeleton = () => (
  <div
    className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60"
    aria-label="Загружаем"
  />
);

function Support() {
  const sp = useSearchParams();
  const { signedIn, loading } = useAuth();
  const t = sp.get("t");
  const isNew = sp.get("new") === "1";

  if (loading) return <Skeleton />;
  if (!signedIn) {
    const next = `/support${t ? `?t=${encodeURIComponent(t)}` : isNew ? "?new=1" : ""}`;
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="phone" height={170} />
        <h1 className="mt-4 font-display text-3xl font-bold">
          Помощь и поддержка
        </h1>
        <p className="mt-2 text-muted">
          Войди, чтобы написать нам: ответ придёт сюда и уведомлением, а
          переписка сохранится.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white"
        >
          Войти или зарегистрироваться
        </Link>
      </div>
    );
  }
  if (t) return <TicketView id={t} />;
  if (isNew) return <NewTicket />;
  return <Home />;
}

/* ---------- Мои обращения ---------- */

function Home() {
  const { tickets, ready, error } = useTickets("mine");
  // совет про предоплату — для гостей; хозяину он ни к чему
  const isHost = useRole() === "host";
  const [tab, setTab] = useState<"open" | "closed">("open");
  const open = tickets.filter((t) => t.status !== "closed");
  const closed = tickets.filter((t) => t.status === "closed");
  const list = tab === "open" ? open : closed;
  // нет открытых, но есть решённые — сразу показываем решённые
  useEffect(() => {
    if (ready && !open.length && closed.length) setTab("closed");
  }, [ready, open.length, closed.length]);

  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 md:px-8">
      <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#DDF1EE] via-[#EAF6F3] to-[#F8F1E3] p-5 shadow-soft md:p-7 dark:from-[#151838] dark:via-[#25215A] dark:to-[#3A2F78]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-white/45 ring-[18px] ring-white/30 dark:bg-[rgb(255_255_255/0.06)] dark:ring-[rgb(255_255_255/0.04)]"
        />
        <div className="relative flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-teal-text dark:text-[#9FE3D7]">
              Помощь и поддержка
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold leading-tight md:text-4xl">
              Чем помочь?
            </h1>
            <p className="mt-2 max-w-[420px] text-[15px] text-ink/75 dark:text-[rgb(255_255_255/0.8)]">
              Опиши вопрос — ответим в течение дня. Как только поддержка
              ответит, придёт уведомление.
            </p>
            <Link
              href="/support?new=1"
              className="btn-3d mt-5 hidden h-12 items-center gap-2 rounded-btn bg-coral px-6 font-semibold text-white md:inline-flex"
            >
              <Icon name="chat" size={20} />
              Написать в поддержку
            </Link>
          </div>
          <Kapi
            pose="phone"
            height={120}
            className="-mr-2 shrink-0 md:hidden"
          />
          <Kapi
            pose="phone"
            height={180}
            className="-mb-2 -mr-2 hidden shrink-0 md:block"
          />
        </div>
        <Link
          href="/support?new=1"
          className="btn-3d relative mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-coral font-semibold text-white md:hidden"
        >
          <Icon name="chat" size={20} />
          Написать в поддержку
        </Link>
      </section>

      {!isHost && (
      <div className="mt-4 flex items-start gap-3 rounded-card border border-line bg-white p-4 shadow-soft">
        <Kapi pose="verify" height={56} className="shrink-0" />
        <p className="text-sm">
          <b>Береги деньги.</b> Никогда не переводи предоплату до подтверждения
          брони и не уходи из чата Uplace по просьбе незнакомца.
        </p>
      </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">Мои обращения</h2>
        {tickets.length > 0 && (
          <div
            className="flex rounded-full bg-white p-1 shadow-soft"
            role="tablist"
            aria-label="Какие обращения показать"
          >
            {(
              [
                ["open", "Открытые", open.length],
                ["closed", "Решённые", closed.length],
              ] as const
            ).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${tab === id ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
              >
                {label}
                <span
                  className={`rounded-full px-1.5 text-xs ${tab === id ? "bg-white/20" : "bg-cream"}`}
                >
                  {n}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-card bg-coral-soft p-4 text-sm font-medium text-coral-text">
          {error}
        </p>
      )}

      {!ready ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-card bg-white/70"
            />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-card bg-white px-5 py-10 text-center shadow-soft">
          <Kapi pose="happy" height={130} />
          <p className="mt-3 font-display text-xl font-bold">
            {tickets.length
              ? "Открытых обращений нет"
              : "Обращений нет — значит, всё хорошо"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted">
            Если что-то пойдёт не так или появится идея — пиши, разберёмся
            вместе.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {list.map((t) => (
            <TicketCard key={t.id} t={t} />
          ))}
        </ul>
      )}
    </div>
  );
}

function TicketCard({ t }: { t: Ticket }) {
  const topic = topicOf(t.topic);
  const fresh = t.userUnread;
  return (
    <li>
      <Link
        href={`/support?t=${t.id}`}
        className={`group flex gap-3 rounded-card bg-white p-4 shadow-soft transition hover:-translate-y-0.5 md:gap-4 md:p-5 ${fresh ? "ring-2 ring-teal/60" : ""}`}
      >
        <TopicIcon topic={t.topic} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-xs text-muted">
            <span className="font-semibold">№ {t.no}</span>·
            <span className="truncate">{topic.label}</span>
            <span className="ml-auto shrink-0">{ago(t.updatedAt)}</span>
          </span>
          <span
            className={`mt-0.5 block truncate font-display text-lg ${fresh ? "font-bold" : "font-semibold"}`}
          >
            {t.subject}
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted">
            {t.lastFromStaff ? (
              <b className="font-semibold text-teal-text">Поддержка: </b>
            ) : (
              "Вы: "
            )}
            {t.lastPreview}
          </span>
          <span className="mt-2 flex items-center gap-2">
            <StatusPill status={t.status} labels={STATUS_USER} />
            {fresh && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-coral-text">
                <span className="h-2 w-2 rounded-full bg-coral" /> Новый ответ
              </span>
            )}
          </span>
        </span>
        <Icon name="chevron" size={18} />
      </Link>
    </li>
  );
}

/* ---------- Новое обращение ---------- */

const SUBJECT_HINT: Record<TicketTopic, string> = {
  booking: "Например: хозяин не отвечает на запрос",
  listing: "Например: объявление долго на проверке",
  payment: "Например: не начислились баллы",
  account: "Например: не приходит код для входа",
  bug: "Например: не открывается карта",
  complaint: "Например: просят предоплату до подтверждения",
  idea: "Например: добавить фильтр «можно с детьми»",
  other: "Коротко, о чём вопрос",
};

function NewTicket() {
  const sp = useSearchParams();
  const router = useRouter();
  const { profile } = useAuth();
  const { bookings, listings } = useApp();
  const me = profile?.id ?? "";
  const initialTopic = TOPICS.some((x) => x.id === sp.get("topic"))
    ? (sp.get("topic") as TicketTopic)
    : null;
  const [topic, setTopic] = useState<TicketTopic | null>(initialTopic);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [related, setRelated] = useState<string>(
    sp.get("booking")
      ? `b:${sp.get("booking")}`
      : sp.get("listing")
        ? `l:${sp.get("listing")}`
        : "",
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; no: number } | null>(null);

  // с чем связан вопрос: свои поездки и свои объявления
  const options = useMemo(() => {
    const trips = bookings
      .filter((b) => b.guestId === me)
      .slice(0, 12)
      .map((b) => ({
        value: `b:${b.id}`,
        label: `Поездка: ${getProperty(b.propertyId)?.title ?? b.listingTitle ?? "жильё"} · ${formatRange(b.checkIn, b.checkOut)}`,
      }));
    const own = listings.filter((l) => l.ownerId === me && l.status !== "deleted");
    // хозяину — брони его гостей: например, гость не приехал
    const ownIds = new Set(own.map((l) => l.id));
    const fromBooking = sp.get("booking");
    const guests = bookings
      .filter((b) => b.guestId !== me && (b.hostId ? b.hostId === me : ownIds.has(b.propertyId)))
      .sort((a, b) => Number(b.id === fromBooking) - Number(a.id === fromBooking))
      .slice(0, 12)
      .map((b) => ({
        value: `b:${b.id}`,
        label: `Бронь гостя ${b.guestName || ""}: ${getProperty(b.propertyId)?.title ?? b.listingTitle ?? "жильё"} · ${formatRange(b.checkIn, b.checkOut)}`,
      }));
    const mine = own
      .map((l) => ({
        value: `l:${l.id}`,
        label: `Моё объявление: ${l.title || "без названия"}`,
      }));
    const fromLink = sp.get("listing");
    const extra =
      fromLink && !mine.some((m) => m.value === `l:${fromLink}`)
        ? [
            {
              value: `l:${fromLink}`,
              label: `Объявление: ${getProperty(fromLink)?.title ?? fromLink}`,
            },
          ]
        : [];
    return [...extra, ...trips, ...guests, ...mine];
  }, [bookings, listings, me, sp]);

  const ok =
    topic &&
    subject.trim().length >= 3 &&
    (body.trim().length >= 5 || files.length > 0);

  const submit = async () => {
    if (!ok || busy || !topic) return;
    setBusy(true);
    setErr(null);
    try {
      const [kind, id] = related
        ? [related.slice(0, 1), related.slice(2)]
        : ["", ""];
      const booking =
        kind === "b" ? bookings.find((b) => b.id === id) : undefined;
      const res = await createTicket({
        me,
        name: profile?.full_name || "Пользователь",
        topic,
        subject,
        body,
        files,
        bookingId: booking?.id ?? null,
        listingId: kind === "l" ? id : (booking?.propertyId ?? null),
        meta: collectMeta(profile?.role, sp.get("from")),
      });
      setDone(res);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не получилось отправить");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-12 text-center">
        <Kapi pose="success" height={180} />
        <p className="mt-4 text-sm font-semibold text-teal-text">
          Обращение № {done.no}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">
          Готово, отправлено!
        </h1>
        <p className="mt-2 text-muted">
          Ответим в течение дня. Как только поддержка напишет — пришлю
          уведомление.
        </p>
        <button
          type="button"
          onClick={() => router.push(`/support?t=${done.id}`)}
          className="btn-3d mt-6 h-12 w-full rounded-btn bg-coral font-semibold text-white"
        >
          Открыть обращение
        </button>
        <Link
          href="/support"
          className="mt-3 text-sm font-semibold text-teal-text underline underline-offset-4"
        >
          Все обращения
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 md:px-8">
      <Link
        href="/support"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"
      >
        <Icon name="back" size={18} /> Поддержка
      </Link>
      <PageTitle icon="chat" tone="teal" className="mt-3">
        Новое обращение
      </PageTitle>

      <h2 className="mt-7 font-semibold">О чём вопрос?</h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {TOPICS.map((x) => {
          const on = topic === x.id;
          return (
            <button
              key={x.id}
              type="button"
              aria-pressed={on}
              onClick={() => setTopic(x.id)}
              className={`flex flex-col items-start gap-2 rounded-2xl border-2 bg-white p-3.5 text-left shadow-soft transition hover:-translate-y-0.5 ${on ? "border-teal" : "border-transparent"}`}
            >
              <TopicIcon topic={x.id} size="sm" />
              <span>
                <span className="block text-[15px] font-semibold leading-tight">
                  {x.label}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">
                  {x.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {topic && (
        <div className="mt-6 space-y-5 rounded-card bg-white p-5 shadow-soft md:p-6">
          <label className="block">
            <span className="font-semibold">Коротко о проблеме</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={140}
              placeholder={SUBJECT_HINT[topic]}
              className="mt-2 h-12 w-full rounded-xl border border-line bg-cream/40 px-4 outline-none transition focus:border-teal focus:bg-white"
            />
          </label>
          <label className="block">
            <span className="font-semibold">Расскажи подробнее</span>
            <span className="block text-xs text-muted">
              Какие были шаги, что должно было произойти и что получилось. Чем подробнее — тем
              быстрее поможем.
            </span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={5}
              maxLength={4000}
              className="mt-2 w-full resize-y rounded-xl border border-line bg-cream/40 px-4 py-3 outline-none transition focus:border-teal focus:bg-white"
            />
          </label>
          {options.length > 0 && (
            <label className="block">
              <span className="font-semibold">С чем связано</span>{" "}
              <span className="text-xs text-muted">— необязательно</span>
              <select
                value={related}
                onChange={(e) => setRelated(e.target.value)}
                className="mt-2 h-12 w-full rounded-xl border border-line bg-cream/40 px-3 outline-none focus:border-teal"
              >
                <option value="">Ни с чем конкретным</option>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div>
            <span className="font-semibold">Скриншоты</span>{" "}
            <span className="text-xs text-muted">— если есть</span>
            <div className="mt-2">
              <FilePicker files={files} onChange={setFiles} />
            </div>
          </div>
          <p className="flex gap-2 rounded-xl bg-cream p-3 text-xs text-muted">
            <span className="shrink-0">
              <Icon name="shield" size={16} />
            </span>
            Вместе с обращением поддержка увидит твою роль, устройство и браузер
            — так проще найти ошибку. Скриншоты видят только ты и поддержка.
          </p>
          {err && <p className="text-sm font-medium text-coral-text">{err}</p>}
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!ok || busy}
            className="btn-3d h-12 w-full rounded-btn bg-coral font-semibold text-white disabled:opacity-50 md:w-auto md:px-10"
          >
            {busy ? "Отправляем…" : "Отправить"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Переписка ---------- */

function TicketView({ id }: { id: string }) {
  const { profile } = useAuth();
  const me = profile?.id ?? "";
  const { tickets, ready } = useTickets("mine");
  const t = tickets.find((x) => x.id === id);
  const { messages, ready: msgReady } = useThread(t ? id : null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (t?.userUnread) void markTicketRead(t, "user");
  }, [t]);

  if (!ready) return <Skeleton />;
  if (!t) {
    // только что созданное обращение может догружаться — «не найдено» показываем после паузы
    return (
      <AfterPause>
        <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
          <Kapi pose="search" height={150} />
          <h1 className="mt-4 font-display text-2xl font-bold">
            Обращение не найдено
          </h1>
          <p className="mt-2 text-muted">
            Возможно, оно создано в другом аккаунте.
          </p>
          <Link
            href="/support"
            className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white"
          >
            Мои обращения
          </Link>
        </div>
      </AfterPause>
    );
  }

  const topic = topicOf(t.topic);
  const listing = t.listingId ? getProperty(t.listingId) : undefined;
  const act = async (fn: () => Promise<void>) => {
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не получилось");
    }
  };

  return (
    <div className="mx-auto max-w-[860px] px-4 pb-10 pt-6 md:px-8">
      <Link
        href="/support"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"
      >
        <Icon name="back" size={18} /> Мои обращения
      </Link>

      <header className="mt-3 flex items-start gap-3 rounded-card bg-white p-4 shadow-soft md:p-5">
        <TopicIcon topic={t.topic} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">
            <b>№ {t.no}</b> · {topic.label} ·{" "}
            {new Date(t.createdAt).toLocaleDateString("ru-RU", {
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1 className="mt-0.5 font-display text-xl font-bold leading-snug md:text-2xl">
            {t.subject}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusPill status={t.status} labels={STATUS_USER} />
            {listing && (
              <Link
                href={routes.property(listing.id)}
                className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold hover:underline"
              >
                <Icon name="home" size={13} /> {listing.title}
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="mt-4 min-h-[160px] rounded-card bg-cream/60 p-3 md:p-5">
        {!msgReady ? (
          <div className="h-24 animate-pulse rounded-2xl bg-white/70" />
        ) : (
          <Thread
            messages={messages}
            side="user"
            userName={profile?.full_name || "Вы"}
          />
        )}
        {t.status !== "closed" && !t.lastFromStaff && msgReady && (
          <p className="mt-4 text-center text-xs text-muted">
            Поддержка отвечает в течение дня — пришлю уведомление
          </p>
        )}
      </div>

      {t.status === "waiting" && (
        <div className="mt-4 flex flex-col items-center gap-3 rounded-card bg-white p-4 text-center shadow-soft md:flex-row md:text-left">
          <Kapi pose="waitlist" height={64} className="shrink-0" />
          <p className="flex-1 font-semibold">Вопрос решён?</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void act(() => updateTicket(t, { status: "closed" }))
              }
              className="btn-3d h-11 rounded-btn bg-coral px-5 font-semibold text-white"
            >
              Да, решён
            </button>
            <button
              type="button"
              onClick={() =>
                void act(async () => {
                  await updateTicket(t, { status: "progress" });
                  document
                    .querySelector<HTMLTextAreaElement>(
                      "#support-reply textarea",
                    )
                    ?.focus();
                })
              }
              className="btn-3d-light h-11 rounded-btn border border-line px-5 font-semibold"
            >
              Нет, есть вопросы
            </button>
          </div>
        </div>
      )}

      {t.status === "closed" && (
        <div className="mt-4 flex flex-col items-center rounded-card bg-white p-5 text-center shadow-soft">
          <Kapi pose="hooray" height={110} />
          <p className="mt-2 font-display text-xl font-bold">
            Ура, разобрались!
          </p>
          {t.rating || saved ? (
            <>
              <RateStars value={t.rating ?? rating} size={26} />
              <p className="mt-2 text-sm text-muted">
                Спасибо за оценку — она помогает нам отвечать лучше.
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">
                Оцени, как помогла поддержка
              </p>
              <div className="mt-3">
                <RateStars value={rating} onChange={setRating} />
              </div>
              {rating > 0 && (
                <>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder={
                      rating >= 4
                        ? "Что понравилось? (необязательно)"
                        : "Что можно сделать лучше? (необязательно)"
                    }
                    className="mt-3 w-full max-w-md resize-none rounded-xl border border-line bg-cream/40 px-4 py-3 text-sm outline-none focus:border-teal"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void act(async () => {
                        await updateTicket(t, { rating, comment });
                        setSaved(true);
                      })
                    }
                    className="btn-3d mt-3 h-11 rounded-btn bg-coral px-6 font-semibold text-white"
                  >
                    Отправить оценку
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {err && <p className="mt-3 text-sm font-medium text-coral-text">{err}</p>}

      <div id="support-reply" className="mt-4">
        {t.status === "closed" && (
          <p className="mb-2 text-center text-xs text-muted">
            Остался вопрос? Напиши — обращение откроется снова
          </p>
        )}
        <Composer
          placeholder="Ответ поддержке…"
          onSend={(body, files) => sendTicketMessage(t, me, body, files)}
        />
      </div>
    </div>
  );
}
