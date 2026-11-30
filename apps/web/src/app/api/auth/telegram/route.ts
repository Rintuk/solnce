import { NextResponse } from 'next/server';
import { getSupabaseAdmin, getSupabaseServer } from '@/lib/supabase/server';
import { supabaseConfigured } from '@/lib/supabase/config';
import { telegramServiceEmail, verifyTelegramAuth } from '@/lib/telegram';

/**
 * Вход через Telegram: браузер присылает данные от Telegram Login Widget,
 * сервер проверяет подпись токеном бота, создаёт (или находит) пользователя Supabase
 * и выдаёт обычную сессию в cookie.
 */
export async function POST(request: Request) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const admin = getSupabaseAdmin();
  if (!supabaseConfigured || !botToken || !admin) {
    return NextResponse.json({ error: 'Вход через Telegram ещё не настроен на сервере' }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Неверный запрос' }, { status: 400 });
  }

  const check = verifyTelegramAuth(body, botToken);
  if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 401 });
  const tg = check.user;

  const email = telegramServiceEmail(tg.id);
  const fullName = [tg.first_name, tg.last_name].filter(Boolean).join(' ');

  // generateLink сам создаёт пользователя при первом входе; метаданные попадут в профиль (триггер handle_new_user)
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: {
      data: { provider: 'telegram', telegram_id: String(tg.id), telegram_username: tg.username ?? null, full_name: fullName, avatar_url: tg.photo_url ?? null },
    },
  });
  if (linkError || !link?.properties?.hashed_token) {
    console.error('[telegram] generateLink:', linkError?.message);
    return NextResponse.json({ error: 'Не удалось войти через Telegram. Попробуйте ещё раз' }, { status: 500 });
  }

  // Обновляем username и фото у уже существующего профиля (могли смениться в Telegram)
  if (link.user?.id) {
    await admin
      .from('profiles')
      .update({
        // telegram_id и способ входа выставляем всегда: пользователь мог быть создан раньше без них
        telegram_id: tg.id,
        auth_provider: 'telegram',
        telegram_username: tg.username ?? null,
        ...(tg.photo_url ? { avatar_url: tg.photo_url } : {}),
      })
      .eq('id', link.user.id);
  }

  // Подтверждаем одноразовый токен от имени пользователя — сессия ляжет в cookie
  const supabase = await getSupabaseServer();
  const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'email' });
  if (otpError) {
    console.error('[telegram] verifyOtp:', otpError.message);
    return NextResponse.json({ error: 'Не удалось войти через Telegram. Попробуйте ещё раз' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
