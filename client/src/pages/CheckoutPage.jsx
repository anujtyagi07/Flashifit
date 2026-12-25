import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, Loader2, MapPin, ShoppingBag } from 'lucide-react';
import api from '../api/axios';
import { clearCart } from '../features/cart/cartSlice';
import { loadRazorpayScript } from '../utils/loadRazorpay';

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { items, storeName } = useSelector((state) => state.cart);
  const { pincode } = useSelector((state) => state.location);

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    pincode: pincode || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = subtotal >= 999 ? 0 : 40;
  const total = subtotal + deliveryFee;

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-stone-300" />
        <h1 className="mt-3 text-2xl font-bold text-stone-900">Your bag is empty</h1>
        <Link
          to="/browse"
          className="mt-5 inline-block rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Browse Fits
        </Link>
      </main>
    );
  }

  const orderItemsPayload = items.map((i) => ({
    productId: i.productId,
    size: i.size,
    color: i.color,
    quantity: i.quantity,
  }));

  const handleRazorpayCheckout = async () => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      setError('Failed to load Razorpay Checkout SDK. Check your internet connection.');
      setSubmitting(false);
      return;
    }

    const { data } = await api.post('/payments/razorpay/create-order', {
      items: orderItemsPayload,
      deliveryAddress: form,
    });

    const options = {
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: 'Flash Fit',
      description: `Order from ${storeName}`,
      order_id: data.razorpayOrderId,
      prefill: {
        name: form.fullName,
        email: user?.email || '',
        contact: form.phone,
      },
      handler: async (response) => {
        try {
          await api.post('/payments/razorpay/verify', {
            orderId: data.order._id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          dispatch(clearCart());
          navigate(`/orders/${data.order._id}`);
        } catch (err) {
          setError(err.response?.data?.message || 'Payment verification failed');
          setSubmitting(false);
        }
      },
      modal: {
        ondismiss: async () => {
          await api
            .post('/payments/razorpay/fail', {
              orderId: data.order._id,
              reason: 'Customer dismissed Razorpay modal',
            })
            .catch(() => {});
          setError('Payment cancelled. Reserved stock has been released.');
          setSubmitting(false);
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', async () => {
      await api
        .post('/payments/razorpay/fail', {
          orderId: data.order._id,
          reason: 'Razorpay payment failed',
        })
        .catch(() => {});
      setError('Payment failed. Reserved stock has been released.');
      setSubmitting(false);
    });
    rzp.open();
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (paymentMethod === 'RAZORPAY') {
        await handleRazorpayCheckout();
        return;
      }

      const { data } = await api.post('/orders', {
        items: orderItemsPayload,
        deliveryAddress: form,
      });

      dispatch(clearCart());
      navigate(`/orders/${data.order._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order');
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-stone-900">Checkout</h1>
      <p className="text-xs text-stone-500">Single-store order from {storeName}</p>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-5">
        <form
          onSubmit={handlePlaceOrder}
          className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm md:col-span-3"
        >
          <h2 className="text-base font-bold text-stone-900">Delivery Address (Delhi NCR)</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              House / Street / Landmark
            </label>
            <input
              type="text"
              required
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              placeholder="B-12, Hauz Khas Enclave"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-stone-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              NCR Pincode
            </label>
            <div className="relative mt-1">
              <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
              <input
                type="text"
                required
                maxLength={6}
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full rounded-xl border border-stone-300 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-stone-900"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Payment Method
            </label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {[
                { key: 'COD', label: 'Cash on Delivery', icon: Banknote },
                { key: 'RAZORPAY', label: 'Razorpay (Test Mode)', icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setPaymentMethod(m.key)}
                    className={`flex items-center gap-2 rounded-2xl border p-3.5 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {paymentMethod === 'RAZORPAY'
              ? `Pay ₹${total} with Razorpay`
              : `Place COD Order • ₹${total}`}
          </button>
        </form>

        <div className="h-fit rounded-3xl border border-stone-200 bg-white p-6 shadow-sm md:col-span-2">
          <h2 className="text-base font-bold text-stone-900">Order Summary</h2>
          <div className="mt-4 space-y-3 border-b border-stone-100 pb-4">
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex justify-between text-xs"
              >
                <span className="text-stone-700">
                  {item.title} ({item.size}/{item.color}) × {item.quantity}
                </span>
                <span className="font-semibold text-stone-900">
                  ₹{item.price * item.quantity}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-stone-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold text-stone-900">
              <span>Total Payable</span>
              <span>₹{total}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
