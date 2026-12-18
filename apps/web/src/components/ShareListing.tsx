'use client';

import qrcode from 'qrcode-generator';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Property } from '@solnce/types';
import { formatPrice, hasRooms } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { QrCode } from '@/components/coupons/QrCode';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

/**
 * «Поделиться объявлением»: ссылка, QR-код, отправка в мессенджеры,
 * показ QR на весь экран (навести камеру с другого телефона), картинка-карточка и печать.
 * Ссылки ведут на боевой адрес; у QR и мессенджеров — метка источника для статистики.
 */

const linkOf = (id: string, source?: string) => `${BRAND.siteUrl}/property/?id=${encodeURIComponent(id)}${source ? `&utm_source=${source}` : ''}`;
const shortOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/&utm_source=.*$/, '');

const priceOf = (p: Property) => (p.pricePerNight ? `${hasRooms(p) ? 'от ' : ''}${formatPrice(p.pricePerNight)} / сутки` : '');
const placeOf = (p: Property) => p.city || '';

export function ShareListing({ property: p, onClose }: { property: Property; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<'png' | 'print' | null>(null);
  const [printSrc, setPrintSrc] = useState<string | null>(null);
  const link = linkOf(p.id);
  const qrLink = linkOf(p.id, 'qr');
  const text = `${p.title}${placeOf(p) ? ` — ${placeOf(p)}` : ''}`;
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (show ? setShow(false) : onClose());
    window.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, show]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const t = document.createElement('textarea');
      t.value = link;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = async () => {
    setBusy('png');
    try {
      const url = await drawCard(p, qrLink);
      const a = document.createElement('a');
      a.href = url;
      a.download = `uplace-${p.id}.png`;
      a.click();
    } finally {
      setBusy(null);
    }
  };

  const print = async () => {
    setBusy('print');
    try {
      setPrintSrc(await drawCard(p, qrLink));
    } finally {
      setBusy(null);
    }
  };

  // печать: на бумагу идёт только карточка; после — убираем
  useEffect(() => {
    if (!printSrc) return;
    document.body.classList.add('printing-card');
    const done = () => {
      document.body.classList.remove('printing-card');
      setPrintSrc(null);
    };
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 150);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('printing-card');
    };
  }, [printSrc]);

  const actions: { key: string; label: string; icon: React.ReactNode; onClick?: () => void; href?: string; hidden?: boolean }[] = [
    { key: 'send', label: 'Отправить', icon: <Icon name="send" size={22} />, hidden: !canShare, onClick: () => void navigator.share({ title: p.title, text, url: link }).catch(() => undefined) },
    { key: 'wa', label: 'WhatsApp', icon: <WaIcon />, href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${linkOf(p.id, 'whatsapp')}`)}` },
    { key: 'tg', label: 'Telegram', icon: <TgIcon />, href: `https://t.me/share/url?url=${encodeURIComponent(linkOf(p.id, 'telegram'))}&text=${encodeURIComponent(text)}` },
    { key: 'show', label: 'Показать QR', icon: <Icon name="smartphone" size={22} />, onClick: () => setShow(true) },
    { key: 'png', label: busy === 'png' ? 'Готовим…' : 'Скачать', icon: <Icon name="download" size={22} />, onClick: () => void download() },
    { key: 'print', label: busy === 'print' ? 'Готовим…' : 'Распечатать', icon: <PrintIcon />, onClick: () => void print() },
  ];

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 flex animate-[fade-in_.2s_ease-out] items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-title"
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92dvh] w-full animate-[sheet-up_.32s_cubic-bezier(.2,.9,.3,1.1)] overflow-y-auto rounded-t-[28px] bg-cream px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none sm:max-w-md sm:rounded-[28px] sm:p-6"
        >
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />
          <div className="flex items-start gap-3">
            <h2 id="share-title" className="min-w-0 flex-1 font-display text-2xl font-bold">
              Поделиться объявлением
            </h2>
            <button type="button" onClick={onClose} aria-label="Закрыть" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-white p-2.5 shadow-soft">
            <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={4} className="h-16 w-20 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{p.title}</p>
              <p className="truncate text-sm text-muted">{[placeOf(p), priceOf(p)].filter(Boolean).join(' · ')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShow(true)}
            className="mx-auto mt-4 flex flex-col items-center rounded-[24px] bg-white p-4 shadow-soft transition hover:-translate-y-0.5"
            aria-label="Показать QR-код на весь экран"
          >
            <QrCode value={qrLink} size={196} label={`QR-код объявления «${p.title}»`} />
            <span className="mt-2 text-sm text-muted">Наведите камеру — откроется объявление</span>
          </button>

          <div className="mt-4 flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-soft">
            <span className="min-w-0 flex-1 truncate text-sm" title={link}>
              {shortOf(link)}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              className={`btn-3d flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white ${copied ? 'bg-teal-text' : 'bg-teal'}`}
            >
              <Icon name={copied ? 'check' : 'copy'} size={16} />
              {copied ? 'Скопировано' : 'Скопировать'}
            </button>
          </div>

          <ul className="mt-4 grid grid-cols-3 gap-2">
            {actions
              .filter((a) => !a.hidden)
              .map((a) => {
                const cls = 'flex h-[84px] w-full flex-col items-center justify-center gap-1.5 rounded-[18px] bg-white text-sm font-semibold shadow-soft transition hover:-translate-y-0.5 disabled:opacity-60';
                return (
                  <li key={a.key}>
                    {a.href ? (
                      <a href={a.href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {a.icon}
                        {a.label}
                      </a>
                    ) : (
                      <button type="button" onClick={a.onClick} disabled={busy !== null && (a.key === 'png' || a.key === 'print')} className={cls}>
                        {a.icon}
                        {a.label}
                      </button>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      </div>

      {show && <ShowQr title={p.title} place={placeOf(p)} link={qrLink} onClose={() => setShow(false)} />}

      {printSrc && (
        <div className="share-print" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={printSrc} alt="" />
        </div>
      )}
    </>,
    document.body,
  );
}

/** QR на весь экран: белый фон, крупно — чтобы считали с другого телефона. Экран не гаснет, пока открыт */
function ShowQr({ title, place, link, onClose }: { title: string; place: string; link: string; onClose: () => void }) {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request('screen')
      .then((l) => (lock = l))
      .catch(() => undefined);
    return () => void lock?.release().catch(() => undefined);
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label="QR-код объявления" className="fixed inset-0 z-[60] flex animate-[fade-in_.2s_ease-out] flex-col items-center justify-center gap-5 bg-[#FFFFFF] p-6 text-[#0A2F35]" onClick={onClose}>
      <button type="button" onClick={onClose} aria-label="Закрыть" className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full bg-[#F1ECE2]">
        <Icon name="close" size={20} />
      </button>
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset('/logo-mark.svg')} alt="" width={36} height={36} />
        <span className="font-brand text-2xl font-bold">Uplace</span>
      </div>
      <div className="w-full max-w-[min(86vw,62vh)]">
        <QrCodeFluid value={link} />
      </div>
      <div className="max-w-md text-center">
        <p className="font-display text-xl font-bold leading-snug">{title}</p>
        {place && <p className="mt-1 text-[#4A5B5E]">{place}</p>}
        <p className="mt-3 text-sm text-[#4A5B5E]">Наведите камеру телефона на код</p>
      </div>
    </div>
  );
}

/** QR во всю ширину контейнера */
function QrCodeFluid({ value }: { value: string }) {
  const { n, d } = qrPath(value);
  return (
    <svg role="img" aria-label="QR-код" viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" className="block h-auto w-full">
      <rect width={n} height={n} fill="#FFFFFF" />
      <path d={d} fill="#0A2F35" />
    </svg>
  );
}

function qrMatrix(value: string) {
  const qr = qrcode(0, 'M');
  qr.addData(value);
  qr.make();
  return qr;
}

function qrPath(value: string) {
  const qr = qrMatrix(value);
  const count = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return { n: count + 4, d };
}

/* ---------- Картинка-карточка 1080×1440 (3:4): для сторис, мессенджеров и печати ---------- */

const loadImg = (src: string, cors = false) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const i = new Image();
    if (cors) i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });

function fontVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

/** Перенос текста по словам; не больше maxLines строк, лишнее — многоточием */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= width || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

async function drawCard(p: Property, link: string): Promise<string> {
  await document.fonts?.ready;
  const W = 1080;
  const H = 1440;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const sans = fontVar('--font-inter', 'system-ui, sans-serif');
  const serif = fontVar('--font-lora', 'Georgia, serif');
  const brand = fontVar('--font-outfit', sans);
  const ink = '#0A2F35';
  const muted = '#4A5B5E';

  // фон
  ctx.fillStyle = '#FBF6EC';
  ctx.fillRect(0, 0, W, H);

  // шапка: знак и название
  const mark = await loadImg(asset('/logo-mark.svg'));
  if (mark) ctx.drawImage(mark, 72, 64, 72, 72 * (mark.height / mark.width || 1));
  ctx.fillStyle = ink;
  ctx.font = `700 52px ${brand}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Uplace', 160, 100);
  ctx.font = `500 30px ${sans}`;
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.fillText('аренда жилья в Кыргызстане', W - 72, 100);
  ctx.textAlign = 'left';

  // фото объявления (если отдаётся без ограничений — иначе мягкая заливка)
  const top = 176;
  const ph = 520;
  roundRect(ctx, 72, top, W - 144, ph, 40);
  ctx.save();
  ctx.clip();
  const src = p.images?.[0];
  const img = src ? await loadImg(src, !src.startsWith('data:') && !src.startsWith('/')) : null;
  if (img) {
    const s = Math.max((W - 144) / img.width, ph / img.height);
    const iw = img.width * s;
    const ih = img.height * s;
    ctx.drawImage(img, 72 + (W - 144 - iw) / 2, top + (ph - ih) / 2, iw, ih);
  } else {
    const g = ctx.createLinearGradient(0, top, 0, top + ph);
    g.addColorStop(0, '#BFE3E0');
    g.addColorStop(1, '#F4D9B5');
    ctx.fillStyle = g;
    ctx.fillRect(72, top, W - 144, ph);
  }
  ctx.restore();

  // название, место, цена
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.font = `700 54px ${serif}`;
  let y = top + ph + 84;
  for (const line of wrap(ctx, p.title || 'Объявление на Uplace', W - 144, 2)) {
    ctx.fillText(line, 72, y);
    y += 64;
  }
  ctx.font = `500 34px ${sans}`;
  ctx.fillStyle = muted;
  const meta = [placeOf(p), priceOf(p)].filter(Boolean).join(' · ');
  if (meta) ctx.fillText(wrap(ctx, meta, W - 144, 1)[0], 72, y + 2);

  // QR в белой плашке
  const box = 380;
  const bx = 72;
  const by = H - box - 96;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, bx, by, box, box, 36);
  ctx.fill();
  const qr = qrMatrix(link);
  const n = qr.getModuleCount();
  const pad = 26;
  const cell = (box - pad * 2) / n;
  ctx.fillStyle = ink;
  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect(Math.floor(bx + pad + col * cell), Math.floor(by + pad + r * cell), Math.ceil(cell), Math.ceil(cell));

  // подпись рядом с QR
  const tx = bx + box + 48;
  const tw = W - tx - 72;
  ctx.fillStyle = ink;
  ctx.font = `700 46px ${serif}`;
  let ty = by + 92;
  for (const line of wrap(ctx, 'Наведите камеру телефона', tw, 2)) {
    ctx.fillText(line, tx, ty);
    ty += 56;
  }
  ctx.font = `500 32px ${sans}`;
  ctx.fillStyle = muted;
  for (const line of wrap(ctx, 'Откроется объявление: фото, цены и свободные даты', tw, 3)) {
    ctx.fillText(line, tx, ty + 8);
    ty += 42;
  }
  ctx.font = `700 34px ${sans}`;
  ctx.fillStyle = '#0F7C80';
  ctx.fillText('uplace.kg', tx, by + box - 24);

  return c.toDataURL('image/png');
}

/* ---------- значки ---------- */

function WaIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
      <path fill="#fff" d="M17.2 14.3c-.3-.1-1.7-.8-1.9-.9-.3-.1-.5-.1-.6.1l-.9 1.1c-.2.2-.3.2-.6.1a7.6 7.6 0 0 1-3.8-3.3c-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-.9-2c-.2-.5-.4-.5-.6-.5h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.6-.3Z" />
    </svg>
  );
}

function TgIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#2AABEE" />
      <path fill="#fff" d="m6.4 11.7 9.7-3.8c.5-.2.9.1.7.9l-1.6 7.7c-.1.6-.5.7-1 .4l-2.6-1.9-1.3 1.2c-.1.1-.3.3-.6.3l.2-2.7 4.9-4.4c.2-.2 0-.3-.3-.1l-6 3.8-2.6-.8c-.6-.2-.6-.6.1-.9Z" />
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 9V3h10v6" />
      <rect x="3" y="9" width="18" height="8" rx="2" />
      <path d="M7 14h10v7H7z" />
    </svg>
  );
}
