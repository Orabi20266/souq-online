import { useState } from 'react';
import { Package, MapPin, Clock, ChevronDown, ChevronUp, Bike, Store, CheckCircle2, Navigation } from 'lucide-react';
import { useApp } from '../lib/store';
import { formatPrice, formatRelativeTime, orderStatusMeta, orderFlow } from '../lib/format';
import { wazeCourierUrl } from '../lib/waze';
import type { Order, OrderStatus } from '../lib/types';
import './OrdersPage.css';

export function OrdersPage() {
  const { orders, user, couriers, courier } = useApp();
  const myOrders = orders.filter((o) => o.customerId === user.id);
  const active = myOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const past = myOrders.filter((o) => ['delivered', 'cancelled'].includes(o.status));
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const list = tab === 'active' ? active : past;

  return (
    <div className="container orders-page">
      <div className="page-head">
        <h1 className="section-title">طلباتي</h1>
        <p className="section-sub">تتبع طلباتك الحالية وراجع الطلبات السابقة.</p>
      </div>

      <div className="orders-tabs">
        <button className={`orders-tab ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}>النشطة <span className="tab-count">{active.length}</span></button>
        <button className={`orders-tab ${tab === 'past' ? 'active' : ''}`} onClick={() => setTab('past')}>السابقة <span className="tab-count">{past.length}</span></button>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <div className="empty-icon"><Package size={24} /></div>
          <h3>{tab === 'active' ? 'لا توجد طلبات نشطة' : 'لا توجد طلبات سابقة'}</h3>
          <p>{tab === 'active' ? 'عند إنشاء طلب ستظهر حالته هنا مع التتبع.' : 'ستظهر طلباتك المكتملة هنا.'}</p>
        </div>
      ) : (
        <div className="orders-list">
          {list.map((order) => <OrderCard key={order.id} order={order} defaultOpen={tab === 'active'} couriers={couriers} currentCourier={courier} />)}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, defaultOpen, couriers, currentCourier }: { order: Order; defaultOpen: boolean; couriers: ReturnType<typeof useApp>['couriers']; currentCourier: ReturnType<typeof useApp>['courier'] }) {
  const [open, setOpen] = useState(defaultOpen);
  const meta = orderStatusMeta[order.status];
  const currentStep = orderStatusMeta[order.status].step;
  const isCancelled = order.status === 'cancelled';

  return (
    <div className="order-card card">
      <button className="order-card-head" onClick={() => setOpen((v) => !v)}>
        <div className="order-card-head-main">
          <div className="order-number-row">
            <span className="order-number">{order.number}</span>
            <span className="status-pill" style={{ color: meta.color, background: meta.bg }}>
              <span className="status-dot" />{meta.label}
            </span>
          </div>
          <div className="order-card-meta">
            <span><Store size={13} /> {order.storeName}</span>
            <span><Clock size={13} /> {formatRelativeTime(order.placedAt)}</span>
            <span><MapPin size={13} /> {order.dropoff.address}</span>
          </div>
        </div>
        <div className="order-card-head-side">
          <span className="order-total">{formatPrice(order.total)}</span>
          {open ? <ChevronUp size={18} className="soft" /> : <ChevronDown size={18} className="soft" />}
        </div>
      </button>

      {open && (
        <div className="order-card-body">
          {!isCancelled && (
            <div className="order-track">
              <h3 className="order-section-title">تتبع الطلب</h3>
              <div className="track-steps">
                {orderFlow.filter((s) => s !== 'cancelled').map((step) => {
                  const sm = orderStatusMeta[step];
                  const done = sm.step <= currentStep;
                  const current = sm.step === currentStep;
                  return (
                    <div key={step} className={`track-step ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
                      <span className="track-dot">{done ? <CheckCircle2 size={14} /> : <span className="track-dot-empty" />}</span>
                      <span className="track-label">{sm.label}</span>
                    </div>
                  );
                })}
              </div>
              {order.courierId && (order.status === 'courier_assigned' || order.status === 'picked_up' || order.status === 'on_the_way') && (
                <div className="courier-live-note">
                  <Bike size={16} />
                  <span>السائق في طريقه — يتم تحديث الحالة لحظياً.</span>
                </div>
              )}
              {(() => {
                if (!order.courierId || !['courier_assigned', 'picked_up', 'on_the_way'].includes(order.status)) return null;
                const driver = couriers.find((c) => c.id === order.courierId) || (currentCourier.id === order.courierId ? currentCourier : undefined);
                if (!driver) return null;
                return (
                  <div className="courier-live-card">
                    <div className="courier-live-info">
                      <strong><Bike size={15} /> {driver.name}</strong>
                      <span>موقعه الحالي: {driver.location.address}</span>
                    </div>
                    <a
                      className="btn btn-outline btn-sm"
                      href={wazeCourierUrl(driver.location.lat, driver.location.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="فتح موقع السائق على Waze"
                    >
                      <Navigation size={15} /> موقع السائق على ويز
                    </a>
                  </div>
                );
              })()}
            </div>
          )}

          <div className="order-detail-grid">
            <div>
              <h3 className="order-section-title">الأصناف</h3>
              <div className="order-items">
                {order.items.map((it, i) => (
                  <div key={i} className="order-item-row">
                    <span className="order-item-name">{it.title} <span className="soft">× {it.quantity}</span></span>
                    <span>{formatPrice(it.unitPrice * it.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="order-section-title">التفاصيل</h3>
              <div className="order-kv">
                <div className="order-kv-row"><span>طريقة الدفع</span><span>{order.paymentMethod === 'cod' ? 'الدفع عند الاستلام' : 'محفظة رقمية'}</span></div>
                <div className="order-kv-row"><span>حالة الدفع</span><span>{order.paymentStatus === 'paid' ? 'مدفوع' : 'بانتظار الدفع'}</span></div>
                <div className="order-kv-row"><span>المجموع الفرعي</span><span>{formatPrice(order.subtotal)}</span></div>
                <div className="order-kv-row"><span>رسوم التوصيل</span><span>{formatPrice(order.deliveryFee)}</span></div>
                <div className="order-kv-row total"><span>الإجمالي</span><span>{formatPrice(order.total)}</span></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
