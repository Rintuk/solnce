// Статическая сборка для GitHub Pages: npm run build:static (папка out/).
// Серверные части (middleware, /api, /auth/callback) статике не нужны — в демо-режиме вход
// имитируется в браузере. На время сборки убираем их и всегда возвращаем обратно.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Только серверные части (если появятся снова). Страница src/app/auth/callback — обычная страница
// браузера (возврат после входа через Google), её не трогаем.
const SERVER_ONLY = ['src/middleware.ts', 'src/app/api'];
const stash = mkdtempSync(join(tmpdir(), 'solnce-static-'));
const moved = [];
try {
  for (const p of SERVER_ONLY) {
    if (!existsSync(p)) continue;
    const to = join(stash, p.replace(/[\/]/g, '__'));
    cpSync(p, to, { recursive: true });
    rmSync(p, { recursive: true, force: true });
    moved.push([to, p]);
  }
  rmSync('.next', { recursive: true, force: true });
  execSync('npx next build', { stdio: 'inherit', env: { ...process.env, STATIC_EXPORT: '1' } });
  // GitHub Pages иначе пропускает папку _next (файлы с «_» считаются служебными Jekyll)
  writeFileSync('out/.nojekyll', '');
} finally {
  for (const [from, to] of moved) {
    cpSync(from, to, { recursive: true });
  }
  rmSync(stash, { recursive: true, force: true });
}
