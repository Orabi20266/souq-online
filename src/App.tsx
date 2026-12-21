import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { isLocalAdminHost } from './lib/adminAccess';
import { Layout } from './components/Layout';
import { FeedPage } from './pages/FeedPage';
import { StorePage } from './pages/StorePage';
import { CartPage } from './pages/CartPage';
import { OrdersPage } from './pages/OrdersPage';
import { VendorPage } from './pages/VendorPage';
import { CourierPage } from './pages/CourierPage';
import { AdminPage } from './pages/AdminPage';
import { LandingPage } from './pages/LandingPage';
import { ToastHost } from './components/Toast';
import { useApp } from './lib/store';

function RequireEntry({ children }: { children: JSX.Element }) {
  const { hasEntered } = useApp();
  if (!hasEntered) return <Navigate to="/welcome" replace />;
  return children;
}

function RequireAdmin({ children }: { children: JSX.Element }) {
  const { adminUnlocked } = useApp();
  // صفحة الإدارة محلية فقط ولا تعمل على الرابط العام.
  if (!isLocalAdminHost()) return <Navigate to="/" replace />;
  if (!adminUnlocked) return <Navigate to="/welcome?admin=1" replace />;
  return children;
}

export default function App() {
  const { hasEntered, adminUnlocked } = useApp();
  const location = useLocation();
  const localAdmin = isLocalAdminHost();
  const adminOnly = localAdmin && adminUnlocked;
  // الاختصار يفتح /welcome?admin=1: يجب أن تظهر شاشة دخول الإدارة دائماً،
  // حتى لو كان الزائر قد دخل الموقع سابقاً (hasEntered = true).
  const params = new URLSearchParams(location.search);
  const adminLogin = localAdmin && params.get('admin') === '1';
  // أزرار التسجيل أعلى الشاشة تفتح نموذج التسجيل حتى لو كان الزائر قد دخل سابقاً.
  const registerIntent = ['signup', 'store', 'courier'].includes(params.get('register') || '');
  return (
    <>
      <Routes>
        <Route
          path="/welcome"
          element={
            adminLogin
              ? adminUnlocked
                ? <Navigate to="/admin" replace />
                : <LandingPage />
              : registerIntent
                ? <LandingPage />
                : hasEntered
                  ? <Navigate to={adminOnly ? "/admin" : "/"} replace />
                  : <LandingPage />
          }
        />
        <Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
        <Route element={<RequireEntry><Layout /></RequireEntry>}>
          <Route path="/" element={adminOnly ? <Navigate to="/admin" replace /> : <FeedPage />} />
          <Route path="/store/:id" element={adminOnly ? <Navigate to="/admin" replace /> : <StorePage />} />
          <Route path="/cart" element={adminOnly ? <Navigate to="/admin" replace /> : <CartPage />} />
          <Route path="/orders" element={adminOnly ? <Navigate to="/admin" replace /> : <OrdersPage />} />
          <Route path="/vendor" element={adminOnly ? <Navigate to="/admin" replace /> : <VendorPage />} />
          <Route path="/courier" element={adminOnly ? <Navigate to="/admin" replace /> : <CourierPage />} />
          <Route path="*" element={<Navigate to={adminOnly ? "/admin" : "/"} replace />} />
        </Route>
      </Routes>
      <ToastHost />
    </>
  );
}
