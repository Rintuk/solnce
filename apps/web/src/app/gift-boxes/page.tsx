'use client';

import { useState } from 'react';
import { BoxArt, GIFT_BOXES } from '@/components/gift/boxes';
import { GiftBalloons } from '@/components/gift/GiftBalloons';

/** ВРЕМЕННО: витрина 12 коробок «подарка на шариках». Нажми на коробку — прилетит подарок с ней. */
export default function GiftBoxesPage() {
  const [fly, setFly] = useState<{ box: number; key: number } | null>(null);
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-6 md:px-8">
      <h1 className="font-display text-3xl font-bold">Коробки для подарка</h1>
      <p className="mt-1 text-sm text-muted">12 вариантов, в подарке выбирается случайный. Нажми на коробку — прилетит подарок с ней.</p>
      <ul className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {GIFT_BOXES.map((bx, i) => (
          <li key={i}>
            <button type="button" onClick={() => setFly({ box: i, key: Date.now() })} className="flex w-full flex-col items-center rounded-card bg-cream p-2 transition hover:bg-sand-soft">
              <svg viewBox="30 196 140 142" className="h-24 w-24" aria-hidden="true">
                <BoxArt bx={bx} uid={`pv${i}`} />
              </svg>
              <span className="mt-1 text-center text-[11px] font-semibold leading-tight">
                №{i + 1}
                <br />
                {bx.name}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {fly && <GiftBalloons key={fly.key} box={fly.box} showBoxName onClose={() => setFly(null)} />}
    </div>
  );
}
