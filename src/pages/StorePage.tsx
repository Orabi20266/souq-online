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
              {store.whatsapp && (
                <a
                  className="store-whatsapp-link"
                  href={`https://wa.me/${store.whatsapp.replace(/[^\d]/g, '')}?text=${encodeURIComponent('مرحباً ' + store.name + '، أريد الاستفسار عن منتجاتكم')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M20.52 3.48A11.94 11.94 0 0 0 12.02 0C5.39 0 .02 5.37.02 12c0 2.12.55 4.19 1.6 6.02L0 24l6.13-1.6A11.95 11.95 0 0 0 12.01 24h.01c6.62 0 12-5.37 12-12 0-3.2-1.25-6.21-3.5-8.52zM12.02 21.82h-.01a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.64.95.97-3.55-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.45-9.9 9.93-9.9 2.65 0 5.14 1.03 7.01 2.9a9.84 9.84 0 0 1 2.9 7.02c0 5.46-4.45 9.9-9.9 9.9zm5.44-7.42c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z"/>
                  </svg>
                  تواصل واتساب
                </a>
              )}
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
