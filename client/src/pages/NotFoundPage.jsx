import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-stone-500">
        The outfit or page you’re looking for doesn’t exist.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800"
      >
        Back to Home
      </Link>
    </main>
  );
}
