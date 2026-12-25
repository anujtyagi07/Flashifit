import { useEffect, useState } from 'react';
import { Loader2, MapPin, Store as StoreIcon } from 'lucide-react';
import api from '../api/axios';
import StatusBadge from '../components/StatusBadge';

export default function StoreOnboardingPage() {
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    type: 'DARK_STORE',
    address: '',
    pincode: '',
  });

  useEffect(() => {
    const loadStore = async () => {
      try {
        const { data } = await api.get('/stores/me');
        setStore(data.store);
      } catch (err) {
        if (err.response?.status !== 404) {
          setError(err.response?.data?.message || 'Failed to load store');
        }
      } finally {
        setLoading(false);
      }
    };
    loadStore();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/stores/register', form);
      setStore(data.store);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register store');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
          <StoreIcon className="h-4 w-4 text-stone-900" />
          Store Partner Onboarding
        </div>

        {store ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-bold text-stone-900">{store.name}</h1>
              <StatusBadge status={store.status} />
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl border border-stone-200 bg-stone-50 p-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-stone-500">Store Type</p>
                <p className="font-semibold text-stone-900">{store.type}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Delivery Radius</p>
                <p className="font-semibold text-stone-900">{store.deliveryRadiusKm} km</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Location</p>
                <p className="font-semibold text-stone-900">
                  {store.city} — {store.pincode}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Address</p>
                <p className="font-medium text-stone-800">{store.address}</p>
              </div>
            </div>

            {store.status === 'PENDING' && (
              <p className="mt-4 text-sm text-amber-700">
                Your store is under review by an Admin. Once approved, you can list products and accept orders.
              </p>
            )}
            {store.status === 'BLOCKED' && (
              <p className="mt-4 text-sm text-rose-600">
                Store blocked{store.statusNote ? `: ${store.statusNote}` : '.'}
              </p>
            )}
          </div>
        ) : (
          <>
            <h1 className="mt-2 text-2xl font-bold text-stone-900">Register your store</h1>
            <p className="mt-1 text-sm text-stone-500">
              Serve fashion shoppers across Delhi NCR. Admin approval is required before going live.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Flash Fit Hauz Khas Dark Store"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Store Type
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-3">
                  {[
                    { value: 'DARK_STORE', label: 'Dark Store', sub: '5 km hyperlocal' },
                    { value: 'REGULAR_SHOP', label: 'Regular Shop', sub: '10 km city radius' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, type: opt.value })}
                      className={`rounded-2xl border p-3 text-left transition ${
                        form.type === opt.value
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-800'
                      }`}
                    >
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p
                        className={`text-xs ${
                          form.type === opt.value ? 'text-stone-300' : 'text-stone-500'
                        }`}
                      >
                        {opt.sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Store Address
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Shop 12, Hauz Khas Market, New Delhi"
                  className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Delhi NCR Pincode
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                    placeholder="110016 (Delhi), 122009 (Gurugram), 201301 (Noida)"
                    className="w-full rounded-xl border border-stone-300 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Store for Approval
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
