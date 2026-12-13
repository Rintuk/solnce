'use client';

import { PageTitle } from '@/components/PageTitle';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { formatRange, plural } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { ReviewCard, ReviewForm, ScoreBars, Stars, deadlineLabel } from '@/components/reviews/Reviews';
import { useAuth } from '@/lib/auth';
import { canWrite, formatRating, reviewOpen, scoreAverages, stayLabel, useMyReviews, useReviewTasks, type ReviewTask } from '@/lib/reviews';
import { routes } from '@/lib/routes';
import { AfterPause } from '@/components/AfterPause';

/** Отзывы: ждут моего отзыва, отзывы обо мне (с ответом), написанные мной */
export default function ReviewsPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <Reviews />
    </Suspense>
  );
}

function Reviews() {
  const sp = useSearchParams();
  const want = sp.get('b');
  const { signedIn, loading, profile } = useAuth();
  const { tasks, ready, submit } = useReviewTasks();
  const { aboutMe, written, reply, ready: myReady, reload: reloadMine } = useMyReviews();
  const [openId, setOpenId] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const host = profile?.role === 'host';

  const todo = tasks.filter(canWrite);
  useEffect(() => {
    if (want && todo.some((t) => t.booking_id === want)) {
      setOpenId(want);
      setTimeout(() => document.getElementById(`t-${want}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, ready]);

  const avg = aboutMe.length ? aboutMe.reduce((s, r) => s + r.rating, 0) / aboutMe.length : 0;
  const bars = useMemo(() => scoreAverages(aboutMe, host ? 'guest' : 'host'), [aboutMe, host]);
  const taskFor = (bookingId: string | null) => tasks.find((t) => t.booking_id === bookingId);

  if (loading) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  if (!signedIn)
    return (
      <Shell>
        <Empty title="Отзывы хранятся в аккаунте" text="Войди — и здесь появятся поездки, о которых можно оставить отзыв, и отзывы о тебе.">
          <Link href="/login?next=/reviews" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
            Войти
          </Link>
        </Empty>
      </Shell>
    );

  return (
    <Shell>
      {sent && (
        <p className="mt-5 flex items-center gap-2 rounded-card bg-teal-soft px-4 py-3 text-sm font-semibold text-teal-text" role="status">
          <Icon name="check" size={18} /> Спасибо! Отзыв отправлен.
        </p>
      )}

      {/* Ждут отзыва */}
      <section className="mt-6">
        <h2 className="font-display text-xl font-bold">Ждут {host ? 'вашего' : 'твоего'} отзыва {todo.length > 0 && <span className="text-muted">({todo.length})</span>}</h2>
        {!ready ? (
          <div className="mt-3 h-24 animate-pulse rounded-card bg-white/60" />
        ) : todo.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {host ? 'Оценить гостя можно после выезда — в течение 14 дней.' : 'Оставить отзыв можно после выезда — в течение 14 дней. Мы напомним.'}
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {todo.map((t) => (
              <TaskCard
                key={t.booking_id}
                t={t}
                open={openId === t.booking_id}
                onOpen={() => setOpenId(openId === t.booking_id ? null : t.booking_id)}
                onSubmit={async (v) => {
                  const res = await submit(t, v);
                  if (!res.error) {
                    setOpenId(null);
                    setSent(t.booking_id);
                    void reloadMine();
                  }
                  return res;
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Отзывы гостей о хозяине; отзывы о гостях сам гость не видит */}
      {host ? (
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold">Отзывы гостей о вас</h2>
        {myReady && aboutMe.length > 0 && (
          <div className="mt-3 rounded-card bg-white p-5 shadow-soft">
            <p className="flex items-center gap-3">
              <span className="font-display text-4xl font-bold tabular-nums">{formatRating(avg, host ? 2 : 1)}</span>
              <span>
                <Stars value={avg} />
                <span className="block text-sm text-muted">
                  {aboutMe.length} {plural(aboutMe.length, ['отзыв', 'отзыва', 'отзывов'])}
                </span>
              </span>
            </p>
            {bars.length > 0 && (
              <div className="mt-4">
                <ScoreBars items={bars} />
              </div>
            )}
          </div>
        )}
        {myReady && aboutMe.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {host
              ? 'Пока отзывов нет. Они появятся на странице объекта — гости видят рейтинг в поиске.'
              : 'Пока отзывов нет. Хозяева видят рейтинг гостя в запросе на бронь — хорошие отзывы помогают договориться.'}
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {aboutMe.map((r) => (
              <ReviewCard key={r.id} r={r} canReply onReply={(text) => reply(r.id, text)} replyAuthor={host ? 'Ваш ответ' : 'Твой ответ'} />
            ))}
          </ul>
        )}
      </section>
      ) : (
        <p className="mt-10 rounded-card bg-white px-5 py-4 text-sm text-muted shadow-soft">
          Хозяева тоже оценивают гостей. Эти отзывы видят только другие хозяева — так оценки честнее.
        </p>
      )}

      {/* Мои отзывы */}
      {written.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-bold">Написанные {host ? 'вами' : 'тобой'}</h2>
          <ul className="mt-4 space-y-3">
            {written.map((r) => {
              const t = taskFor(r.booking_id);
              const open = reviewOpen(r);
              return (
                <li key={r.id} className="rounded-card bg-white p-4 shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {r.direction === 'guest' ? (
                        r.listing_id ? (
                          <Link href={routes.property(r.listing_id)} className="hover:underline">
                            {t?.listing_title ?? 'Жильё'}
                          </Link>
                        ) : (
                          'Жильё'
                        )
                      ) : (
                        `Гость: ${t?.other_name ?? 'гость'}`
                      )}
                      <span className="ml-2 text-xs font-normal text-muted">{stayLabel(r.stay_month)}</span>
                    </p>
                    <Stars value={r.rating} size={14} />
                  </div>
                  {r.text && <p className="mt-2 text-sm text-ink/90">{r.text}</p>}
                  <p className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${open ? 'bg-teal-soft text-teal-text' : 'bg-sand-soft text-ink'}`}>
                    {open
                      ? '✓ Опубликован'
                      : `Откроется, когда ${t?.other_name ?? 'вторая сторона'} напишет свой, или ${new Date(r.window_ends).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`}
                  </p>
                  {r.reply && <p className="mt-2 rounded-btn bg-cream px-3 py-2 text-sm">Ответ: {r.reply}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function TaskCard({ t, open, onOpen, onSubmit }: { t: ReviewTask; open: boolean; onOpen: () => void; onSubmit: Parameters<typeof ReviewForm>[0]['onSubmit'] }) {
  const guest = t.side === 'guest';
  return (
    <li id={`t-${t.booking_id}`} className="scroll-mt-24 rounded-card bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold">{guest ? (t.listing_title ?? 'Жильё') : `Гость: ${t.other_name}`}</p>
          <p className="text-sm text-muted">
            {guest ? `Хозяин — ${t.other_name}` : (t.listing_title ?? 'Объект')} · {formatRange(t.check_in, t.check_out)}
          </p>
          <p className="mt-1 flex flex-wrap gap-1.5">
            {!t.test && <span className="rounded-full bg-sand-soft px-2.5 py-0.5 text-xs font-semibold">{deadlineLabel(t)}</span>}
            {t.test && <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">тестовая бронь</span>}
            {t.theirs_written && !guest && (
              <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-text">
                Гость уже оставил отзыв
              </span>
            )}
          </p>
        </div>
        {!open && (
          <button type="button" onClick={onOpen} className="btn-3d flex h-11 items-center gap-2 rounded-btn bg-coral px-5 text-sm font-semibold text-white">
            <Icon name="star" size={17} filled />
            {guest ? 'Оценить поездку' : 'Оценить гостя'}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-5 border-t border-line pt-5">
          <ReviewForm task={t} onSubmit={onSubmit} onCancel={onOpen} />
        </div>
      )}
    </li>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[900px] px-4 py-6 md:px-8">
      <PageTitle icon="star" tone="sand">Отзывы</PageTitle>
      {children}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <AfterPause ms={700}>
      <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
        <Kapi pose="happy" height={140} className="h-[140px] w-auto" />
        <p className="mt-4 font-display text-2xl font-bold">{title}</p>
        <p className="mt-2 max-w-sm text-muted">{text}</p>
        {children}
      </div>
    </AfterPause>
  );
}
