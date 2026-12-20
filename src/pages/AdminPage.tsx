import { useMemo, useState } from 'react';
import { Shield, Store, BadgeCheck, XCircle, CheckCircle2, Clock, ShoppingBag, Truck, AlertTriangle, Lock, Power } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { formatPlanRemaining, formatPrice, formatRelativeTime, isPlanEndingSoon, orderStatusMeta } from '../lib/format';
import { toast } from '../components/Toast';
import './AdminPage.css';

export function AdminPage() {
  const { orders, stores, products, couriers, reviewCourierKyc, reviewStore, setStoreSuspended, removeStore, setCourierSuspended, removeCourier, lockAdmin } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState<'kyc' | 'orders' | 'stores'>('stores');

  const stats = useMemo(() => {
    const gmv = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
    const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
    const pendingKyc = couriers.filter((c) => c.kycStatus === 'submitted' || c.kycStatus === 'under_review').length;
    const pendingStores = stores.filter((s) => s.status === 'pending_review').length;
    return { gmv, orders: orders.length, activeOrders, stores: stores.length, products: products.length, pendingKyc, pendingStores };
  }, [orders, stores, products, couriers]);

  return (
    <div className="container admin-page">
      <div className="page-head page-head-row">
        <div>
          <p className="vendor-kicker">لوحة مدير المنصة</p>
          <h1 className="section-title">إدارة سوق أونلاين</h1>
          <p className="section-sub">مراجعة التحقق من السائقين، متابعة الطلبات، وإدارة المتاجر.</p>
        </div>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => { lockAdmin(); nav('/welcome?admin=1', { replace: true }); }}
        >
          <Lock size={15} /> قفل الإدارة
        </button>
      </div>

      <div className="admin-stats">
        <div className="stat-card card"><span className="stat-icon tone-brand"><ShoppingBag size={20} /></span><div><div className="stat-value">{stats.orders}</div><div className="stat-label">إجمالي الطلبات</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-green"><TrendingUpIcon /></span><div><div className="stat-value">{formatPrice(stats.gmv)}</div><div className="stat-label">إجمالي المبيعات (GMV)</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-gold"><Store size={20} /></span><div><div className="stat-value">{stats.pendingStores}</div><div className="stat-label">متاجر بانتظار الموافقة</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-pink"><Truck size={20} /></span><div><div className="stat-value">{stats.pendingKyc}</div><div className="stat-label">طلبات KYC معلقة</div></div></div>
      </div>

      <div className="vendor-tabs">
        <button className={`orders-tab ${tab === 'stores' ? 'active' : ''}`} onClick={() => setTab('stores')}>طلبات المتاجر {stats.pendingStores > 0 && <span className="tab-count">{stats.pendingStores}</span>}</button>
        <button className={`orders-tab ${tab === 'kyc' ? 'active' : ''}`} onClick={() => setTab('kyc')}>التحقق من السائقين (KYC) {stats.pendingKyc > 0 && <span className="tab-count">{stats.pendingKyc}</span>}</button>
        <button className={`orders-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>الطلبات</button>
      </div>

      {tab === 'kyc' && (
        <div className="admin-kyc-list">
          {couriers.map((c) => (
            <div key={c.id} className="card kyc-review-card">
              <div className="kyc-review-main">
                <div className="kyc-avatar"><Truck size={20} /></div>
                <div className="kyc-review-info">
                  <div className="kyc-review-name-row">
                    <h3 className="kyc-review-name">{c.name}</h3>
                    <KycStatusPill status={c.kycStatus} />
                    {c.isSuspended && (
                      <span className="status-pill" style={{ background: '#fee2e2', color: '#b91c1c' }}><span className="status-dot" />موقوف</span>
                    )}
                  </div>
                  <div className="kyc-review-meta">
                    <span>الهاتف: {c.phone}</span>
                    <span>المركبة: {c.vehicle}</span>
                    <span>رقم الهوية: {c.idNumber || '—'}</span>
                  </div>
                  <div className="kyc-review-meta">
                    <span>أمامي: {c.idFrontName || 'لم يُرفع'}</span>
                    <span>خلفي: {c.idBackName || 'لم يُرفع'}</span>
                    <span>الموقع: {c.location.address}</span>
                  </div>
                </div>
              </div>
              <div className="kyc-review-actions">
                {c.kycStatus !== 'approved' && (
                  <button className="btn btn-primary btn-sm" onClick={() => { reviewCourierKyc(c.id, 'approved'); toast(`تم اعتماد ${c.name}`, 'success'); }}>
                    <CheckCircle2 size={15} /> اعتماد
                  </button>
                )}
                {c.kycStatus !== 'rejected' && (
                  <button className="btn btn-outline btn-sm" onClick={() => { reviewCourierKyc(c.id, 'rejected'); toast(`تم رفض ${c.name}`); }}>
                    <XCircle size={15} /> رفض
                  </button>
                )}
                <button className={`btn btn-outline btn-sm ${c.isSuspended ? '' : 'danger'}`} onClick={() => {
                  const next = !c.isSuspended;
                  if (next && !window.confirm(`إيقاف السائق "${c.name}"؟ سيتم إلغاء إسناد طلباته النشطة.`)) return;
                  setCourierSuspended(c.id, next);
                  toast(next ? `تم إيقاف السائق ${c.name}` : `تمت إعادة تفعيل السائق ${c.name}`, 'success');
                }}>
                  <Power size={15} /> {c.isSuspended ? 'تفعيل السائق' : 'إيقاف السائق'}
                </button>
                <button className="btn btn-outline btn-sm danger" onClick={() => {
                  if (window.confirm(`إزالة السائق "${c.name}"؟ سيتم إلغاء إسناد طلباته النشطة.`)) {
                    removeCourier(c.id);
                    toast(`تمت إزالة السائق ${c.name}`, 'success');
                  }
                }}>
                  <XCircle size={15} /> إزالة السائق
                </button>
              </div>
            </div>
          ))}
          <div className="admin-note card">
            <AlertTriangle size={18} className="admin-note-icon" />
            <div>
              <strong>سياسة KYC:</strong> لا يمكن للسائق استقبال الطلبات قبل اعتماد الهوية. في الإنتاج يتم تشفير ملفات الهوية، تقييد الوصول، وتسجيل إجراء المراجع في سجل تدقيق.
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="card vendor-products">
          <div className="vendor-table-wrap">
            <table className="vendor-table">
              <thead><tr><th>الطلب</th><th>المتجر</th><th>العميل</th><th>الحالة</th><th>الدفع</th><th>الإجمالي</th><th>الوقت</th></tr></thead>
              <tbody>
                {orders.map((o) => {
                  const meta = orderStatusMeta[o.status];
                  return (
                    <tr key={o.id}>
                      <td className="nowrap" style={{fontWeight:600}}>{o.number}</td>
                      <td>{o.storeName}</td>
                      <td>{o.customerName}</td>
                      <td><span className="status-pill" style={{ color: meta.color, background: meta.bg }}><span className="status-dot" />{meta.label}</span></td>
                      <td className="nowrap">{o.paymentMethod === 'cod' ? 'عند الاستلام' : 'محفظة'}</td>
                      <td className="nowrap">{formatPrice(o.total)}</td>
                      <td className="nowrap soft">{formatRelativeTime(o.placedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stores' && (
        <div className="admin-stores-grid">
          {stores.map((s) => {
            const storeProducts = products.filter((p) => p.storeId === s.id).length;
            const storeOrders = orders.filter((o) => o.storeId === s.id).length;
            const status = storeStatusMeta(s.status);
            return (
              <div key={s.id} className="card admin-store-card">
                <div className="admin-store-top">
                  <img src={s.logo} alt="" className="admin-store-logo" />
                  <div style={{minWidth:0}}>
                    <div className="admin-store-name-row">
                      <h3 className="admin-store-name">{s.name}</h3>
                      {s.verified && <BadgeCheck size={15} className="verified-icon" />}
                    </div>
                    <p className="admin-store-meta">{s.location.address}</p>
                    <p className="admin-store-meta">المالك: {s.ownerName || '—'} {s.ownerPhone ? `· ${s.ownerPhone}` : ''}</p>
                  </div>
                  <span className="status-pill" style={{marginRight:'auto', background:status.bg, color:status.color}}><span className="status-dot" />{status.label}</span>
                </div>
                <div className="admin-store-plan">
                  <span><strong>الخطة:</strong> {s.plan === 'monthly' ? `اشتراك شهري ${s.monthlyFee} ₪` : `عمولة ${s.commissionRate}%`}</span>
                  <span className={`plan-remaining ${isPlanEndingSoon(s) ? 'soon' : ''}`}>
                    ⏳ {formatPlanRemaining(s)}
                  </span>
                  <span className="soft">
                    {s.plan === 'monthly'
                      ? `بعد أول شهر يتحول تلقائياً إلى عمولة ${s.commissionRate}% لكل طلب`
                      : `${s.commissionRate}% تُخصم من كل طلب`}
                  </span>
                </div>
                <div className="admin-store-stats">
                  <div><span className="admin-store-stat-v">{storeProducts}</span><span className="admin-store-stat-l">منتج</span></div>
                  <div><span className="admin-store-stat-v">{storeOrders}</span><span className="admin-store-stat-l">طلب</span></div>
                  <div><span className="admin-store-stat-v">{s.rating}</span><span className="admin-store-stat-l">تقييم</span></div>
                </div>
                <div className="kyc-review-actions" style={{marginTop:14}}>
                  {s.status === 'pending_review' && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => { reviewStore(s.id, 'approved'); toast(`تم قبول متجر ${s.name}`,'success'); }}>
                        <CheckCircle2 size={15} /> قبول المتجر
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => { reviewStore(s.id, 'rejected'); toast(`تم رفض متجر ${s.name}`); }}>
                        <XCircle size={15} /> رفض
                      </button>
                    </>
                  )}
                  <button className={`btn btn-outline btn-sm ${s.status === 'suspended' ? '' : 'danger'}`} onClick={() => {
                    const next = s.status !== 'suspended';
                    if (next && !window.confirm(`إيقاف متجر "${s.name}"؟ ستُخفى منتجاته عن الزبائن.`)) return;
                    setStoreSuspended(s.id, next);
                    toast(next ? `تم إيقاف متجر ${s.name}` : `تمت إعادة تفعيل متجر ${s.name}`, 'success');
                  }}>
                    <Power size={15} /> {s.status === 'suspended' ? 'تفعيل المتجر' : 'إيقاف المتجر'}
                  </button>
                  <button className="btn btn-outline btn-sm danger" onClick={() => {
                    if (window.confirm(`إزالة متجر "${s.name}"؟ سيتم حذف منتجاته وإلغاء طلباته النشطة.`)) {
                      removeStore(s.id);
                      toast(`تمت إزالة متجر ${s.name}`, 'success');
                    }
                  }}>
                    <XCircle size={15} /> إزالة المتجر
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function storeStatusMeta(status: string) {
  const map: Record<string, { label: string; bg: string; color: string }> = {
    pending_review: { label: 'بانتظار الموافقة', bg: '#fef3c7', color: '#b45309' },
    active: { label: 'نشط', bg: '#dcfce7', color: '#15803d' },
    suspended: { label: 'موقوف', bg: '#fee2e2', color: '#b91c1c' },
    rejected: { label: 'مرفوض', bg: '#fee2e2', color: '#b91c1c' },
  };
  return map[status] || map.pending_review;
}

function KycStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; bg: string; color: string }> = {
    not_submitted: { label: 'لم تُرسل', bg: '#f3f4f6', color: '#6b7280' },
    submitted: { label: 'بانتظار المراجعة', bg: '#fef3c7', color: '#b45309' },
    under_review: { label: 'قيد المراجعة', bg: '#dbeafe', color: '#1d4ed8' },
    approved: { label: 'معتمد', bg: '#dcfce7', color: '#15803d' },
    rejected: { label: 'مرفوض', bg: '#fee2e2', color: '#b91c1c' },
  };
  const m = map[status] || map.not_submitted;
  return <span className="status-pill" style={{ background: m.bg, color: m.color }}><span className="status-dot" />{m.label}</span>;
}

function TrendingUpIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
    </svg>
  );
}
