import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, ShieldCheck } from 'lucide-react';

const ROLE_CONFIG = {
  CUSTOMER: {
    desc: 'Browse nearby Delhi NCR stores, add outfits to your cart, and track live deliveries.',
    cta: null,
  },
  STORE: {
    desc: 'Register your store profile, check approval status, manage inventory, and process incoming orders.',
    ctas: [
      { label: 'Store Onboarding & Status', to: '/store/onboarding' },
      { label: 'Manage Products & Stock', to: '/store/products' },
      { label: 'Manage Incoming Orders', to: '/store/orders' },
    ],
  },
  RIDER: {
    desc: 'Submit your vehicle & NCR zone details, go online, and deliver packed orders.',
    ctas: [
      { label: 'Rider Onboarding & Status', to: '/rider/onboarding' },
      { label: 'Open Delivery Console', to: '/rider/deliveries' },
    ],
  },
  ADMIN: {
    desc: 'Review pending stores & riders, approve or block accounts, and manage categories.',
    ctas: [{ label: 'Open Admin Controls', to: '/admin/approvals' }],
  },
};

export default function DashboardPage() {
  const { user } = useSelector((state) => state.auth);
  const config = ROLE_CONFIG[user.role] || ROLE_CONFIG.CUSTOMER;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
          <ShieldCheck className="h-4 w-4" />
          Authenticated via httpOnly JWT Cookie
        </div>

        <h1 className="mt-3 text-3xl font-bold text-stone-900">
          Hello, {user.name}
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          {user.email} • Role:{' '}
          <span className="font-semibold text-stone-900">{user.role}</span>
        </p>

        <div className="mt-6 rounded-2xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-700">
          <p>{config.desc}</p>
          {config.ctas && (
            <div className="mt-4 flex flex-wrap gap-3">
              {config.ctas.map((cta) => (
                <Link
                  key={cta.to}
                  to={cta.to}
                  className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
                >
                  {cta.label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
