import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus, ShoppingBag, MapPin, CreditCard, Banknote, ArrowLeft } from 'lucide-react';
import { useApp } from '../lib/store';
import { formatPrice } from '../lib/format';
import { distanceKm } from '../lib/geo';
import { toast } from '../components/Toast';
import './CartPage.css';

export function CartPage() {
  const { cart, products, stores, user, updateCartQty, removeFromCart, placeOrder, cartTotal } = useApp();
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'wallet'>('cod');
  const [address, setAddress] = useState(user.location.address);
  const [placing, setPlacing] = useState(false);
  const navigate = useNavigate();

  // Group by store for display (checkout uses single-store in MVP)
  const storeId = cart[0]?.storeId;
  const store = stores.find((s) => s.id === storeId);
  const deliveryFee = store ? Math.max(10, Math.round(distanceKm(store.location, user.location) * 2.5)) : 0;
  const mixedStores = new Set(cart.map((c) => c.storeId)).size > 1;

  const handlePlace = () => {
    if (cart.length === 0) return;
    if (!address.trim()) { toast('يرجى إدخال عنوان التوصيل', 'error'); return; }
    setPlacing(true);
    const order = placeOrder({
      paymentMethod,
      address: { ...user.location, id: `addr-${Date.now()}`, label: 'عنوان التوصيل', address },
    });
    setPlacing(false);
    if (order) {
      toast(`تم إنشاء الطلب ${order.number} بنجاح`, 'success');
      navigate('/orders');
    } else {
      toast('تعذر إنشاء الطلب. تأكد من السلة.', 'error');
    }
  };

  if (cart.length === 0) {
    return (
      <div className="container cart-page">
        <div className="page-head">
          <h1 className="section-title">السلة</h1>
          <p className="section-sub">مراجعة منتجاتك قبل تأكيد الطلب.</p>
        </div>
        <div className="empty">
          <div className="empty-icon"><ShoppingBag size={24} /></div>
          <h3>سلتك فارغة</h3>
          <p>أضف منتجات من الصفحة الرئيسية لتبدأ الطلب.</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: 18 }}>تصفح المنتجات</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container cart-page">
      <div className="page-head">
        <h1 className="section-title">السلة</h1>
        <p className="section-sub">مراجعة منتجاتك وتأكيد عنوان التوصيل وطريقة الدفع.</p>
      </div>

      {mixedStores && (
        <div className="cart-notice">
          <strong>ملاحظة MVP:</strong> سيتم إنشاء الطلب للمنتجات التابعة لـ <strong>{store?.name}</strong> في هذا الطلب. (النظام الكامل يقسم الطلب تلقائياً حسب المتجر.)
        </div>
      )}

      <div className="cart-layout">
        <div className="cart-items card">
          <div className="cart-items-head">
            <span>المنتجات ({cart.length})</span>
            {store && <Link to={`/store/${store.id}`} className="cart-store-link">من {store.name}</Link>}
          </div>
          {cart.map((item) => {
            const p = products.find((pr) => pr.id === item.productId);
            return (
              <div key={item.productId} className="cart-item">
                <img src={item.mediaUrl} alt={item.title} className="cart-item-img" />
                <div className="cart-item-body">
                  <div className="cart-item-top">
                    <div>
                      <h3 className="cart-item-title">{item.title}</h3>
                      <p className="cart-item-price">{formatPrice(item.price)}</p>
                    </div>
                    <button className="cart-remove" onClick={() => removeFromCart(item.productId)} aria-label="حذف">
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <div className="cart-item-bottom">
                    <div className="qty-control">
                      <button className="qty-btn" onClick={() => updateCartQty(item.productId, item.qty - 1)} aria-label="تقليل"><Minus size={14} /></button>
                      <span className="qty-value">{item.qty}</span>
                      <button className="qty-btn" onClick={() => updateCartQty(item.productId, item.qty + 1)} aria-label="زيادة" disabled={p ? item.qty >= p.stock : false}><Plus size={14} /></button>
                    </div>
                    <span className="cart-line-total">{formatPrice(item.price * item.qty)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="cart-side">
          <div className="card cart-box">
            <h2 className="cart-box-title"><MapPin size={18} /> عنوان التوصيل</h2>
            <label className="field-label" htmlFor="addr">العنوان</label>
            <input id="addr" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="الحي، الشارع، وصف مختصر" />
            <p className="field-hint">في النسخة الكاملة: تحديد الموقع على الخريطة + حفظ العناوين.</p>
          </div>

          <div className="card cart-box">
            <h2 className="cart-box-title"><CreditCard size={18} /> طريقة الدفع</h2>
            <div className="pay-options">
              <label className={`pay-option ${paymentMethod === 'cod' ? 'active' : ''}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
                <span className="pay-option-icon"><Banknote size={18} /></span>
                <span className="pay-option-body">
                  <span className="pay-option-title">الدفع عند الاستلام</span>
                  <span className="pay-option-sub">ادفع نقداً عند وصول الطلب</span>
                </span>
              </label>
              <label className={`pay-option ${paymentMethod === 'wallet' ? 'active' : ''}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'wallet'} onChange={() => setPaymentMethod('wallet')} />
                <span className="pay-option-icon"><CreditCard size={18} /></span>
                <span className="pay-option-body">
                  <span className="pay-option-title">محفظة رقمية</span>
                  <span className="pay-option-sub">جاهزة للربط (MVP تجريبي)</span>
                </span>
              </label>
            </div>
          </div>

          <div className="card cart-box">
            <h2 className="cart-box-title">ملخص الطلب</h2>
            <div className="summary-rows">
              <div className="summary-row"><span>المجموع الفرعي</span><span>{formatPrice(cartTotal)}</span></div>
              <div className="summary-row"><span>رسوم التوصيل (تقديري)</span><span>{formatPrice(deliveryFee)}</span></div>
              <div className="summary-row total"><span>الإجمالي</span><span>{formatPrice(cartTotal + deliveryFee)}</span></div>
            </div>
            <button className="btn btn-primary btn-block" style={{ marginTop: 18 }} onClick={handlePlace} disabled={placing}>
              {placing ? 'جارٍ إنشاء الطلب...' : 'تأكيد الطلب'}
            </button>
            <Link to="/" className="continue-link"><ArrowLeft size={14} /> متابعة التسوق</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
