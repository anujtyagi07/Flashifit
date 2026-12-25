import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import AiAssistantWidget from './components/AiAssistantWidget';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import BrowsePage from './pages/BrowsePage';
import ProductDetailPage from './pages/ProductDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import StoreOnboardingPage from './pages/StoreOnboardingPage';
import StoreProductsPage from './pages/StoreProductsPage';
import StoreOrdersPage from './pages/StoreOrdersPage';
import RiderOnboardingPage from './pages/RiderOnboardingPage';
import RiderDeliveriesPage from './pages/RiderDeliveriesPage';
import AdminApprovalsPage from './pages/AdminApprovalsPage';
import NotFoundPage from './pages/NotFoundPage';
import { fetchCurrentUser } from './features/auth/authSlice';

export default function App() {
  const dispatch = useDispatch();

  // Restore session from httpOnly cookie on initial load / refresh
  useEffect(() => {
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-stone-50 text-stone-900">
        <Navbar />
        <CartDrawer />
        <AiAssistantWidget />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute>
                <OrderDetailPage />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/store/onboarding"
            element={
              <ProtectedRoute allowedRoles={['STORE']}>
                <StoreOnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/store/products"
            element={
              <ProtectedRoute allowedRoles={['STORE']}>
                <StoreProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/store/orders"
            element={
              <ProtectedRoute allowedRoles={['STORE']}>
                <StoreOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rider/onboarding"
            element={
              <ProtectedRoute allowedRoles={['RIDER']}>
                <RiderOnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rider/deliveries"
            element={
              <ProtectedRoute allowedRoles={['RIDER']}>
                <RiderDeliveriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/approvals"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
