'use client';

import { SearchExplorer } from '@/components/SearchExplorer';

/** Главная: поиск и объявления — всем, без входа. Войти просим, только когда человек что-то делает: бронь, чат, избранное */
export default function HomePage() {
  return <SearchExplorer />;
}
