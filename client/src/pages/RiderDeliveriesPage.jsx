import { useCallback, useEffect, useState } from 'react';
import { Bike, CheckCircle2, Loader2, Navigation, PackageCheck, Power } from 'lucide-react';
import api from '../api/axios';
import { getSocket } from '../utils/socket';

export default function RiderDeliveriesPage() {
  const [rider, setRider] = useState(null);
  const [availableOrders, setAvailableOrders] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const meRes = await api.get('/riders/me');
      setRider(meRes.data.rider);

      if (meRes.data.rider.status === 'APPROVED') {
        const [availRes, mineRes] = await Promise.all([
          api.get('/riders/orders/available'),
          api.get('/riders/orders/mine'),
        ]);
        setAvailableOrders(availRes.data.orders);
        setMyOrders(mineRes.data.orders);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load rider dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live updates for new packed orders & claimed orders
  useEffect(() => {
    if (!rider || rider.status !== 'APPROVED' || !rider.isOnline) return;
    const socket = getSocket();
    socket.emit('join:riders');

    const onReady = () => loadAll();
    const onClaimed = ({ orderId }) => {
      setAvailableOrders((prev) => prev.filter((o) => o._id !== orderId));
    };

    socket.on('order:ready', onReady);
    socket.on('order:claimed', onClaimed);
    return () => {
      socket.off('order:ready', onReady);
      socket.off('order:claimed', onClaimed);
    };
  }, [rider, loadAll]);

  const handleToggleOnline = async () => {
    setError('');
    try {
      const { data } = await api.patch('/riders/availability', {
        isOnline: !rider.isOnline,
      });
      setRider(data.rider);
      if (data.rider.isOnline) {
        loadAll();
      } else {
        setAvailableOrders([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle availability');
    }
  };

  const handleAccept = async (orderId) => {
    setError('');
    try {
      await api.post(`/riders/orders/${orderId}/accept`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not claim order');
      loadAll();
    }
  };

  const handleUpdateStatus = async (orderId, status) => {
    setError('');
    try {
      await api.patch(`/riders/orders/${orderId}/status`, { status });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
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
            <Bike className="h-4 w-4 text-stone-900" />
            Rider Console
          </div>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">Deliveries</h1>
        </div>

        {rider?.status === 'APPROVED' && (
          <button
            type="button"
            onClick={handleToggleOnline}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition ${
              rider.isOnline
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Power className="h-4 w-4" />
            {rider.isOnline ? 'Online (Receiving Orders)' : 'Offline (Go Online)'}
          </button>
        )}
      </div>

      {rider && rider.status !== 'APPROVED' && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          Your rider status is <strong>{rider.status}</strong>. Once an Admin approves your profile,
          you can go online and claim deliveries.
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {rider?.status === 'APPROVED' && (
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          {/* Available Packed Orders */}
          <section>
            <h2 className="text-base font-bold text-stone-900">
              Available Packed Orders ({availableOrders.length})
            </h2>
            {!rider.isOnline ? (
              <p className="mt-3 rounded-2xl border border-stone-200 bg-white p-6 text-xs text-stone-500">
                Switch to <strong>Online</strong> to see packed orders ready for pickup.
              </p>
            ) : availableOrders.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-stone-200 bg-white p-6 text-xs text-stone-500">
                No packed orders waiting right now. New orders appear live!
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {availableOrders.map((order) => (
                  <div
                    key={order._id}
                    className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">{order.store?.name}</span>
                      <span className="text-sm font-bold text-stone-900">₹{order.totalAmount}</span>
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      Pickup: {order.store?.address}, {order.store?.pincode}
                    </p>
                    <p className="text-xs text-stone-500">
                      Drop: {order.deliveryAddress?.street}, {order.deliveryAddress?.pincode}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAccept(order._id)}
                      className="mt-3 w-full rounded-full bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                    >
                      Accept Delivery
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* My Assigned Deliveries */}
          <section>
            <h2 className="text-base font-bold text-stone-900">
              My Deliveries ({myOrders.length})
            </h2>
            {myOrders.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-stone-200 bg-white p-6 text-xs text-stone-500">
                You haven’t claimed any deliveries yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {myOrders.map((order) => (
                  <div
                    key={order._id}
                    className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">
                        {order.store?.name} → {order.deliveryAddress?.fullName}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-800">
                        {order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      Drop: {order.deliveryAddress?.street}, {order.deliveryAddress?.area} (
                      {order.deliveryAddress?.pincode}) • {order.deliveryAddress?.phone}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-stone-700">
                      {order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING'
                        ? `Collect Cash: ₹${order.totalAmount}`
                        : `Prepaid (${order.paymentStatus})`}
                    </p>

                    {order.status === 'PACKED' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order._id, 'PICKED_UP')}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Mark Picked Up
                      </button>
                    )}

                    {order.status === 'PICKED_UP' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order._id, 'DELIVERED')}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Delivered
                      </button>
                    )}

                    {order.status === 'DELIVERED' && (
                      <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Navigation className="h-3.5 w-3.5" />
                        Completed
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
