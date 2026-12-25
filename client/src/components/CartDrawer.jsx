import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { clearCart, setDrawerOpen, updateQuantity } from '../features/cart/cartSlice';

export default function CartDrawer() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, storeName, drawerOpen } = useSelector((state) => state.cart);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 999 ? 0 : 40;
  const total = subtotal + deliveryFee;

  const handleCheckout = () => {
    dispatch(setDrawerOpen(false));
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => dispatch(setDrawerOpen(false))}
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-stone-900">Your Bag</h2>
                {storeName && <p className="text-xs text-stone-500">From {storeName}</p>}
              </div>
              <button
                type="button"
                onClick={() => dispatch(setDrawerOpen(false))}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 text-stone-300" />
                  <p className="mt-3 text-sm font-medium text-stone-600">Your bag is empty</p>
                  <p className="mt-1 text-xs text-stone-400">
                    Add outfits from one nearby store at a time.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size}-${item.color}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 p-3"
                    >
                      <div className="flex items-center gap-3">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="h-14 w-14 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-xl bg-stone-100" />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{item.title}</p>
                          <p className="text-xs text-stone-500">
                            {item.size} • {item.color} • ₹{item.price}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 rounded-full border border-stone-200 px-2 py-1">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateQuantity({
                                productId: item.productId,
                                size: item.size,
                                color: item.color,
                                delta: -1,
                              })
                            )
                          }
                          className="p-0.5 hover:text-stone-900"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateQuantity({
                                productId: item.productId,
                                size: item.size,
                                color: item.color,
                                delta: 1,
                              })
                            )
                          }
                          className="p-0.5 hover:text-stone-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-stone-200 p-5">
                <div className="space-y-1.5 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Fee {subtotal >= 999 ? '(Free over ₹999)' : ''}</span>
                    <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
                  </div>
                  <div className="flex justify-between pt-2 text-sm font-bold text-stone-900">
                    <span>Total</span>
                    <span>₹{total}</span>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => dispatch(clearCart())}
                    title="Clear bag"
                    className="rounded-full border border-stone-200 p-3 text-stone-500 hover:bg-stone-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="flex-1 rounded-full bg-stone-900 py-3 text-sm font-semibold text-white hover:bg-stone-800"
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
