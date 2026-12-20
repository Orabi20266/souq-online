import { useMemo, useState } from 'react';
import { Plus, Package, TrendingUp, Heart, ShoppingBag, Pencil, Trash2, X, Image as ImageIcon, Clock } from 'lucide-react';
import { useApp } from '../lib/store';
import { formatPrice, formatRelativeTime, orderStatusMeta } from '../lib/format';
import type { OrderStatus, Product } from '../lib/types';
import { toast } from '../components/Toast';
import { formatRemaining, isExpiringSoon, POST_TTL_DAYS } from '../lib/expiry';
import { FancyCheck } from '../components/FancyCheck';
import './VendorPage.css';

const VENDOR_STORE_ID = 's2'; // demo: Napoli Pizza vendor

export function VendorPage() {
  const { products, orders, categories, addProduct, updateProduct, deleteProduct, updateOrderStatus, getStoreById } = useApp();
  const store = getStoreById(VENDOR_STORE_ID);
  const myProducts = products.filter((p) => p.storeId === VENDOR_STORE_ID);
  const myOrders = orders.filter((o) => o.storeId === VENDOR_STORE_ID);
  const [tab, setTab] = useState<'products' | 'orders' | 'add'>('products');
  const [editing, setEditing] = useState<Product | null>(null);

  const stats = useMemo(() => ({
    orders: myOrders.length,
    revenue: myOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0),
    likes: myProducts.reduce((s, p) => s + p.likesCount, 0),
    products: myProducts.length,
  }), [myOrders, myProducts]);

  const onSaveNew = (data: Partial<Product>) => {
    if (!data.title || !data.price) { toast('أكمل عنوان المنتج والسعر', 'error'); return; }
    addProduct({
      storeId: VENDOR_STORE_ID,
      categoryId: (data.categoryId as Product['categoryId']) || store?.categoryId || 'restaurant',
      title: data.title,
      description: data.description || '',
      price: Number(data.price),
      oldPrice: data.oldPrice ? Number(data.oldPrice) : undefined,
      currency: 'ILS',
      mediaUrl: data.mediaUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&h=1200&fit=crop&auto=format',
      mediaType: 'image',
      stock: Number(data.stock ?? 10),
    });
    toast('تم نشر المنتج بنجاح', 'success');
    setTab('products');
  };

  const onSaveEdit = (data: Partial<Product>) => {
    if (!editing) return;
    updateProduct(editing.id, {
      title: data.title, description: data.description, price: Number(data.price),
      oldPrice: data.oldPrice ? Number(data.oldPrice) : undefined,
      stock: Number(data.stock ?? 0), mediaUrl: data.mediaUrl, categoryId: data.categoryId as Product['categoryId'],
    });
    toast('تم تحديث المنتج', 'success');
    setEditing(null);
  };

  return (
    <div className="container vendor-page">
      <div className="page-head page-head-row">
        <div>
          <p className="vendor-kicker">لوحة التاجر</p>
          <h1 className="section-title">{store?.name}</h1>
          <p className="section-sub">أدر منتجاتك واستقبل الطلبات وتابع أداء متجرك.</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setEditing(null); setTab('add'); }}>
          <Plus size={18} /> منتج جديد
        </button>
      </div>

      <div className="vendor-stats">
        <StatCard icon={ShoppingBag} label="إجمالي الطلبات" value={stats.orders.toLocaleString('ar-SA')} tone="brand" />
        <StatCard icon={TrendingUp} label="المبيعات" value={formatPrice(stats.revenue)} tone="green" />
        <StatCard icon={Heart} label="إجمالي الإعجابات" value={stats.likes.toLocaleString('ar-SA')} tone="pink" />
        <StatCard icon={Package} label="المنتجات النشطة" value={stats.products.toLocaleString('ar-SA')} tone="gold" />
      </div>

      <div className="vendor-tabs">
        <button className={`orders-tab ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>المنتجات</button>
        <button className={`orders-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>الطلبات <span className="tab-count">{myOrders.length}</span></button>
        {tab === 'add' && <button className={`orders-tab active`}>إضافة منتج</button>}
      </div>

      {tab === 'products' && (
        <div className="vendor-products card">
          <div className="vendor-notice">
            <Clock size={16} />
            <span>كل منشور يبقى <strong>{POST_TTL_DAYS} أيام</strong> ثم يُحذف تلقائياً، أو عند نفاد الكمية. ثبّت المنتج (📌) إذا أردت إبقاءه دون حذف.</span>
          </div>
          <div className="vendor-table-wrap">
            <table className="vendor-table">
              <thead>
                <tr>
                  <th>المنتج</th>
                  <th>السعر</th>
                  <th>المخزون</th>
                  <th>الإعجابات</th>
                  <th>الطلبات</th>
                  <th>الانتهاء</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {myProducts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="vendor-product-cell">
                        <img src={p.mediaUrl} alt="" className="vendor-product-img" />
                        <div>
                          <div className="vendor-product-name">{p.title}</div>
                          <div className="vendor-product-sub">{categories.find(c=>c.id===p.categoryId)?.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">{formatPrice(p.price)}</td>
                    <td>{p.stock}</td>
                    <td>{p.likesCount}</td>
                    <td>{p.ordersCount}</td>
                    <td>
                      <div className="pin-cell">
                        <FancyCheck
                          checked={Boolean(p.pinned)}
                          onChange={(next) => {
                            updateProduct(p.id, { pinned: next });
                            toast(next ? 'تم تثبيت المنتج (لن يُحذف تلقائياً)' : 'تم إلغاء التثبيت — سيُحذف بعد ٧ أيام من نشره', 'success');
                          }}
                          label={p.pinned ? 'مثبّت' : 'تثبيت'}
                          title={p.pinned ? 'إلغاء التثبيت' : 'تثبيت المنشور (لا يُحذف بعد ٧ أيام)'}
                        />
                        {!p.pinned && (
                          <span className={`pin-remaining ${isExpiringSoon(p) ? 'soon' : ''}`}>{formatRemaining(p)}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="row-action" onClick={() => { setEditing(p); setTab('add'); }} aria-label="تعديل" title="تعديل"><Pencil size={15} /></button>
                        <button className="row-action danger" onClick={() => { if (window.confirm('حذف المنتج؟')) { deleteProduct(p.id); toast('تم حذف المنتج'); } }} aria-label="حذف" title="حذف"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="vendor-orders">
          {myOrders.length === 0 ? <div className="empty"><h3>لا توجد طلبات بعد</h3></div> : (
            myOrders.map((o) => (
              <div key={o.id} className="vendor-order card">
                <div className="vendor-order-top">
                  <div>
                    <div className="order-number-row">
                      <span className="order-number">{o.number}</span>
                      <span className="status-pill" style={{ color: orderStatusMeta[o.status].color, background: orderStatusMeta[o.status].bg }}>
                        <span className="status-dot" />{orderStatusMeta[o.status].label}
                      </span>
                    </div>
                    <div className="order-card-meta">
                      <span>العميل: {o.customerName}</span>
                      <span>{formatRelativeTime(o.placedAt)}</span>
                      <span>{o.paymentMethod === 'cod' ? 'دفع عند الاستلام' : 'محفظة'}</span>
                    </div>
                  </div>
                  <span className="order-total">{formatPrice(o.total)}</span>
                </div>
                <div className="vendor-order-items">
                  {o.items.map((it, i) => <span key={i} className="vendor-order-item">{it.title} × {it.quantity}</span>)}
                </div>
                <VendorOrderActions status={o.status} onChange={(s) => { const r = updateOrderStatus(o.id, s, 'vendor'); if (!r.ok) toast(r.error || 'تعذر التحديث', 'error'); else toast('تم تحديث حالة الطلب', 'success'); }} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'add' && (
        <ProductForm
          key={editing?.id || 'new'}
          initial={editing}
          categories={categories}
          onCancel={() => { setEditing(null); setTab('products'); }}
          onSave={editing ? onSaveEdit : onSaveNew}
        />
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, tone }: { icon: typeof Package; label: string; value: string; tone: string }) {
  return (
    <div className="stat-card card">
      <span className={`stat-icon tone-${tone}`}><Icon size={20} /></span>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

function VendorOrderActions({ status, onChange }: { status: OrderStatus; onChange: (s: OrderStatus) => void }) {
  const actions: Partial<Record<OrderStatus, { label: string; next: OrderStatus; primary?: boolean }[]>> = {
    pending: [{ label: 'قبول الطلب', next: 'accepted_by_store', primary: true }, { label: 'رفض', next: 'cancelled' }],
    accepted_by_store: [{ label: 'بدء التجهيز', next: 'preparing', primary: true }],
    preparing: [{ label: 'جاهز للاستلام', next: 'ready_for_pickup', primary: true }],
  };
  const opts = actions[status];
  if (!opts) return <div className="vendor-order-hint">{status === 'ready_for_pickup' ? 'بانتظار قبول سائق التوصيل.' : status === 'cancelled' ? 'تم إلغاء الطلب.' : 'الطلب في مرحلة التوصيل.'}</div>;
  return (
    <div className="vendor-order-actions">
      {opts.map((a) => (
        <button key={a.next} className={`btn btn-sm ${a.primary ? 'btn-primary' : 'btn-outline'}`} onClick={() => onChange(a.next)}>{a.label}</button>
      ))}
    </div>
  );
}

function ProductForm({ initial, categories, onCancel, onSave }: { initial: Product | null; categories: {id:string;name:string}[]; onCancel: () => void; onSave: (d: Partial<Product>) => void }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    price: initial?.price?.toString() || '',
    oldPrice: initial?.oldPrice?.toString() || '',
    stock: initial?.stock?.toString() || '10',
    categoryId: initial?.categoryId || 'restaurant',
    mediaUrl: initial?.mediaUrl || '',
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="card product-form">
      <div className="product-form-head">
        <div>
          <h2 className="section-title" style={{ fontSize: 20 }}>{initial ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h2>
          <p className="section-sub">أدخل بيانات المنتج كما ستظهر للمشتري في القائمة.</p>
        </div>
        <button className="icon-btn" onClick={onCancel} aria-label="إغلاق"><X size={18} /></button>
      </div>
      <div className="form-grid">
        <label className="field"><span className="field-label">اسم المنتج *</span><input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="مثال: بيتزا مارجريتا" /></label>
        <label className="field"><span className="field-label">الفئة</span>
          <select className="input" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field field-full"><span className="field-label">وصف المنتج</span><textarea className="input textarea" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="وصف قصير وواضح..." /></label>
        <label className="field"><span className="field-label">السعر (₪) *</span><input className="input" type="number" min="0" value={form.price} onChange={(e) => set('price', e.target.value)} /></label>
        <label className="field"><span className="field-label">السعر قبل الخصم (اختياري)</span><input className="input" type="number" min="0" value={form.oldPrice} onChange={(e) => set('oldPrice', e.target.value)} /></label>
        <label className="field"><span className="field-label">المخزون</span><input className="input" type="number" min="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} /></label>
        <label className="field"><span className="field-label">رابط الصورة</span><input className="input" value={form.mediaUrl} onChange={(e) => set('mediaUrl', e.target.value)} placeholder="https://..." /></label>
      </div>
      <div className="form-media-hint"><ImageIcon size={16} /> يدعم MVP روابط الصور. (الفيديو/الرفع المباشر في النسخة الكاملة عبر تخزين ملفات).</div>
      <div className="form-actions">
        <button className="btn btn-primary" onClick={() => onSave({ ...form, price: Number(form.price), oldPrice: form.oldPrice ? Number(form.oldPrice) : undefined, stock: Number(form.stock), categoryId: form.categoryId as Product['categoryId'] })}>{initial ? 'حفظ التعديلات' : 'نشر المنتج'}</button>
        <button className="btn btn-outline" onClick={onCancel}>إلغاء</button>
      </div>
    </div>
  );
}
