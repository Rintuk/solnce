'use client';

import { useState } from 'react';
import { plural } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import {
  RATING_WORDS,
  SCORE_ITEMS,
  TEXT_MAX,
  daysLeft,
  fetchGuestReviews,
  formatRating,
  stayLabel,
  type GuestRating,
  type ReviewInput,
  type ReviewRow,
  type ReviewTask,
} from '@/lib/reviews';

const GOLD = 'text-[#E8A33D]';

/** Звёзды для показа оценки */
export function Stars({ value, size = 16, className = '' }: { value: number; size?: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${formatRating(value, 1)} из 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={size} filled={n <= full} className={n <= full ? GOLD : 'text-line'} />
      ))}
    </span>
  );
}

/** Выбор оценки звёздами (крупные кнопки — удобно пальцем) */
export function StarInput({ value, onChange, size = 34, label }: { value: number; onChange: (n: number) => void; size?: number; label: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} из 5 — ${RATING_WORDS[n]}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          className="flex items-center justify-center rounded-full transition-transform active:scale-90"
          style={{ width: size + 10, height: size + 10 }}
        >
          <Icon name="star" size={size} filled={n <= shown} className={n <= shown ? GOLD : 'text-line'} />
        </button>
      ))}
    </div>
  );
}

/** Форма отзыва о поездке: общая оценка, по пунктам (по желанию) и текст */
export function ReviewForm({ task, onSubmit, onCancel }: { task: ReviewTask; onSubmit: (v: ReviewInput) => Promise<{ error?: string }>; onCancel?: () => void }) {
  const guest = task.side === 'guest';
  const [rating, setRating] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    if (!rating) return setError(guest ? 'Поставь общую оценку — от 1 до 5 звёзд' : 'Поставьте общую оценку — от 1 до 5 звёзд');
    setBusy(true);
    setError('');
    const res = await onSubmit({ rating, scores, text });
    setBusy(false);
    if (res.error) setError(res.error);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="font-semibold">{guest ? 'Как тебе поездка в целом?' : 'Как вам гость в целом?'}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3">
          <StarInput value={rating} onChange={setRating} label="Общая оценка" />
          <span className="min-w-[90px] text-sm font-semibold text-muted">{RATING_WORDS[rating]}</span>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold">
          Подробнее <span className="font-normal text-muted">— по желанию</span>
        </p>
        <ul className="mt-2 divide-y divide-line rounded-btn border border-line">
          {SCORE_ITEMS[task.side].map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-1.5">
              <span className="text-sm">{s.label}</span>
              <StarInput value={scores[s.id] ?? 0} onChange={(n) => setScores((x) => ({ ...x, [s.id]: n }))} size={22} label={s.label} />
            </li>
          ))}
        </ul>
      </div>

      <label className="block">
        <span className="text-sm font-semibold">{guest ? 'Расскажи другим гостям' : 'Отзыв о госте'}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, TEXT_MAX))}
          rows={4}
          placeholder={guest ? 'Что понравилось? Что стоит знать тем, кто поедет после тебя?' : 'Как гость общался, соблюдал ли правила, оставил ли порядок? Отзыв увидят другие хозяева.'}
          className="mt-1.5 w-full resize-y rounded-btn border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-teal"
        />
        <span className="mt-0.5 block text-right text-xs text-muted">
          {text.length} / {TEXT_MAX}
        </span>
      </label>

      <p className="rounded-btn bg-teal-soft/60 px-3 py-2 text-xs text-ink/80">
        {task.test
          ? 'Тестовая бронь примера: отзыв сохранится только в этом браузере.'
          : task.theirs_written
            ? `${task.other_name} уже оставил(а) отзыв — после ${guest ? 'твоего' : 'вашего'} откроются оба.`
            : `Отзыв откроется, когда ${task.other_name} тоже напишет свой, или через 14 дней после выезда. Изменить его потом нельзя.`}
      </p>

      {error && <p className="rounded-btn bg-coral-soft px-3 py-2 text-sm font-medium text-coral-text">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={send} disabled={busy} className="btn-3d flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-coral px-6 font-semibold text-white disabled:opacity-60">
          <Icon name="send" size={18} />
          {busy ? 'Отправляем…' : 'Отправить отзыв'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-3d-light h-12 rounded-btn border border-line bg-white px-5 font-semibold">
            Позже
          </button>
        )}
      </div>
    </div>
  );
}

/** Карточка отзыва; canReply — тот, о ком отзыв, может ответить один раз */
export function ReviewCard({ r, canReply, onReply, replyAuthor = 'Ответ хозяина' }: { r: ReviewRow; canReply?: boolean; onReply?: (text: string) => Promise<{ error?: string }>; replyAuthor?: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = r.author_name || (r.direction === 'guest' ? 'Гость' : 'Хозяин');

  const send = async () => {
    if (!onReply || !text.trim()) return;
    setBusy(true);
    const res = await onReply(text);
    setBusy(false);
    if (res.error) setError(res.error);
    else setOpen(false);
  };

  return (
    <li className="rounded-card bg-white p-5 shadow-soft">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand font-display text-lg font-bold">{name[0]?.toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-xs text-muted">{stayLabel(r.stay_month ?? r.created_at)}</p>
        </div>
        <Stars value={r.rating} size={14} />
      </div>
      {r.text && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{r.text}</p>}
      {r.reply && (
        <div className="mt-3 rounded-btn bg-cream px-3 py-2">
          <p className="text-xs font-semibold text-muted">{replyAuthor}</p>
          <p className="mt-0.5 whitespace-pre-line text-sm">{r.reply}</p>
        </div>
      )}
      {canReply && !r.reply && onReply && !open && (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-text">
          <Icon name="chat" size={16} /> Ответить на отзыв
        </button>
      )}
      {open && (
        <div className="mt-3 space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, TEXT_MAX))}
            rows={3}
            placeholder="Ответ увидят все, кто читает отзыв. Ответить можно один раз."
            className="w-full resize-y rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal"
          />
          {error && <p className="text-sm text-coral-text">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={send} disabled={busy || !text.trim()} className="btn-3d-teal h-10 rounded-btn bg-teal-text px-4 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? 'Отправляем…' : 'Ответить'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-3d-light h-10 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
              Отмена
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Средние оценки по пунктам — полосками */
export function ScoreBars({ items }: { items: { id: string; label: string; value: number }[] }) {
  if (!items.length) return null;
  return (
    <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
      {items.map((s) => (
        <li key={s.id} className="flex items-center gap-3 text-sm">
          <span className="w-40 shrink-0">{s.label}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-ink" style={{ width: `${(s.value / 5) * 100}%` }} />
          </span>
          <span className="w-8 text-right font-semibold tabular-nums">{formatRating(s.value, 1)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Рейтинг гостя на карточке запроса; по нажатию — отзывы других хозяев */
export function GuestRatingBadge({ guestId, rating }: { guestId?: string; rating?: GuestRating }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ReviewRow[] | null>(null);
  if (!rating?.count) return <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-muted">Новый гость · отзывов нет</span>;
  const toggle = async () => {
    setOpen((o) => !o);
    if (!list && guestId) setList(await fetchGuestReviews(guestId));
  };
  return (
    <span className="inline-block">
      <button type="button" onClick={toggle} aria-expanded={open} className="inline-flex items-center gap-1 rounded-full bg-sand-soft px-2 py-0.5 text-xs font-semibold hover:bg-sand">
        <Icon name="star" size={13} filled className={GOLD} />
        {formatRating(rating.rating, 1)} · {rating.count} {plural(rating.count, ['отзыв', 'отзыва', 'отзывов'])} хозяев
        <Icon name="down" size={12} className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <ul className="mt-2 space-y-2">
          {list === null ? (
            <li className="text-xs text-muted">Загружаем…</li>
          ) : (
            list.map((r) => (
              <li key={r.id} className="rounded-btn bg-white px-3 py-2 text-sm shadow-soft">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {r.author_name || 'Хозяин'} · {stayLabel(r.stay_month)}
                  </span>
                  <Stars value={r.rating} size={12} />
                </div>
                {r.text && <p className="mt-1">{r.text}</p>}
                {r.reply && <p className="mt-1 text-xs text-muted">Ответ гостя: {r.reply}</p>}
              </li>
            ))
          )}
        </ul>
      )}
    </span>
  );
}

/** Строка «осталось N дней» для поездки */
export function deadlineLabel(t: ReviewTask): string {
  const n = daysLeft(t);
  return n === 0 ? 'последний день' : `осталось ${n} ${plural(n, ['день', 'дня', 'дней'])}`;
}
