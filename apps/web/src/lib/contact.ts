import { getSupabaseBrowser } from './supabase/client';

/** Проверка номера — та же, что в базе (миграция 016) */
export const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

/** Телефон второй стороны подтверждённой брони (миграция 028); null — нет номера или бронь не подтверждена */
export async function fetchBookingContact(bookingId: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb || !/^[0-9a-f-]{36}$/i.test(bookingId)) return null;
  const { data, error } = await sb.rpc('booking_contact', { p_booking: bookingId });
  return error || !data ? null : String(data);
}

/** Ссылка на WhatsApp: только цифры; местный номер 0555… → 996555… */
export function whatsappHref(phone: string): string {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0') && d.length === 10) d = '996' + d.slice(1);
  return `https://wa.me/${d}`;
}

export interface BookingPlace {
  address: string | null;
  directions: string | null;
  pinned: boolean;
  lat: number | null;
  lng: number | null;
}

/** Адрес, точка и «Как добраться» по подтверждённой брони (миграция 030); null — бронь не подтверждена или база без миграции */
export async function fetchBookingPlace(bookingId: string): Promise<BookingPlace | null> {
  const sb = getSupabaseBrowser();
  if (!sb || !/^[0-9a-f-]{36}$/i.test(bookingId)) return null;
  const { data, error } = await sb.rpc('booking_place', { p_booking: bookingId });
  return error || !data ? null : (data as BookingPlace);
}

/** Ссылки «построить маршрут» в навигаторах, которыми пользуются в Кыргызстане */
export function routeLinks(lat: number, lng: number): { label: string; href: string }[] {
  const ll = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return [
    { label: '2ГИС', href: `https://2gis.kg/geo/${lng.toFixed(6)},${lat.toFixed(6)}` },
    { label: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${ll}` },
    { label: 'Яндекс Карты', href: `https://yandex.ru/maps/?rtext=~${ll}&rtt=auto` },
  ];
}
