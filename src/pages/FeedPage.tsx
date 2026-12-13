import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Sparkles, TrendingUp, Heart, Clock, MapPin, Shuffle } from 'lucide-react';
import { useApp } from '../lib/store';
import { rankProducts, type FeedSort } from '../lib/ranking';
import { ProductCard } from '../components/ProductCard';
import { isProductVisible } from '../lib/expiry';
import { toast } from '../components/Toast';
import type { CategoryId } from '../lib/types';
import './FeedPage.css';

const sortOptions: { id: FeedSort; label: string; icon: typeof TrendingUp }[] = [
  { id: 'shuffle', label: 'عشوائي', icon: Shuffle },
  { id: 'most_ordered', label: 'الأكثر طلباً', icon: TrendingUp },
  { id: 'most_liked', label: 'الأكثر إعجاباً', icon: Heart },
  { id: 'nearest', label: 'الأقرب', icon: MapPin },
  { id: 'newest', label: 'الأحدث', icon: Clock },
];

export function FeedPage() {
  const { products, stores, categories, user, addToCart } = useApp();
  const [sort, setSort] = useState<FeedSort>('shuffle');
  // يتغيّر الترتيب العشوائي مع كل إعادة تحميل، ويبقى ثابتاً أثناء التصفح.
  const [feedSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000) + 1);
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [q, setQ] = useState('');

  const storeLocations = useMemo(() => {
    const m: Record<string, { id: string; label: string; address: string; lat: number; lng: number }> = {};
    for (const s of stores) m[s.id] = s.location;
    return m;
  }, [stores]);

  const visible = useMemo(() => {
    const filtered = products.filter((p) => {
      if (category !== 'all' && p.categoryId !== category) return false;
      if (q.trim()) {
        const hay = `${p.title} ${p.description} ${p.tags?.join(' ') || ''}`.toLowerCase();
        if (!hay.includes(q.trim().toLowerCase())) return false;
      }
      return true;
    });
    // Only show products from active stores in the public feed.
    const activeStoreIds = new Set(stores.filter(s => s.status === 'active').map(s => s.id));
    const visibleProducts = filtered.filter((p) => activeStoreIds.has(p.storeId) && isProductVisible(p));
    return rankProducts(visibleProducts, sort, { userLocation: user.location, storeLocations, seed: feedSeed });
  }, [products, stores, category, q, sort, user.location, storeLocations, feedSeed]);

  const handleAdd = (productId: string, title: string) => {
    addToCart(productId, 1);
    toast(`تمت إضافة "${title}" إلى السلة`, 'success');
  };

  return (
    <div className="feed-page">
      <section className="feed-hero">
        <div className="container feed-hero-inner">
          <div className="feed-hero-copy">
            <p className="feed-eyebrow">
              <Sparkles size={14} />
              اكتشف ما يريده الناس فعلاً
            </p>
            <h1 className="feed-title">كل ما تحتاجه من متاجر مدينتك، <span className="feed-title-accent">في مكان واحد.</span></h1>
            <p className="feed-sub">
              تصفح المنتجات بالصور والفيديو، رتّبها حسب الأكثر طلباً أو إعجاباً أو الأقرب إليك، واطلب مباشرة من المتجر.
            </p>
          </div>
          <div className="feed-search card">
            <Search size={18} className="feed-search-icon" />
            <input
              className="feed-search-input"
              placeholder="ابحث عن منتج أو وصف..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && <button className="feed-search-clear" onClick={() => setQ('')}>مسح</button>}
          </div>
        </div>
      </section>

      <div className="container feed-controls">
        <div className="feed-sort-row">
          <div className="feed-sort-label">
            <SlidersHorizontal size={16} />
            <span>ترتيب حسب</span>
          </div>
          <div className="feed-sort-tabs">
            {sortOptions.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  className={`sort-tab ${sort === opt.id ? 'active' : ''}`}
                  onClick={() => setSort(opt.id)}
                >
                  <Icon size={15} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="feed-cats">
          <button
            className={`cat-pill ${category === 'all' ? 'active' : ''}`}
            onClick={() => setCategory('all')}
          >
            <span className="cat-pill-icon">✦</span>
            <span>الكل</span>
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              className={`cat-pill ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              <span className="cat-pill-icon" style={{ background: category === c.id ? 'rgba(255,255,255,0.25)' : `${c.color}14`, color: category === c.id ? '#fff' : c.color }}>
                {catIcon(c.icon)}
              </span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="container">
        <div className="feed-result-bar">
          <span className="feed-result-count">{visible.length} منتج</span>
          <span className="feed-result-hint">
            {sort === 'most_ordered' && 'مرتبة حسب عدد الطلبات مع مراعاة الحداثة والتفاعل'}
            {sort === 'most_liked' && 'مرتبة حسب عدد الإعجابات مع مراعاة الجودة والحداثة'}
            {sort === 'nearest' && 'مرتبة حسب المسافة من موقعك الحالي'}
            {sort === 'newest' && 'أحدث المنتجات المضافة'}
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="empty" style={{ marginTop: 24 }}>
            <div className="empty-icon"><Search size={24} /></div>
            <h3>لا توجد منتجات مطابقة</h3>
            <p>جرّب تغيير الفئة أو كلمة البحث أو ترتيب العرض.</p>
          </div>
        ) : (
          <div className="feed-grid">
            {visible.map((p, idx) => {
              const store = stores.find((s) => s.id === p.storeId);
              const badge = idx === 0 && sort === 'most_ordered' ? 'الأكثر طلباً'
                : idx === 0 && sort === 'most_liked' ? 'الأكثر إعجاباً'
                : p.ordersCount > 1000 ? 'رائج' : undefined;
              return (
                <ProductCard
                  key={p.id}
                  product={p}
                  store={store}
                  distanceKm={p.distanceKm}
                  rankBadge={badge}
                  onAddToCart={() => handleAdd(p.id, p.title)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function catIcon(name: string): string {
  const map: Record<string, string> = {
    sparkles: '✦', shirt: '👕', utensils: '🍽️', coffee: '☕', store: '🏬', 'shopping-basket': '🧺', flower2: '✿',
  };
  return map[name] || '•';
}
