import { useEffect, useState } from 'react';
import { Bike, Loader2, MapPin } from 'lucide-react';
import api from '../api/axios';
import StatusBadge from '../components/StatusBadge';

export default function RiderOnboardingPage() {
  const [rider, setRider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    vehicleType: 'BIKE',
    vehicleNumber: '',
    licenseNumber: '',
    pincode: '',
  });

  useEffect(() => {
    const loadRider = async () => {
      try {
        const { data } = await api.get('/riders/me');
        setRider(data.rider);
      } catch (err) {
        if (err.response?.status !== 404) {
          setError(err.response?.data?.message || 'Failed to load rider profile');
        }
      } finally {
        setLoading(false);
      }
    };
    loadRider();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/riders/register', form);
      setRider(data.rider);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit rider profile');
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
          <Bike className="h-4 w-4 text-stone-900" />
          Delivery Rider Onboarding
        </div>

        {rider ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-bold text-stone-900">Rider Profile</h1>
              <StatusBadge status={rider.status} />
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl border border-stone-200 bg-stone-50 p-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-stone-500">Vehicle</p>
                <p className="font-semibold text-stone-900">
                  {rider.vehicleType} {rider.vehicleNumber ? `(${rider.vehicleNumber})` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Base Zone</p>
                <p className="font-semibold text-stone-900">
                  {rider.city} — {rider.pincode}
                </p>
              </div>
              {rider.licenseNumber && (
                <div>
                  <p className="text-xs text-stone-500">License Number</p>
                  <p className="font-semibold text-stone-900">{rider.licenseNumber}</p>
                </div>
              )}
            </div>

            {rider.status === 'PENDING' && (
              <p className="mt-4 text-sm text-amber-700">
                Your rider application is pending admin approval.
              </p>
            )}
            {rider.status === 'BLOCKED' && (
              <p className="mt-4 text-sm text-rose-600">
                Rider blocked{rider.statusNote ? `: ${rider.statusNote}` : '.'}
              </p>
            )}
          </div>
        ) : (
          <>
            <h1 className="mt-2 text-2xl font-bold text-stone-900">Complete Rider Profile</h1>
            <p className="mt-1 text-sm text-stone-500">
              Deliver 30-minute fashion orders across Delhi NCR.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Vehicle Type
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {['BIKE', 'SCOOTER', 'CYCLE'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setForm({ ...form, vehicleType: v })}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                        form.vehicleType === v
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {form.vehicleType !== 'CYCLE' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                      Vehicle Number
                    </label>
                    <input
                      type="text"
                      required
                      value={form.vehicleNumber}
                      onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                      placeholder="DL3CAB1234"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                      License Number
                    </label>
                    <input
                      type="text"
                      value={form.licenseNumber}
                      onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                      placeholder="DL0120200012345"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Base Delhi NCR Pincode
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                    placeholder="201301"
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
                Submit Rider Application
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
