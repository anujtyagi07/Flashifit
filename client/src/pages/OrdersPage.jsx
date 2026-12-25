import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Package } from 'lucide-react';
import api from '../api/axios';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/orders/mine')
      .then(({ data }) => setOrders(data.orders))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
        <Package className="h-4 w-4 text-stone-900" />
        Order History
      </div>
      <h1 className="mt-1 text-2xl font-bold text-stone-900">Your Orders</h1>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          You haven’t placed any orders yet.{' '}
          <Link to="/browse" className="font-semibold text-stone-900 underline">
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <Link
              key={order._id}
              to={`/orders/${order._id}`}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-400"
            >
              <div>
                <p className="font-semibold text-stone-900">{order.store?.name}</p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {order.items.length} {order.items.length === 1 ? 'item' : 'items'} •{' '}
                  {order.paymentMethod} • {new Date(order.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-800">
                  {order.status}
                </span>
                <span className="text-sm font-bold text-stone-900">₹{order.totalAmount}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
