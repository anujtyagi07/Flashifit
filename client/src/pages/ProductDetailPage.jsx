import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Loader2, ShoppingBag, Store as StoreIcon } from 'lucide-react';
import api from '../api/axios';
import { addToCart, replaceCartAndAdd } from '../features/cart/cartSlice';

export default function ProductDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const cart = useSelector((state) => state.cart);

  const [product, setProduct] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [switchPrompt, setSwitchPrompt] = useState(false);

  useEffect(() => {
    const loadProduct = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/products/${id}`);
        setProduct(data.product);
        const firstInStock = data.product.variants.findIndex((v) => v.stock > 0);
        setSelectedIdx(firstInStock >= 0 ? firstInStock : 0);
      } catch (err) {
        setError(err.response?.data?.message || 'Product not found');
      } finally {
        setLoading(false);
      }
    };
    loadProduct();
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm text-rose-600">{error || 'Product not found'}</p>
        <Link to="/browse" className="mt-4 inline-block text-sm font-semibold underline">
          Back to Browse
        </Link>
      </main>
    );
  }

  const activeVariant = product.variants[selectedIdx];

  const buildCartPayload = () => ({
    storeId: product.store._id,
    storeName: product.store.name,
    item: {
      productId: product._id,
      title: product.title,
      price: product.price,
      image: product.images?.[0] || '',
      size: activeVariant.size,
      color: activeVariant.color,
      quantity: 1,
      maxStock: activeVariant.stock,
    },
  });

  const handleAddToCart = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    if (cart.storeId && cart.storeId !== product.store._id) {
      setSwitchPrompt(true);
      return;
    }
    dispatch(addToCart(buildCartPayload()));
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/browse"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Shop
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 aspect-[3/4]">
          {product.images?.[0] ? (
            <img
              src={product.images[0]}
              alt={product.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-stone-400">
              No Image
            </div>
          )}
        </div>

        <div className="flex flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
            <StoreIcon className="h-3.5 w-3.5" />
            {product.store?.name} • {product.store?.city}
          </div>

          <h1 className="mt-3 text-3xl font-bold tracking-tight text-stone-900">
            {product.title}
          </h1>
          <p className="mt-1 text-xs font-medium uppercase tracking-wider text-stone-400">
            {product.category?.name}
          </p>

          <p className="mt-4 text-2xl font-bold text-stone-900">₹{product.price}</p>

          {product.description && (
            <p className="mt-4 text-sm leading-relaxed text-stone-600">{product.description}</p>
          )}

          {/* Size & Color Variants */}
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Select Size & Color
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.variants.map((v, idx) => {
                const selected = idx === selectedIdx;
                const outOfStock = v.stock <= 0;
                return (
                  <button
                    key={`${v.size}-${v.color}`}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`rounded-2xl border px-4 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : outOfStock
                        ? 'border-stone-200 bg-stone-100 text-stone-400 line-through'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-stone-400'
                    }`}
                  >
                    {v.size} • {v.color}
                  </button>
                );
              })}
            </div>

            {activeVariant && (
              <p
                className={`mt-2 text-xs font-semibold ${
                  activeVariant.stock > 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {activeVariant.stock > 0
                  ? `${activeVariant.stock} in stock`
                  : 'Currently out of stock'}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!activeVariant || activeVariant.stock <= 0}
            onClick={handleAddToCart}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            <ShoppingBag className="h-4 w-4" />
            {activeVariant?.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
          </button>

          {switchPrompt && (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p>
                Your bag has items from <strong>{cart.storeName}</strong>. Orders come from one
                store at a time. Replace bag with items from <strong>{product.store.name}</strong>?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dispatch(replaceCartAndAdd(buildCartPayload()));
                    setSwitchPrompt(false);
                  }}
                  className="rounded-full bg-stone-900 px-4 py-1.5 font-semibold text-white"
                >
                  Replace & Add
                </button>
                <button
                  type="button"
                  onClick={() => setSwitchPrompt(false)}
                  className="rounded-full border border-stone-300 px-4 py-1.5 font-semibold text-stone-700"
                >
                  Keep Current
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
