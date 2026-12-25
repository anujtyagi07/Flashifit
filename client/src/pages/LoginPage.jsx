import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { clearAuthError, loginUser } from '../features/auth/authSlice';

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'customer@flashfit.in' },
  { label: 'Store (HKV)', email: 'hkv.store@flashfit.in' },
  { label: 'Rider', email: 'rider@flashfit.in' },
  { label: 'Admin', email: 'admin@flashfit.in' },
];

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, loading, error } = useSelector((state) => state.auth);

  const [form, setForm] = useState({ email: '', password: '' });

  useEffect(() => {
    if (user) navigate('/dashboard');
    return () => dispatch(clearAuthError());
  }, [user, navigate, dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(loginUser(form));
    if (loginUser.fulfilled.match(res)) {
      navigate('/dashboard');
    }
  };

  const handleDemoLogin = async (email) => {
    const creds = { email, password: 'password123' };
    setForm(creds);
    const res = await dispatch(loginUser(creds));
    if (loginUser.fulfilled.match(res)) {
      navigate('/dashboard');
    }
  };

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-md items-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full rounded-3xl border border-stone-200 bg-white p-8 shadow-sm"
      >
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Welcome back</h1>
        <p className="mt-1 text-sm text-stone-500">
          Sign in to your Flash Fit account
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Email
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-stone-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Password
            </label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-stone-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in
          </button>
        </form>

        {/* Quick Demo Logins */}
        <div className="mt-6 border-t border-stone-100 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Quick Demo Logins (password: password123)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(acc.email)}
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:bg-stone-100"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-stone-600">
          New to Flash Fit?{' '}
          <Link to="/register" className="font-semibold text-stone-900 underline">
            Create an account
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
