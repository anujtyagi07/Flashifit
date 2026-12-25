import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Loader2,
  MapPin,
  Sparkles,
  Store as StoreIcon,
} from 'lucide-react';
import api from '../api/axios';
import { checkPincodeAndFetchStores } from '../features/location/locationSlice';

const SAMPLE_PINS = [
  { pincode: '110016', label: 'Hauz Khas' },
  { pincode: '122009', label: 'Gurugram' },
  { pincode: '201301', label: 'Noida' },
  { pincode: '121001', label: 'Faridabad' },
  { pincode: '201014', label: 'Indirapuram' },
];

export default function HomePage() {
  const dispatch = useDispatch();
  const { pincode, location, stores, loading, error } = useSelector(
    (state) => state.location
  );

  const [pinInput, setPinInput] = useState(pincode || '');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    if (pincode && !location) {
      dispatch(checkPincodeAndFetchStores(pincode));
    }
  }, [pincode, location, dispatch]);

  useEffect(() => {
    api
      .get('/health')
      .then(({ data }) => setHealth(data))
      .catch(() => setHealth({ status: 'offline' }));
  }, []);

  const handleCheckPincode = (e) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    dispatch(checkPincodeAndFetchStores(pinInput));
  };

  const handleQuickPin = (pin) => {
    setPinInput(pin);
    dispatch(checkPincodeAndFetchStores(pin));
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Hero + Pincode Checker */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-3xl border border-stone-200 bg-white p-7 shadow-sm sm:p-12"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-stone-700">
          <Sparkles className="h-3.5 w-3.5" />
          30-Min Fashion Delivery • Delhi NCR
        </div>

        <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-stone-900 sm:text-5xl">
          Your wardrobe emergency, solved in minutes.
        </h1>

        <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
          Enter your Delhi NCR pincode to discover approved dark stores and local boutiques
          delivering right now.
        </p>

        <form onSubmit={handleCheckPincode} className="mt-6 flex max-w-md flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter 6-digit NCR pincode (e.g. 110016)"
              className="w-full rounded-full border border-stone-300 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-stone-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Check Stores
          </button>
        </form>

        {/* Quick-Pick Sample NCR Pincodes */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-stone-400">Try NCR:</span>
          {SAMPLE_PINS.map((item) => (
            <button
              key={item.pincode}
              type="button"
              onClick={() => handleQuickPin(item.pincode)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                location?.pincode === item.pincode
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
              }`}
            >
              {item.pincode} • {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </motion.section>

      {/* Nearby Approved Stores Section */}
      {location && !error && (
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                Stores delivering to {location.area}, {location.city} ({location.pincode})
              </h2>
              <p className="text-sm text-stone-500">
                {stores.length} approved {stores.length === 1 ? 'store' : 'stores'} within range
              </p>
            </div>
            {stores.length > 0 && (
              <Link
                to="/browse"
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
              >
                Browse All Fits
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {stores.length === 0 ? (
            <div className="mt-5 rounded-3xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
              No approved stores are within delivery range of {location.pincode} yet.
              Try another NCR pincode or approve a nearby store in Admin Controls.
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((store) => (
                <Link
                  key={store._id}
                  to={`/browse?storeId=${store._id}`}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 shadow-sm transition hover:border-stone-400"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-stone-700">
                        {store.type === 'DARK_STORE' ? 'Dark Store' : 'Boutique'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Clock className="h-3.5 w-3.5" />~{store.etaMinutes} mins
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-stone-900">{store.name}</h3>
                    <p className="mt-1 text-xs text-stone-500">
                      {store.address} • {store.city} ({store.pincode})
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1">
                      <StoreIcon className="h-3.5 w-3.5" />
                      {store.distanceKm} km away
                    </span>
                    <span className="font-semibold text-stone-900">
                      Radius: {store.deliveryRadiusKm} km
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Compact System Health Footer */}
      {health && (
        <div className="mt-10 flex items-center justify-center gap-2 text-xs text-stone-400">
          <span
            className={`h-2 w-2 rounded-full ${
              health.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <span>
            API: {health.status} {health.db ? `• DB: ${health.db}` : ''}
          </span>
        </div>
      )}
    </main>
  );
}
