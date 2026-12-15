import { Heart, ShoppingCart, Store, BadgeCheck, Flame, TrendingUp, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Product, Store as StoreType } from '../lib/types';
import { formatPrice } from '../lib/format';
import { formatDistance } from '../lib/geo';
import { useApp } from '../lib/store';
import './ProductCard.css';

interface Props {
  product: Product;
  store: StoreType | undefined;
  distanceKm?: number;
  rankBadge?: string;
  onAddToCart: () => void;
}

export function ProductCard({ product, store, distanceKm, rankBadge, onAddToCart }: Props) {
  const { user, toggleLike, toggleSave } = useApp();
  const liked = user.likedProductIds.includes(product.id);
  const saved = user.savedProductIds.includes(product.id);

  return (
    <article className="product-card card">
      <div className="product-media">
        {product.mediaType === 'video' ? (
          <video src={product.mediaUrl} poster={product.poster} muted loop playsInline autoPlay />
        ) : (
          <img src={product.mediaUrl} alt={product.title} loading="lazy" />
        )}
        <div className="product-media-overlay" />
        <div className="product-media-top">
          <div className="product-badges">
            {rankBadge && (
              <span className="p-badge p-badge-hot">
                <Flame size={11} /> {rankBadge}
              </span>
            )}
            {product.oldPrice && (
              <span className="p-badge p-badge-sale">
                خصم {Math.round((1 - product.price / product.oldPrice) * 100)}%
              </span>
            )}
          </div>
          <button
            className={`save-btn ${saved ? 'active' : ''}`}
            onClick={() => toggleSave(product.id)}
            aria-label={saved ? 'إزالة من المحفوظات' : 'حفظ المنتج'}
            title="حفظ"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>

        <div className="product-media-actions">
          <button
            className={`media-action ${liked ? 'liked' : ''}`}
            onClick={() => toggleLike(product.id)}
            aria-label="إعجاب"
          >
            <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
            <span className="media-action-count">{product.likesCount}</span>
          </button>
        </div>
      </div>

      <div className="product-body">
        <div className="product-store-row">
          {store && (
            <Link to={`/store/${store.id}`} className="product-store-link">
              <img src={store.logo} alt="" className="product-store-avatar" />
              <span className="product-store-name">{store.name}</span>
              {store.verified && <BadgeCheck size={14} className="verified-icon" />}
            </Link>
          )}
          <div className="product-store-meta">
            {distanceKm !== undefined && (
              <span className="product-distance">
                <MapPin size={12} /> {formatDistance(distanceKm)}
              </span>
            )}
            {store?.whatsapp && (
              <a
                className="product-whatsapp-btn"
                href={`https://wa.me/${store.whatsapp.replace(/[^\d]/g, '')}?text=${encodeURIComponent('مرحباً، أنا مهتم بمنتج: ' + product.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`تواصل واتساب مع ${store.name}`}
                title="تواصل عبر واتساب"
                onClick={(e) => e.stopPropagation()}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.52 3.48A11.94 11.94 0 0 0 12.02 0C5.39 0 .02 5.37.02 12c0 2.12.55 4.19 1.6 6.02L0 24l6.13-1.6A11.95 11.95 0 0 0 12.01 24h.01c6.62 0 12-5.37 12-12 0-3.2-1.25-6.21-3.5-8.52zM12.02 21.82h-.01a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.64.95.97-3.55-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.45-9.9 9.93-9.9 2.65 0 5.14 1.03 7.01 2.9a9.84 9.84 0 0 1 2.9 7.02c0 5.46-4.45 9.9-9.9 9.9zm5.44-7.42c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z"/>
                </svg>
                واتساب
              </a>
            )}
          </div>
        </div>

        <h3 className="product-title">{product.title}</h3>
        <p className="product-desc">{product.description}</p>

        <div className="product-meta">
          <span className="meta-pill">
            <TrendingUp size={12} /> {product.ordersCount.toLocaleString('ar-SA')} طلب
          </span>
          <span className="meta-pill soft-pill">
            {product.stock > 0 ? `متوفر (${product.stock})` : 'نفد المخزون'}
          </span>
        </div>

        <div className="product-footer">
          <div className="product-price">
            <span className="price-current">{formatPrice(product.price)}</span>
            {product.oldPrice && <span className="price-old">{formatPrice(product.oldPrice)}</span>}
          </div>
          <div className="product-cta-row">
            <button className="btn btn-primary btn-sm add-cart-btn" onClick={onAddToCart} disabled={product.stock <= 0}>
              <ShoppingCart size={16} />
              <span>أضف للسلة</span>
            </button>
            {store && (
              <Link to={`/store/${store.id}`} className="btn btn-outline btn-sm store-visit-btn" aria-label="زيارة المتجر">
                <Store size={16} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
