'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { fetchBookingContact, whatsappHref } from '@/lib/contact';

/** Телефон второй стороны после подтверждения брони: позвонить или написать в WhatsApp */
export function BookingPhone({ bookingId, who }: { bookingId: string; who: 'хозяина' | 'гостя' }) {
  const [phone, setPhone] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchBookingContact(bookingId).then((p) => alive && setPhone(p));
    return () => {
      alive = false;
    };
  }, [bookingId]);
  if (!phone) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">Телефон {who}:</span>
      <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-teal-text underline-offset-2 hover:underline">
        <Icon name="phone" size={15} /> {phone}
      </a>
      <a href={whatsappHref(phone)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-text hover:brightness-95">
        WhatsApp
      </a>
    </div>
  );
}
