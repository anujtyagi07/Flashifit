import { useCallback, useEffect, useState } from 'react';
import { Loader2, Minus, Package, Plus, Trash2, Upload, Edit3 } from 'lucide-react';
import api from '../api/axios';

const EMPTY_FORM = {
  title: '',
  description: '',
  categoryId: '',
  price: '',
  imageUrl: '',
  variants: [{ size: 'M', color: 'Black', stock: 5 }],
};

export default function StoreProductsPage() {
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products/mine'),
        api.get('/categories'),
      ]);
      setStore(prodRes.data.store);
      setProducts(prodRes.data.products);
      setCategories(catRes.data.categories);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load store products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?._id || '',
    });
    setShowForm(true);
  };

  const openEdit = (product) => {
    setEditingId(product._id);
    setForm({
      title: product.title,
      description: product.description || '',
      categoryId: product.category?._id || '',
      price: product.price,
      imageUrl: product.images?.[0] || '',
      variants: product.variants.map((v) => ({ ...v })),
    });
    setShowForm(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/products/upload', fd);
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
    } catch (err) {
      setError(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        categoryId: form.categoryId,
        price: Number(form.price),
        images: form.imageUrl ? [form.imageUrl] : [],
        variants: form.variants.map((v) => ({
          size: v.size,
          color: v.color,
          stock: Number(v.stock),
        })),
      };

      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
      } else {
        await api.post('/products', payload);
      }

      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStock = async (productId, variant, delta) => {
    const nextStock = Math.max(0, variant.stock + delta);
    try {
      const { data } = await api.patch(`/products/${productId}/stock`, {
        size: variant.size,
        color: variant.color,
        stock: nextStock,
      });
      setProducts((prev) =>
        prev.map((p) => (p._id === productId ? { ...p, variants: data.product.variants } : p))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update stock');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      setProducts((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product');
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
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Package className="h-4 w-4 text-stone-900" />
            Inventory Manager
          </div>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">
            {store ? store.name : 'Store Products'}
          </h1>
        </div>

        {store?.status === 'APPROVED' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        )}
      </div>

      {store && store.status !== 'APPROVED' && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          Your store status is <strong>{store.status}</strong>. Once an Admin approves your store, you can add and manage products.
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Add / Edit Form Modal */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="mt-6 space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">
              {editingId ? 'Edit Product' : 'New Product'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-semibold text-stone-500 hover:text-stone-900"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Title
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Heavyweight Boxy Tee"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Category
              </label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-stone-900"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Price (₹)
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="999"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Image URL or Upload
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-stone-900"
                />
                <label className="flex cursor-pointer items-center gap-1 rounded-xl border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="240 GSM combed cotton, relaxed fit..."
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-stone-900"
            />
          </div>

          {/* Variants */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                Size & Color Stock
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    variants: [...form.variants, { size: 'L', color: 'White', stock: 5 }],
                  })
                }
                className="text-xs font-semibold text-stone-900 underline"
              >
                + Add Variant
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {form.variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={v.size}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].size = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                    placeholder="Size (M)"
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={v.color}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].color = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                    placeholder="Color (Black)"
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    required
                    value={v.stock}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].stock = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                    placeholder="Stock"
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  {form.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          variants: form.variants.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingId ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      )}

      {/* Product List */}
      <div className="mt-6 space-y-3">
        {products.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
            No products listed yet.
          </div>
        ) : (
          products.map((product) => (
            <div
              key={product._id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                {product.images?.[0] ? (
                  <img
                    src={product.images[0]}
                    alt={product.title}
                    className="h-16 w-16 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-400">
                    No Img
                  </div>
                )}
                <div>
                  <h3 className="font-semibold text-stone-900">{product.title}</h3>
                  <p className="text-xs text-stone-500">
                    {product.category?.name} • ₹{product.price}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {product.variants.map((v, idx) => (
                      <div
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs"
                      >
                        <span className="font-medium text-stone-800">
                          {v.size} / {v.color}:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStock(product._id, v, -1)}
                          className="rounded p-0.5 hover:bg-stone-200"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-bold text-stone-900">{v.stock}</span>
                        <button
                          type="button"
                          onClick={() => handleQuickStock(product._id, v, 1)}
                          className="rounded p-0.5 hover:bg-stone-200"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => openEdit(product)}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(product._id)}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
