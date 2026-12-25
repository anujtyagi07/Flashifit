import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { LogOut, MapPin, ShoppingBag, User, Zap } from 'lucide-react';
import { logoutUser } from '../features/auth/authSlice';
import { setDrawerOpen } from '../features/cart/cartSlice';

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { location } = useSelector((state) => state.location);
  const { items } = useSelector((state) => state.cart);
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white">
            <Zap className="h-4 w-4" />
          </span>
          <span className="text-lg font-bold tracking-tight text-stone-900">
            FLASH FIT
          </span>
        </Link>

        <Link
          to="/"
          className="flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:bg-stone-200 sm:px-3 sm:text-xs"
        >
          <MapPin className="h-3.5 w-3.5 text-stone-900" />
          <span className="max-w-24 truncate sm:max-w-none">
            {location ? `${location.pincode} • ${location.area}` : 'Delhi NCR'}
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/browse"
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
          >
            Shop
          </Link>
          {user?.role === 'CUSTOMER' && (
            <Link
              to="/orders"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
            >
              Orders
            </Link>
          )}

          {user ? (
            <>
              <Link
                to="/dashboard"
                className="flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-100"
              >
                <User className="h-3.5 w-3.5" />
                <span className="max-w-28 truncate">{user.name}</span>
                <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {user.role}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="flex h-9 items-center gap-1.5 rounded-full border border-stone-200 px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-full bg-stone-900 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800"
              >
                Join
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => dispatch(setDrawerOpen(true))}
            aria-label="Cart"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 text-stone-700 transition hover:bg-stone-100"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-stone-900 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
