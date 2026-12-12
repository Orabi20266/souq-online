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
          {distanceKm !== undefined && (
            <span className="product-distance">
              <MapPin size={12} /> {formatDistance(distanceKm)}
            </span>
          )}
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
