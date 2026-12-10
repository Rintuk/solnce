'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import { fetchCouponInfo, fmtDateTime, redeemCoupon, scheduleLabel, type CouponInfo, type RedeemResult } from '@/lib/coupons';

/**
 * Погашение купона официантом: /c?k=<токен из QR>. Аккаунт не нужен — только ПИН точки.
 * Без k — ручной ввод кода «UP-XXXX-XXXX» (если камера не читает QR).
 */
export default function RedeemPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <Redeem />
    </Suspense>
  );
}

function Redeem() {
  const raw = useSearchParams().get('k') ?? '';
  const token = /^[0-9a-f]{32}$/i.test(raw) ? raw.toLowerCase() : '';
  const [info, setInfo] = useState<CouponInfo | null | 'nodb' | undefined>(token ? undefined : null);
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<RedeemResult | null>(null);

  useEffect(() => {
    if (token) void fetchCouponInfo(token).then(setInfo);
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await redeemCoupon(token || code, pin);
    setBusy(false);
    setPin('');
    setRes(r);
  };

  if (info === undefined) return <div className="mx-auto mt-10 h-72 max-w-md animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  // статус купона виден сразу, без ПИНа
  const pre: RedeemResult | null =
    info && info !== 'nodb' && info.status === 'redeemed'
      ? { status: 'used', redeemed_at: info.redeemedAt ?? '', point: info.point }
      : info && info !== 'nodb' && info.status === 'expired'
        ? { status: 'expired', expires_at: info.expiresAt }
        : null;
  const final = res && res.status !== 'wrong_pin' ? res : pre;
  const wrong = res?.status === 'wrong_pin' ? res.tries_left : null;

  return (
    <div className="mx-auto max-w-md px-4 pb-16 pt-4">
      <p className="text-sm font-semibold text-muted">Погашение купона</p>

      {token && !info && <Result r={{ status: 'not_found' }} />}
      {info === 'nodb' && <Result r={{ status: 'error', message: 'Купоны работают на рабочем сайте' }} />}

      {info && info !== 'nodb' && (
        <div className="mt-2 rounded-card border border-line bg-white p-4">
          <p className="text-sm font-semibold text-teal-text">{info.partner}</p>
          <p className="font-display text-2xl font-bold leading-tight">{info.offer}</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Гость</dt>
              <dd className="font-semibold">{info.guest}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Когда</dt>
              <dd className="text-right font-semibold">{scheduleLabel(info.days, info.hourFrom, info.hourTo)}</dd>
            </div>
            {info.terms && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-muted">Условия</dt>
                <dd className="text-right font-semibold">{info.terms}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {final ? (
        <Result r={final} />
      ) : (
        (token ? info && info !== 'nodb' : true) && (
          <form onSubmit={submit} className="mt-4 space-y-3">
            {info && info !== 'nodb' && (
              <p className="flex items-center gap-2 text-sm font-semibold text-teal-text">
                <Icon name="check" size={18} /> Купон действует до {fmtDateTime(info.expiresAt)}
              </p>
            )}
            {!token && (
              <>
                <h1 className="font-display text-2xl font-bold">Ввести код вручную</h1>
                <label className="block">
                  <span className="text-sm font-semibold">Код купона</span>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="UP-XXXX-XXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    required
                    className="mt-1 h-14 w-full rounded-btn border border-line bg-white px-4 text-center font-mono text-xl font-bold tracking-[2px]"
                  />
                </label>
              </>
            )}
            <label className="block">
              <span className="text-sm font-semibold">ПИН заведения</span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                required
                className={`mt-1 h-16 w-full rounded-btn border bg-white text-center font-mono text-3xl tracking-[10px] ${wrong != null ? 'border-coral-text' : 'border-line'}`}
              />
            </label>
            {wrong != null && (
              <p className="text-sm font-semibold text-coral-text">
                Неверный ПИН. Осталось попыток: {wrong}. Проверьте, что купон вашего заведения.
              </p>
            )}
            <button type="submit" disabled={busy || pin.length < 4} className="btn-3d h-14 w-full rounded-btn bg-teal text-lg font-bold text-white disabled:opacity-60">
              {busy ? 'Проверяем…' : 'Погасить'}
            </button>
            <p className="text-xs leading-snug text-muted">ПИН знают только сотрудники заведения. После 5 ошибок — пауза 15 минут.</p>
          </form>
        )
      )}
    </div>
  );
}

function Result({ r }: { r: RedeemResult }) {
  let pose: KapiPose = 'empty';
  let tone = 'bg-coral-soft text-coral-text';
  let title = '';
  let text = '';
  switch (r.status) {
    case 'ok':
      pose = 'hooray';
      tone = 'bg-teal-soft text-teal-text';
      title = 'Погашено';
      text = `${r.offer} для гостя ${r.guest} · ${r.point}, ${fmtDateTime(r.redeemed_at)}. Купон больше не действует.`;
      break;
    case 'used':
      title = 'Уже использован';
      text = `Купон погашен ${r.redeemed_at ? fmtDateTime(r.redeemed_at) : ''}${r.point ? `, ${r.point}` : ''}. Скидку повторно не дают.`;
      break;
    case 'expired':
      title = 'Просрочен';
      text = `Срок купона закончился ${fmtDateTime(r.expires_at)}. Скидку по нему не дают.`;
      break;
    case 'off_hours':
      pose = 'verify';
      tone = 'bg-sand-soft text-coral-text';
      title = 'Не в это время';
      text = `Купон действует: ${scheduleLabel(r.days, r.hour_from, r.hour_to)}. Сейчас погасить нельзя.`;
      break;
    case 'locked':
      pose = 'verify';
      title = 'Пауза';
      text = `Слишком много неверных ПИНов. Попробуйте через ${r.minutes} мин.`;
      break;
    case 'not_found':
      title = 'Купон не найден';
      text = 'Проверьте код или попросите гостя открыть купон в приложении заново.';
      break;
    case 'blocked':
      title = 'Купон недействителен';
      text = 'Аккаунт гостя заблокирован.';
      break;
    case 'error':
      title = 'Не получилось';
      text = r.message;
      break;
    default:
      return null;
  }
  return (
    <div role="status" className={`mt-4 flex flex-col items-center rounded-sheet p-6 text-center ${tone}`}>
      <Kapi pose={pose} height={140} />
      <p className="mt-2 font-display text-3xl font-bold">{title}</p>
      <p className="mt-2 text-base font-medium text-ink">{text}</p>
    </div>
  );
}
