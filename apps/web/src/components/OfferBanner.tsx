'use client';

import Link from 'next/link';
import type { Property } from '@solnce/types';
import { formatPrice, formatRange } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { useRole } from '@/lib/auth';
import { routes } from '@/lib/routes';
import { useOfferFor } from '@/lib/offers';

/** Персональное предложение хозяина этому гостю — на странице объявления */
export function OfferBanner({ property: p, offerId }: { property: Property; offerId?: string | null }) {
  const role = useRole();
  const { offer, decline } = useOfferFor(p.id, offerId);
  if (role !== 'guest' || !offer || offer.status !== 'sent') return null;
  const dates = offer.check_in && offer.check_out ? `checkIn=${offer.check_in}&checkOut=${offer.check_out}&` : '';
  const href = routes.booking(p.id, `${dates}offer=${offer.id}`);
  const days = Math.max(0, Math.ceil((new Date(offer.expires_at).getTime() - Date.now()) / 86400000));
  return (
    <section aria-label="Предложение хозяина" className="mt-6 rounded-card border-2 border-coral/40 bg-coral-soft p-5 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-coral-text">
          <Icon name="gift" size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-bold">
            Цена для тебя: {formatPrice(offer.price)} в сутки <span className="text-base font-normal text-muted line-through">{formatPrice(p.pricePerNight)}</span>
          </p>
          <p className="mt-1 text-sm text-ink/80">
            Хозяин увидел твой радар и предлагает скидку только тебе
            {offer.check_in && offer.check_out ? ` на ${formatRange(offer.check_in, offer.check_out)}` : ''}. Действует ещё {days} дн.
          </p>
          {offer.message && <p className="mt-2 rounded-btn bg-white/70 px-3 py-2 text-sm italic">«{offer.message}»</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={href} className="btn-3d flex h-11 items-center rounded-btn bg-coral px-5 font-semibold text-white">
              Забронировать по этой цене
            </Link>
            <button type="button" onClick={() => void decline(offer.id)} className="h-11 rounded-btn px-3 text-sm font-semibold text-muted hover:text-ink">
              Не интересно
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
