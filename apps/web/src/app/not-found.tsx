import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <p className="font-display text-6xl font-bold text-teal-text">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold">Такой страницы нет</h1>
      <p className="mt-2 text-muted">Возможно, объявление сняли с публикации или ссылка устарела.</p>
      <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
        На главную
      </Link>
    </div>
  );
}
