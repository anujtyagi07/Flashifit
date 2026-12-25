import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Clock, Loader2, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import api from '../api/axios';

export default function BrowsePage() {
  const { pincode, location } = useSelector((state) => state.location);
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [facets, setFacets] = useState({ sizes: [], colors: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    storeId: searchParams.get('storeId') || '',
    category: searchParams.get('category') || '',
    size: '',
    color: '',
    minPrice: '',
    maxPrice: '',
    search: '',
  });

  useEffect(() => {
    api
      .get('/categories')
      .then(({ data }) => setCategories(data.categories))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    if (!pincode) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ pincode });
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) params.set(k, v);
      });

      const { data } = await api.get(`/products/browse?${params.toString()}`);
      setProducts(data.products);
      setFacets(data.facets);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [pincode, filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const clearFilters = () => {
    setSearchParams({});
    setFilters({
      storeId: '',
      category: '',
      size: '',
      color: '',
      minPrice: '',
      maxPrice: '',
      search: '',
    });
  };

  if (!pincode) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <MapPin className="mx-auto h-10 w-10 text-stone-400" />
        <h1 className="mt-3 text-2xl font-bold text-stone-900">Set your Delhi NCR pincode first</h1>
        <p className="mt-2 text-sm text-stone-500">
          We only show fashion items that can be delivered to your pincode in ~30 minutes.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white hover:bg-stone-800"
        >
          Enter Pincode
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header & Search */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Shop Nearby Fits
          </h1>
          <p className="text-xs text-stone-500">
            Delivering to {location ? `${location.area}, ${location.city}` : pincode} ({pincode})
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Search tees, jackets, kurtas..."
            className="w-full rounded-full border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-stone-900"
          />
        </div>
      </div>

      {/* Filters Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </span>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-medium text-stone-800 outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filters.size}
          onChange={(e) => setFilters({ ...filters, size: e.target.value })}
          className="rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-medium text-stone-800 outline-none"
        >
          <option value="">All Sizes</option>
          {facets.sizes.map((s) => (
            <option key={s} value={s}>
              Size {s}
            </option>
          ))}
        </select>

        <select
          value={filters.color}
          onChange={(e) => setFilters({ ...filters, color: e.target.value })}
          className="rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-medium text-stone-800 outline-none"
        >
          <option value="">All Colors</option>
          {facets.colors.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={filters.minPrice}
            onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
            className="w-20 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs outline-none"
          />
          <span className="text-xs text-stone-400">–</span>
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={filters.maxPrice}
            onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
            className="w-20 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs outline-none"
          />
        </div>

        {(filters.storeId ||
          filters.category ||
          filters.size ||
          filters.color ||
          filters.minPrice ||
          filters.maxPrice ||
          filters.search) && (
          <button
            type="button"
            onClick={clearFilters}
            className="ml-auto inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
        </div>
      ) : products.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
          No matching products found from nearby approved stores.
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => {
            const totalStock = (product.variants || []).reduce((sum, v) => sum + v.stock, 0);
            return (
              <motion.div
                key={product._id}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.15 }}
              >
                <Link
                  to={`/products/${product._id}`}
                  className="group block overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm transition hover:border-stone-300"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-100">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-stone-400">
                        No Image
                      </div>
                    )}

                    {product.store && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-stone-900 backdrop-blur">
                        <Clock className="h-3 w-3 text-emerald-600" />
                        {product.store.etaMinutes}m
                      </span>
                    )}

                    {totalStock === 0 && (
                      <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white">
                        Out of Stock
                      </span>
                    )}
                  </div>

                  <div className="p-4">
                    <p className="truncate text-[11px] font-medium uppercase tracking-wider text-stone-400">
                      {product.store?.name} • {product.category?.name}
                    </p>
                    <h2 className="mt-1 truncate text-sm font-bold text-stone-900">
                      {product.title}
                    </h2>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-base font-bold text-stone-900">₹{product.price}</span>
                      <span className="text-[11px] text-stone-500">
                        {[...new Set(product.variants.map((v) => v.size))].join(', ')}
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </main>
  );
}
