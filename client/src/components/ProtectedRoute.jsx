import { useSelector } from 'react-redux';
import { Navigate, Link } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';

/**
 * Guards routes that require authentication (and optionally specific roles).
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, initialized } = useSelector((state) => state.auth);

  if (!initialized) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-stone-500" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-stone-900">Access Denied</h2>
        <p className="mt-1 text-sm text-stone-600">
          Your account role ({user.role}) does not have permission to view this page.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-full bg-stone-900 px-5 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return children;
}
