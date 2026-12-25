import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Bike,
  Check,
  ClipboardList,
  Loader2,
  Shield,
  Store,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import api from '../api/axios';
import StatusBadge from '../components/StatusBadge';

export default function AdminApprovalsPage() {
  const [tab, setTab] = useState('stores');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/stats');
      setStats(data.stats);
    } catch {
      // handled in main loader
    }
  }, []);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'categories') {
        const { data } = await api.get('/categories');
        setCategories(data.categories);
      } else if (tab === 'users') {
        const { data } = await api.get('/admin/users');
        setItems(data.users);
      } else if (tab === 'orders') {
        const query = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
        const { data } = await api.get(`/admin/orders${query}`);
        setItems(data.orders);
      } else {
        const query = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
        const { data } = await api.get(`/admin/${tab}${query}`);
        setItems(tab === 'stores' ? data.stores : data.riders);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/admin/${tab}/${id}/status`, { status });
      fetchItems();
      loadStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleToggleBlockUser = async (id, isBlocked) => {
    try {
      await api.patch(`/admin/users/${id}/block`, { isBlocked });
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user');
    }
  };

  const handleAdminCancelOrder = async (id) => {
    try {
      await api.patch(`/admin/orders/${id}/cancel`, { note: 'Cancelled by Admin' });
      fetchItems();
      loadStats();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel order');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      await api.post('/categories', { name: newCategory });
      setNewCategory('');
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create category');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await api.delete(`/categories/${id}`);
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete category');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Shield className="h-4 w-4 text-stone-900" />
            Admin Dashboard
          </div>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">
            Platform Overview & Controls
          </h1>
        </div>
      </div>

      {/* KPI Stats */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Users', value: stats.totalUsers },
            { label: 'Pending Stores', value: stats.pendingStores },
            { label: 'Pending Riders', value: stats.pendingRiders },
            { label: 'NCR Revenue', value: `₹${stats.totalRevenue}` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium text-stone-500">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold text-stone-900">{kpi.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 rounded-2xl border border-stone-200 bg-white p-1.5">
        {[
          { key: 'stores', label: 'Stores', icon: Store },
          { key: 'riders', label: 'Riders', icon: Bike },
          { key: 'users', label: 'Users', icon: Users },
          { key: 'orders', label: 'Orders', icon: ClipboardList },
          { key: 'categories', label: 'Categories', icon: Tag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setStatusFilter('ALL');
              }}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === t.key ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {(tab === 'stores' || tab === 'riders') && (
        <div className="mt-5 flex flex-wrap gap-2">
          {['ALL', 'PENDING', 'APPROVED', 'BLOCKED'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                statusFilter === s
                  ? 'bg-stone-900 text-white'
                  : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
        </div>
      ) : tab === 'categories' ? (
        <div className="mt-6 space-y-4">
          <form onSubmit={handleCreateCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category (e.g., Streetwear, Kurtas, Sneakers)"
              className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-stone-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Add
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat._id}
                className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="font-semibold text-stone-900">{cat.name}</p>
                  <p className="text-xs text-stone-400">/{cat.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat._id)}
                  className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="mt-6 space-y-3">
          {items.map((u) => (
            <div
              key={u._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-stone-900">{u.name}</p>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                    {u.role}
                  </span>
                  {u.isBlocked && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      BLOCKED
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-stone-500">{u.email}</p>
              </div>

              {u.role !== 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => handleToggleBlockUser(u._id, !u.isBlocked)}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    u.isBlocked
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  {u.isBlocked ? 'Unblock' : 'Block'}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : tab === 'orders' ? (
        <div className="mt-6 space-y-3">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
              No orders found.
            </div>
          ) : (
            items.map((o) => (
              <div
                key={o._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <p className="font-semibold text-stone-900">
                    #{o._id.slice(-6).toUpperCase()} • {o.store?.name}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Customer: {o.customer?.name} ({o.customer?.email}) • {o.paymentMethod} (
                    {o.paymentStatus})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-800">
                    {o.status}
                  </span>
                  <span className="text-sm font-bold text-stone-900">₹{o.totalAmount}</span>
                  {!['DELIVERED', 'CANCELLED'].includes(o.status) && (
                    <button
                      type="button"
                      onClick={() => handleAdminCancelOrder(o._id)}
                      className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          No {tab} found for this filter.
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((item) => (
            <div
              key={item._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-semibold text-stone-900">
                    {tab === 'stores' ? item.name : item.user?.name || 'Rider'}
                  </h2>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-1 text-xs text-stone-500">
                  {tab === 'stores'
                    ? `${item.type} • ${item.city} (${item.pincode}) • Owner: ${item.owner?.email}`
                    : `${item.vehicleType} ${item.vehicleNumber || ''} • ${item.city} (${item.pincode}) • ${item.user?.email}`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {item.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(item._id, 'APPROVED')}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                )}
                {item.status !== 'BLOCKED' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(item._id, 'BLOCKED')}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Block
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
