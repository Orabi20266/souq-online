import { isProductVisible } from '../lib/expiry';
import { useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, BadgeCheck, Star, ArrowRight, Package } from 'lucide-react';
import { useApp } from '../lib/store';
import { ProductCard } from '../components/ProductCard';
import { toast } from '../components/Toast';
import { formatDistance } from '../lib/geo';
import { distanceKm } from '../lib/geo';
import './StorePage.css';

export function StorePage() {
  const { id } = useParams();
  const { stores, products, addToCart, user } = useApp();
  const store = stores.find((s) => s.id === id);

  const storeProducts = useMemo(() => products.filter((p) => p.storeId === id && isProductVisible(p)), [products, id]);
  if (!store) {
    return (
      <div className="container" style={{ padding: '48px 0' }}>
        <div className="empty">
          <h3>المتجر غير موجود</h3>
          <p>قد يكون الرابط غير صحيح.</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>العودة للرئيسية</Link>
        </div>
      </div>
    );
  }
  if (store.status !== 'active') {
    return (
      <div className="container" style={{ padding: '48px 0' }}>
        <div className="empty">
          <h3>هذا المتجر قيد المراجعة</h3>
          <p>سيظهر المتجر للزبائن بعد موافقة الإدارة وتفعيل الاشتراك.</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>العودة للرئيسية</Link>
        </div>
      </div>
    );
  }

  const dist = distanceKm(user.location, store.location);

  return (
    <div className="store-page">
      <div className="store-cover">
        <img src={store.cover} alt="" className="store-cover-img" />
        <div className="store-cover-overlay" />
        <div className="container store-cover-inner">
          <Link to="/" className="back-link"><ArrowRight size={16} /> العودة للرئيسية</Link>
        </div>
      </div>

      <div className="container store-header card">
        <div className="store-header-main">
          <img src={store.logo} alt={store.name} className="store-logo" />
          <div className="store-header-info">
            <div className="store-name-row">
              <h1 className="store-name">{store.name}</h1>
              {store.verified && <span className="verified-badge"><BadgeCheck size={16} /> موثّق</span>}
            </div>
            <p className="store-desc">{store.description}</p>
            <div className="store-meta-row">
              <span className="store-meta"><Star size={14} className="star" /> {store.rating} تقييم</span>
              <span className="store-meta"><Package size={14} /> {store.ordersCount.toLocaleString('ar-SA')} طلب</span>
              <span className="store-meta"><MapPin size={14} /> {store.location.address} · {formatDistance(dist)}</span>
            </div>
          </div>
        </div>
        <div className="store-header-side">
          <div className="store-stat">
            <span className="store-stat-value">{storeProducts.length}</span>
            <span className="store-stat-label">منتج</span>
          </div>
        </div>
      </div>

      <div className="container store-products-section">
        <div className="page-head-row" style={{ marginBottom: 18 }}>
          <div>
            <h2 className="section-title">منتجات {store.name}</h2>
            <p className="section-sub">تصفح جميع منتجات المتجر واطلب مباشرة.</p>
          </div>
        </div>
        {storeProducts.length === 0 ? (
          <div className="empty"><h3>لا توجد منتجات حالياً</h3><p>سيضيف التاجر منتجات قريباً.</p></div>
        ) : (
          <div className="feed-grid">
            {storeProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                store={store}
                distanceKm={dist}
                onAddToCart={() => { addToCart(p.id, 1); toast(`تمت إضافة "${p.title}" إلى السلة`, 'success'); }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
