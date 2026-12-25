import { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardList, Loader2, PackageCheck, X } from 'lucide-react';
import api from '../api/axios';
import { getSocket } from '../utils/socket';

const STATUS_TABS = ['ALL', 'PLACED', 'ACCEPTED', 'PACKED', 'PICKED_UP', 'DELIVERED', 'CANCELLED'];

export default function StoreOrdersPage() {
  const [store, setStore] = useState(null);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
      const { data } = await api.get(`/orders/store/mine${query}`);
      setStore(data.store);
      setOrders(data.orders);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load store orders');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Listen for new incoming orders in real time
  useEffect(() => {
    if (!store?._id) return;
    const socket = getSocket();
    socket.emit('join:store', store._id);

    const onNewOrder = (newOrder) => {
      if (statusFilter === 'ALL' || statusFilter === newOrder.status) {
        setOrders((prev) => [newOrder, ...prev.filter((o) => o._id !== newOrder._id)]);
      }
    };

    socket.on('order:new', onNewOrder);
    return () => {
      socket.off('order:new', onNewOrder);
    };
  }, [store?._id, statusFilter]);

  const handleStatusUpdate = async (orderId, status) => {
    try {
      const { data } = await api.patch(`/orders/${orderId}/store-status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update order status');
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
        <ClipboardList className="h-4 w-4 text-stone-900" />
        Store Order Queue
      </div>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">
        {store ? `${store.name} — Orders` : 'Store Orders'}
      </h1>

      <div className="mt-5 flex flex-wrap gap-2">
        {STATUS_TABS.map((s) => (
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

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          No orders in this state.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-stone-900">
                    Order #{order._id.slice(-6).toUpperCase()}
                  </span>
                  <span className="ml-2 text-xs text-stone-500">
                    {order.deliveryAddress?.fullName} • {order.deliveryAddress?.pincode}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-stone-100 px-3 py-0.5 text-xs font-semibold text-stone-800">
                    {order.status}
                  </span>
                  <span className="text-sm font-bold text-stone-900">₹{order.totalAmount}</span>
                </div>
              </div>

              <div className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-600">
                {order.items.map((item, idx) => (
                  <p key={idx}>
                    {item.title} ({item.size} / {item.color}) × {item.quantity}
                  </p>
                ))}
              </div>

              {['PLACED', 'ACCEPTED'].includes(order.status) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {order.status === 'PLACED' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(order._id, 'ACCEPTED')}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept Order
                    </button>
                  )}
                  {order.status === 'ACCEPTED' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(order._id, 'PACKED')}
                      className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      Mark Packed
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(order._id, 'CANCELLED')}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject / Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
