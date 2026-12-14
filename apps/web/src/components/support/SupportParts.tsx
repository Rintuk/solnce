'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icon } from '@/components/Icon';
import { IconBubble } from '@/components/PageTitle';
import { LogoMark } from '@/components/Logo';
import { FILES_MAX, fileUrl, topicOf, type TicketMessage, type TicketStatus, type TicketTopic } from '@/lib/support';

/** Плашка статуса */
export function StatusPill({ status, labels }: { status: TicketStatus; labels: Record<TicketStatus, { text: string; cls: string }> }) {
  const s = labels[status];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}

/** Значок темы */
export function TopicIcon({ topic, size = 'md' }: { topic: TicketTopic; size?: 'sm' | 'md' | 'lg' }) {
  const t = topicOf(topic);
  return <IconBubble icon={t.icon} tone={t.tone} size={size} />;
}

/** Скриншот из закрытого хранилища: ссылку получаем на час */
function Shot({ path, onOpen, className = '' }: { path: string; onOpen: (url: string) => void; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void fileUrl(path).then((u) => alive && (u ? setUrl(u) : setFailed(true)));
    return () => {
      alive = false;
    };
  }, [path]);
  if (failed) return <span className={`flex items-center justify-center rounded-xl bg-line text-[11px] text-muted ${className}`}>Нет фото</span>;
  if (!url) return <span className={`animate-pulse rounded-xl bg-line ${className}`} />;
  return (
    <button type="button" onClick={() => onOpen(url)} className={`overflow-hidden rounded-xl ring-1 ring-black/5 ${className}`} aria-label="Открыть скриншот">
      <img src={url} alt="" className="h-full w-full object-cover" />
    </button>
  );
}

/** Просмотр скриншота на весь экран */
function Lightbox({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Скриншот" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
      <button type="button" onClick={onClose} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur" aria-label="Закрыть">
        <Icon name="close" size={22} />
      </button>
    </div>
  );
}

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const t = new Date();
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, t)) return 'Сегодня';
  const y = new Date(t);
  y.setDate(t.getDate() - 1);
  if (same(d, y)) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
};
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

/**
 * Переписка. side — кто смотрит: 'user' (свои справа, поддержка слева) или 'staff' (наоборот, видны заметки).
 */
export function Thread({
  messages,
  side,
  userName,
  container,
}: {
  messages: TicketMessage[];
  side: 'user' | 'staff';
  userName: string;
  /** Прокручиваемый блок переписки; без него — прокручиваем страницу вниз */
  container?: RefObject<HTMLElement | null>;
}) {
  const [open, setOpen] = useState<string | null>(null);
  useLayoutEffect(() => {
    const c = container?.current;
    if (c) c.scrollTop = c.scrollHeight;
    else window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [messages.length, container]);

  return (
    <div className="flex flex-col gap-1.5">
      {messages.filter((m) => side === 'staff' || !m.internal).map((m, i, list) => {
        const prev = list[i - 1];
        const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
        const own = side === 'user' ? !m.fromStaff : m.fromStaff;
        const firstOfGroup = newDay || !prev || prev.fromStaff !== m.fromStaff || prev.internal !== m.internal;
        return (
          <Fragment key={m.id}>
            {newDay && (
              <p className="my-3 text-center">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-muted shadow-sm">{dayLabel(m.createdAt)}</span>
              </p>
            )}
            {m.internal && side === 'staff' ? (
              <div className="mx-auto my-1 w-full max-w-[560px] rounded-2xl border border-dashed border-[#D9B44A] bg-[#FFF7DC] px-4 py-2.5 text-[#5C4A12] dark:border-[#8A7330] dark:bg-[#2B2614] dark:text-[#EBD9A0]">
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">Заметка · видит только поддержка</p>
                {m.body && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{m.body}</p>}
                <Files files={m.files} onOpen={setOpen} />
                <p className="mt-1 text-right text-[11px] opacity-60">{timeOf(m.createdAt)}</p>
              </div>
            ) : (
              <div className={`flex items-end gap-2 ${own ? 'justify-end' : 'justify-start'} ${firstOfGroup ? 'mt-2' : ''}`}>
                {!own && (
                  <span className="mb-0.5 w-8 shrink-0">
                    {firstOfGroup &&
                      (m.fromStaff ? (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm">
                          <LogoMark size={22} />
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sand-soft text-sm font-bold">{(userName || '?').slice(0, 1).toUpperCase()}</span>
                      ))}
                  </span>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 md:max-w-[70%] ${
                    own ? 'rounded-br-md bg-bubble text-ink' : 'rounded-bl-md bg-white shadow-sm'
                  }`}
                >
                  {firstOfGroup && !own && <p className="mb-0.5 text-xs font-bold text-teal-text">{m.fromStaff ? 'Поддержка Uplace' : userName}</p>}
                  {m.body && <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.body}</p>}
                  <Files files={m.files} onOpen={setOpen} />
                  <p className="mt-0.5 text-right text-[11px] text-muted">{timeOf(m.createdAt)}</p>
                </div>
              </div>
            )}
          </Fragment>
        );
      })}
      {open && <Lightbox url={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Files({ files, onOpen }: { files: string[]; onOpen: (u: string) => void }) {
  if (!files.length) return null;
  return (
    <div className={`mt-1.5 grid gap-1.5 ${files.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
      {files.map((f) => (
        <Shot key={f} path={f} onOpen={onOpen} className={files.length === 1 ? 'h-44 w-60 max-w-full' : 'h-28 w-full'} />
      ))}
    </div>
  );
}

/** Выбор скриншотов с превью */
export function FilePicker({ files, onChange, max = FILES_MAX }: { files: File[]; onChange: (f: File[]) => void; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {previews.map((u, i) => (
        <span key={u} className="relative h-16 w-16 overflow-hidden rounded-xl ring-1 ring-line">
          <img src={u} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(files.filter((_, j) => j !== i))}
            className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
            aria-label="Убрать скриншот"
          >
            <Icon name="close" size={14} />
          </button>
        </span>
      ))}
      {files.length < max && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex h-16 items-center gap-2 rounded-xl border border-dashed border-line px-4 text-sm font-semibold text-muted transition hover:border-ink hover:text-ink"
        >
          <Icon name="clip" size={18} />
          {files.length ? 'Ещё фото' : `Скриншот, до ${max}`}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const picked = [...(e.target.files ?? [])].filter((f) => f.type.startsWith('image/'));
          onChange([...files, ...picked].slice(0, max));
          e.target.value = '';
        }}
      />
    </div>
  );
}

/**
 * Поле ответа: текст растёт по мере набора, скрепка — скриншоты, Ctrl/⌘+Enter — отправить.
 * tools — дополнительная строка над полем (шаблоны и заметка в админке).
 */
export function Composer({
  onSend,
  placeholder = 'Напишите сообщение…',
  tools,
  tone = 'normal',
  draft,
  onDraft,
}: {
  onSend: (body: string, files: File[]) => Promise<void>;
  placeholder?: string;
  tools?: ReactNode;
  tone?: 'normal' | 'note';
  draft?: string;
  onDraft?: (v: string) => void;
}) {
  const [own, setOwn] = useState('');
  const text = draft ?? own;
  const setText = onDraft ?? setOwn;
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setThumbs(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  useLayoutEffect(() => {
    const a = area.current;
    if (!a) return;
    a.style.height = 'auto';
    a.style.height = `${Math.min(a.scrollHeight, 180)}px`;
  }, [text]);

  const ready = (text.trim().length > 0 || files.length > 0) && !busy;
  const send = async () => {
    if (!ready) return;
    setBusy(true);
    setErr(null);
    try {
      await onSend(text, files);
      setText('');
      setFiles([]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не получилось отправить');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-[22px] border p-2 shadow-soft transition ${tone === 'note' ? 'border-[#D9B44A] bg-[#FFF7DC] dark:border-[#8A7330] dark:bg-[#2B2614]' : 'border-line bg-white'}`}>
      {tools}
      {thumbs.length > 0 && (
        <div className="flex gap-2 px-1 pb-2 pt-1">
          {thumbs.map((u, i) => (
            <span key={u} className="relative h-14 w-14 overflow-hidden rounded-xl ring-1 ring-line">
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white" aria-label="Убрать">
                <Icon name="close" size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5">
        <button
          type="button"
          onClick={() => pick.current?.click()}
          disabled={files.length >= FILES_MAX}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-cream hover:text-ink disabled:opacity-40"
          aria-label="Приложить скриншот"
        >
          <Icon name="clip" size={20} />
        </button>
        <textarea
          ref={area}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={placeholder}
          maxLength={4000}
          aria-label={placeholder}
          className="min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] leading-snug outline-none placeholder:text-muted"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={!ready}
          className="btn-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-white transition disabled:opacity-40 disabled:shadow-none"
          aria-label="Отправить"
        >
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="send" size={18} />}
        </button>
      </div>
      <input
        ref={pick}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          setFiles([...files, ...[...(e.target.files ?? [])].filter((f) => f.type.startsWith('image/'))].slice(0, FILES_MAX));
          e.target.value = '';
        }}
      />
      {err && <p className="px-3 pb-1 pt-1.5 text-sm font-medium text-coral-text">{err}</p>}
    </div>
  );
}

/** Звёзды оценки (кнопками) */
export function RateStars({ value, onChange, size = 34 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)} role={onChange ? 'radiogroup' : undefined} aria-label="Оценка">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onMouseEnter={() => onChange && setHover(n)}
          onClick={() => onChange?.(n)}
          role={onChange ? 'radio' : undefined}
          aria-checked={onChange ? value === n : undefined}
          aria-label={`${n} из 5`}
          className={`transition ${onChange ? 'hover:scale-110' : ''} ${n <= shown ? 'text-[#F4B63F]' : 'text-line'}`}
        >
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9z" />
          </svg>
        </button>
      ))}
    </div>
  );
}
