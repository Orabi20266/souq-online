import { useMemo, useState } from 'react';
import { MapPin, Navigation, Package, Clock, BadgeCheck, AlertCircle, CheckCircle2, Bike, Wallet, Upload, LocateFixed } from 'lucide-react';
import { useApp } from '../lib/store';
import { distanceKm, formatDistance, estimateEtaMinutes } from '../lib/geo';
import { formatPrice, orderStatusMeta } from '../lib/format';
import type { Order, OrderStatus } from '../lib/types';
import { toast } from '../components/Toast';
import { FancyCheck } from '../components/FancyCheck';
import './CourierPage.css';

export function CourierPage() {
  const { courier, orders, claimOrder, updateOrderStatus, setCourierAvailability, updateCourierLocation, submitCourierKyc, activeOrderForCourier } = useApp();
  const [kyc, setKyc] = useState({ idNumber: courier.idNumber || '', front: courier.idFrontName || '', back: courier.idBackName || '' });

  const availableOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === 'ready_for_pickup' && !o.courierId)
      .map((o) => {
        const pickupDistanceKm = distanceKm(courier.location, o.pickup);
        const dropoffDistanceKm = distanceKm(o.pickup, o.dropoff);
        return { ...o, pickupDistanceKm, dropoffDistanceKm, eta: estimateEtaMinutes(pickupDistanceKm) };
      })
      .sort((a, b) => a.pickupDistanceKm - b.pickupDistanceKm || new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime());
  }, [orders, courier.location]);

  const active = activeOrderForCourier;

  const onClaim = (orderId: string) => {
    const r = claimOrder(orderId, courier.id);
    if (!r.ok) toast(r.error || 'تعذر قبول الطلب', 'error');
    else toast('تم قبول الطلب. توجه إلى نقطة الاستلام.', 'success');
  };

  const onStatus = (orderId: string, status: OrderStatus) => {
    const r = updateOrderStatus(orderId, status, 'courier');
    if (!r.ok) toast(r.error || 'تعذر تحديث الحالة', 'error');
    else toast('تم تحديث حالة التوصيل', 'success');
  };

  const simulateMove = () => {
    // Small random move for demo to show re-sorting.
    const lat = courier.location.lat + (Math.random() - 0.5) * 0.02;
    const lng = courier.location.lng + (Math.random() - 0.5) * 0.02;
    updateCourierLocation(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
    toast('تم تحديث موقعك. أُعيد ترتيب الطلبات حسب الأقرب.', 'success');
  };

  return (
    <div className="container courier-page">
      <div className="page-head page-head-row">
        <div>
          <p className="vendor-kicker">واجهة عامل التوصيل</p>
          <h1 className="section-title">مرحباً، {courier.name}</h1>
          <p className="section-sub">استقبل طلبات قريبة منك وحدث حالة التوصيل حتى التسليم.</p>
        </div>
        <div className="courier-top-actions">
          <button className="btn btn-outline" onClick={simulateMove}><LocateFixed size={16} /> تحديث موقعي</button>
          <div className="courier-available-toggle">
            <FancyCheck
              checked={courier.isAvailable}
              onChange={(next) => {
                if (courier.isSuspended) { toast('حسابك موقوف من الإدارة.', 'error'); return; }
                if (courier.kycStatus !== 'approved') { toast('لا يمكن التفعيل قبل اعتماد الهوية.', 'error'); return; }
                if (courier.isOnDelivery) { toast('لديك طلب نشط حالياً.', 'error'); return; }
                setCourierAvailability(next);
                toast(next ? 'أنت الآن متاح لاستقبال الطلبات' : 'تم إيقاف استقبال الطلبات');
              }}
              label={courier.isAvailable ? 'متاح لاستقبال الطلبات' : 'غير متاح'}
              title="تفعيل/إيقاف استقبال الطلبات"
            />
          </div>
        </div>
      </div>

      <div className="courier-stats">
        <div className="stat-card card"><span className={`stat-icon ${courier.kycStatus === 'approved' ? 'tone-green' : 'tone-gold'}`}><BadgeCheck size={20} /></span><div><div className="stat-value" style={{fontSize:18}}>{kycLabel(courier.kycStatus)}</div><div className="stat-label">حالة التحقق (KYC)</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-brand"><Package size={20} /></span><div><div className="stat-value">{courier.completedDeliveries}</div><div className="stat-label">طلبات مكتملة</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-gold"><Wallet size={20} /></span><div><div className="stat-value">{formatPrice(courier.earnings)}</div><div className="stat-label">الأرباح</div></div></div>
        <div className="stat-card card"><span className="stat-icon tone-brand"><MapPin size={20} /></span><div><div className="stat-value" style={{fontSize:16}}>{courier.location.address}</div><div className="stat-label">موقعك الحالي</div></div></div>
      </div>

      {courier.kycStatus !== 'approved' && (
        <div className="card kyc-card">
          <div className="kyc-head">
            <div className="kyc-head-icon"><AlertCircle size={22} /></div>
            <div>
              <h2 className="section-title" style={{fontSize:20}}>التحقق من الهوية (KYC)</h2>
              <p className="section-sub">يجب رفع الهوية واعتمادها من الإدارة قبل استقبال الطلبات. (مطلوب: هوية شخصية)</p>
            </div>
            <span className={`status-pill ${courier.kycStatus === 'submitted' ? 'pill-warn' : ''}`}>
              {kycLabel(courier.kycStatus)}
            </span>
          </div>
          <div className="form-grid" style={{marginTop:16}}>
            <label className="field"><span className="field-label">رقم الهوية</span><input className="input" value={kyc.idNumber} onChange={(e)=>setKyc({...kyc,idNumber:e.target.value})} placeholder="1XXXXXXXXX" /></label>
            <label className="field"><span className="field-label">صورة الهوية (أمامي) - اسم الملف</span><input className="input" value={kyc.front} onChange={(e)=>setKyc({...kyc,front:e.target.value})} placeholder="id-front.jpg" /></label>
            <label className="field"><span className="field-label">صورة الهوية (خلفي) - اسم الملف</span><input className="input" value={kyc.back} onChange={(e)=>setKyc({...kyc,back:e.target.value})} placeholder="id-back.jpg" /></label>
            <div className="field" style={{display:'flex',alignItems:'flex-end'}}>
              <button className="btn btn-primary" onClick={() => { if(!kyc.idNumber||!kyc.front||!kyc.back){toast('أكمل بيانات الهوية','error');return;} submitCourierKyc({idNumber:kyc.idNumber,idFrontName:kyc.front,idBackName:kyc.back}); toast('تم إرسال الهوية للمراجعة','success'); }}>
                <Upload size={16} /> إرسال للمراجعة
              </button>
            </div>
          </div>
          <p className="field-hint" style={{marginTop:10}}>في الإنتاج: رفع ملفات حقيقي + تخزين مشفر + مراجعة من لوحة الإدارة.</p>
        </div>
      )}

      <div className="courier-layout">
        <div>
          <div className="section-block-head">
            <div>
              <h2 className="section-title" style={{fontSize:20}}>الطلبات المتاحة (الأقرب أولاً)</h2>
              <p className="section-sub">مرتبة تلقائياً حسب المسافة من موقعك الحالي إلى نقطة الاستلام.</p>
            </div>
            <span className="chip chip-brand">{availableOrders.length} طلب جاهز</span>
          </div>

          {courier.kycStatus !== 'approved' ? (
            <div className="empty"><div className="empty-icon"><BadgeCheck size={24} /></div><h3>بانتظار اعتماد الهوية</h3><p>ستظهر الطلبات هنا بعد اعتماد حسابك.</p></div>
          ) : active ? (
            <div className="empty"><div className="empty-icon"><Bike size={24} /></div><h3>لديك طلب نشط</h3><p>أكمل الطلب الحالي أولاً ثم ستظهر لك الطلبات المتاحة.</p></div>
          ) : availableOrders.length === 0 ? (
            <div className="empty"><div className="empty-icon"><Package size={24} /></div><h3>لا توجد طلبات جاهزة حالياً</h3><p>ستظهر الطلبات الجاهزة للاستلام هنا فور توفرها.</p></div>
          ) : (
            <div className="offers-list">
              {availableOrders.map((o, idx) => (
                <OfferCard key={o.id} order={o} nearest={idx === 0} onClaim={() => onClaim(o.id)} />
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="section-block-head">
            <div>
              <h2 className="section-title" style={{fontSize:20}}>الطلب النشط</h2>
              <p className="section-sub">حدّث الحالة خطوة بخطوة حتى التسليم.</p>
            </div>
          </div>
          {!active ? (
            <div className="empty card" style={{background:'#fff'}}><h3>لا يوجد طلب نشط</h3><p>اقبل طلباً من القائمة لبدء التوصيل.</p></div>
          ) : (
            <ActiveDelivery order={active} onStatus={(s) => onStatus(active.id, s)} />
          )}
        </div>
      </div>
    </div>
  );
}

function OfferCard({ order, nearest, onClaim }: { order: Order & { pickupDistanceKm: number; dropoffDistanceKm: number; eta: number }; nearest: boolean; onClaim: () => void }) {
  return (
    <div className={`card offer-card ${nearest ? 'nearest' : ''}`}>
      {nearest && <div className="nearest-banner">الأقرب إليك الآن</div>}
      <div className="offer-main">
        <div className="offer-top">
          <div>
            <div className="offer-store">{order.storeName}</div>
            <div className="offer-num">{order.number} · {order.items.length} أصناف</div>
          </div>
          <div className="offer-fee">
            <span className="offer-fee-label">أجرة التوصيل</span>
            <span className="offer-fee-value">{formatPrice(order.deliveryFee)}</span>
          </div>
        </div>
        <div className="offer-metrics">
          <span className="offer-metric"><Navigation size={14} /> الاستلام: <strong>{formatDistance(order.pickupDistanceKm)}</strong></span>
          <span className="offer-metric"><MapPin size={14} /> التسليم: <strong>{formatDistance(order.dropoffDistanceKm)}</strong></span>
          <span className="offer-metric"><Clock size={14} /> ETA: <strong>{order.eta} دقيقة</strong></span>
        </div>
        <div className="offer-route">
          <span className="route-point"><span className="route-dot pickup" /> {order.pickup.address}</span>
          <span className="route-line" />
          <span className="route-point"><span className="route-dot dropoff" /> {order.dropoff.address}</span>
        </div>
      </div>
      <div className="offer-action">
        <button className="btn btn-primary" onClick={onClaim}>قبول الطلب</button>
      </div>
    </div>
  );
}

function ActiveDelivery({ order, onStatus }: { order: Order; onStatus: (s: OrderStatus) => void }) {
  const meta = orderStatusMeta[order.status];
  const nextAction: Partial<Record<OrderStatus, { label: string; next: OrderStatus }>> = {
    courier_assigned: { label: 'تم الاستلام من المتجر', next: 'picked_up' },
    picked_up: { label: 'في الطريق إلى العميل', next: 'on_the_way' },
    on_the_way: { label: 'تم التسليم للعميل', next: 'delivered' },
  };
  const next = nextAction[order.status];
  return (
    <div className="card active-delivery">
      <div className="active-delivery-head">
        <div>
          <div className="order-number-row">
            <span className="order-number">{order.number}</span>
            <span className="status-pill" style={{ color: meta.color, background: meta.bg }}><span className="status-dot" />{meta.label}</span>
          </div>
          <p className="muted" style={{fontSize:13, marginTop:6}}>{order.storeName} → {order.dropoff.address}</p>
        </div>
        <div className="offer-fee"><span className="offer-fee-label">الأجرة</span><span className="offer-fee-value">{formatPrice(order.deliveryFee)}</span></div>
      </div>
      <div className="active-route">
        <div className="active-route-row"><span className="route-dot pickup" /><div><div className="active-route-label">الاستلام من</div><div className="active-route-value">{order.storeName} — {order.pickup.address}</div></div></div>
        <div className="active-route-row"><span className="route-dot dropoff" /><div><div className="active-route-label">التسليم إلى</div><div className="active-route-value">{order.customerName} — {order.dropoff.address}</div></div></div>
      </div>
      <div className="active-items">
        {order.items.map((it, i) => <div key={i} className="order-item-row"><span className="order-item-name">{it.title} × {it.quantity}</span><span>{formatPrice(it.unitPrice * it.quantity)}</span></div>)}
      </div>
      <div className="active-total"><span>الإجمالي (على العميل)</span><span>{formatPrice(order.total)}</span></div>
      {next ? (
        <button className="btn btn-primary btn-block" style={{marginTop:16}} onClick={() => onStatus(next.next)}>
          <CheckCircle2 size={18} /> {next.label}
        </button>
      ) : (
        <div className="vendor-order-hint" style={{marginTop:16}}>لا يوجد إجراء تالٍ.</div>
      )}
    </div>
  );
}

function kycLabel(s: string) {
  const map: Record<string, string> = { not_submitted: 'لم تُرسل', submitted: 'بانتظار المراجعة', under_review: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض' };
  return map[s] || s;
}
