import { Navigate, Route, Routes } from 'react-router-dom';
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
  const adminOnly = isLocalAdminHost() && adminUnlocked;
  return (
    <>
      <Routes>
        <Route path="/welcome" element={hasEntered ? <Navigate to={adminOnly ? "/admin" : "/"} replace /> : <LandingPage />} />
        <Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
        <Route element={<RequireEntry><Layout /></RequireEntry>}>
          <Route path="/" element={<FeedPage />} />
          <Route path="/store/:id" element={<StorePage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/vendor" element={<VendorPage />} />
          <Route path="/courier" element={<CourierPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastHost />
    </>
  );
}
