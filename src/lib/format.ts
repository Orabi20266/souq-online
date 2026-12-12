import type { OrderStatus } from './types';

export function formatPrice(amount: number, currency = 'ر.س'): string {
  return `${amount.toLocaleString('ar-SA')} ${currency}`;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'الآن';
  if (min < 60) return `منذ ${min} د`;
  const h = Math.floor(min / 60);
  if (h < 24) return `منذ ${h} س`;
  const d = Math.floor(h / 24);
  return `منذ ${d} يوم`;
}

export const orderStatusMeta: Record<OrderStatus, { label: string; color: string; bg: string; step: number }> = {
  pending: { label: 'بانتظار قبول المتجر', color: '#b45309', bg: '#fef3c7', step: 0 },
  accepted_by_store: { label: 'تم قبول الطلب', color: '#1d4ed8', bg: '#dbeafe', step: 1 },
  preparing: { label: 'قيد التجهيز', color: '#7c3aed', bg: '#ede9fe', step: 2 },
  ready_for_pickup: { label: 'جاهز للاستلام', color: '#0f766e', bg: '#ccfbf1', step: 3 },
  courier_assigned: { label: 'تم إسناد سائق', color: '#0369a1', bg: '#e0f2fe', step: 4 },
  picked_up: { label: 'تم الاستلام من المتجر', color: '#0e7490', bg: '#cffafe', step: 5 },
  on_the_way: { label: 'في الطريق إليك', color: '#ea580c', bg: '#ffedd5', step: 6 },
  delivered: { label: 'تم التسليم', color: '#15803d', bg: '#dcfce7', step: 7 },
  cancelled: { label: 'ملغي', color: '#b91c1c', bg: '#fee2e2', step: -1 },
};

export const orderFlow: OrderStatus[] = [
  'pending',
  'accepted_by_store',
  'preparing',
  'ready_for_pickup',
  'courier_assigned',
  'picked_up',
  'on_the_way',
  'delivered',
];

export function statusLabel(status: OrderStatus): string {
  return orderStatusMeta[status].label;
}
