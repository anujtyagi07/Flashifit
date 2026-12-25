import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import api from '../api/axios';
import { getSocket } from '../utils/socket';

const STEPS = ['PLACED', 'ACCEPTED', 'PACKED', 'PICKED_UP', 'DELIVERED'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  const loadOrder = useCallback(async () => {
    try {
      const { data } = await api.get(`/orders/${id}`);
      setOrder(data.order);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load order');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Live order status updates via Socket.io
  useEffect(() => {
    const socket = getSocket();
    socket.emit('join:order', id);

    const onUpdated = (payload) => {
      if (payload.orderId === id) {
        loadOrder();
      }
    };

    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:updated', onUpdated);
    };
  }, [id, loadOrder]);

  const handleCancel = async () => {
    setCancelling(true);
    setError('');
    try {
      const { data } = await api.patch(`/orders/${id}/cancel`);
      setOrder((prev) => ({ ...prev, status: data.order.status }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel order');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
      </div>
    );
  }

  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm text-rose-600">{error || 'Order not found'}</p>
      </main>
    );
  }

  const currentIdx = STEPS.indexOf(order.status);
  const canCancel = ['PLACED', 'ACCEPTED'].includes(order.status);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

      <div className="mt-4 rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-stone-400">Order #{order._id.slice(-6).toUpperCase()}</p>
            <h1 className="text-2xl font-bold text-stone-900">{order.store?.name}</h1>
          </div>
          <span className="rounded-full bg-stone-900 px-3.5 py-1 text-xs font-semibold text-white">
            {order.status}
          </span>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Status Timeline */}
        {order.status === 'CANCELLED' ? (
          <div className="mt-6 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
            <XCircle className="h-5 w-5" />
            This order was cancelled.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-5 gap-2">
            {STEPS.map((step, idx) => {
              const reached = idx <= currentIdx;
              return (
                <div key={step} className="text-center">
                  <div
                    className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      reached ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-400'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-stone-600">{step}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Items */}
        <div className="mt-6 border-t border-stone-100 pt-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">Items</h2>
          <div className="mt-3 space-y-2">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span className="text-stone-700">
                  {item.title} ({item.size} / {item.color}) × {item.quantity}
                </span>
                <span className="font-semibold text-stone-900">
                  ₹{item.price * item.quantity}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-between border-t border-stone-100 pt-3 text-sm font-bold text-stone-900">
            <span>
              Total ({order.paymentMethod} • {order.paymentStatus})
            </span>
            <span>₹{order.totalAmount}</span>
          </div>
        </div>

        {/* Address */}
        <div className="mt-5 rounded-2xl bg-stone-50 p-4 text-xs text-stone-600">
          <p className="font-semibold text-stone-900">Delivering to:</p>
          <p className="mt-1">
            {order.deliveryAddress.fullName} ({order.deliveryAddress.phone})
          </p>
          <p>
            {order.deliveryAddress.street}, {order.deliveryAddress.area},{' '}
            {order.deliveryAddress.city} — {order.deliveryAddress.pincode}
          </p>
        </div>

        {canCancel && (
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            className="mt-6 rounded-full border border-rose-200 bg-rose-50 px-5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
          >
            {cancelling ? 'Cancelling...' : 'Cancel Order'}
          </button>
        )}
      </div>
    </main>
  );
}
