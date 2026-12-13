import type { Product } from './types';

/** كل منشور يبقى ٧ أيام فقط ثم يُحذف تلقائياً، إلا إذا ثبّته المتجر. */
export const POST_TTL_DAYS = 7;
export const POST_TTL_MS = POST_TTL_DAYS * 24 * 60 * 60 * 1000;

type ExpirableProduct = Pick<Product, 'createdAt' | 'pinned'>;

/** لحظة انتهاء المنشور (ms). */
export function expiresAt(product: ExpirableProduct): number {
  const created = new Date(product.createdAt).getTime();
  if (Number.isNaN(created)) return Number.POSITIVE_INFINITY;
  return created + POST_TTL_MS;
}

/** انتهت مدة المنشور؟ المنشور المثبّت لا ينتهي. */
export function isExpired(product: ExpirableProduct, now: number = Date.now()): boolean {
  if (product.pinned) return false;
  return now >= expiresAt(product);
}

/**
 * المنشور المنتهي أو الذي نفدت كميته يُحذف تلقائياً،
 * إلا إذا ثبّته المتجر فيبقى محفوظاً في لوحته.
 */
export function shouldRemoveProduct(product: Product, now: number = Date.now()): boolean {
  if (product.pinned) return false;
  return product.stock <= 0 || isExpired(product, now);
}

/** هل يظهر المنتج للزبائن في الواجهة؟ */
export function isProductVisible(product: Product, now: number = Date.now()): boolean {
  return product.stock > 0 && !isExpired(product, now);
}

/** الوقت المتبقي بالمللي ثانية (0 إذا انتهى أو كان مثبتاً). */
export function remainingMs(product: ExpirableProduct, now: number = Date.now()): number {
  if (product.pinned) return 0;
  return Math.max(0, expiresAt(product) - now);
}

/** ينتهي خلال ٤٨ ساعة القادمة؟ */
export function isExpiringSoon(product: ExpirableProduct, now: number = Date.now()): boolean {
  if (product.pinned) return false;
  const left = remainingMs(product, now);
  return left > 0 && left <= 2 * 24 * 60 * 60 * 1000;
}

/** نص عربي مختصر للمدة المتبقية. */
export function formatRemaining(product: ExpirableProduct, now: number = Date.now()): string {
  if (product.pinned) return 'مثبّت — لا ينتهي';
  const left = remainingMs(product, now);
  if (left <= 0) return 'انتهت المدة';
  const days = Math.floor(left / (24 * 60 * 60 * 1000));
  if (days >= 1) return `متبقي ${days.toLocaleString('ar-SA')} ${days === 1 ? 'يوم' : 'أيام'}`;
  const hours = Math.max(1, Math.floor(left / (60 * 60 * 1000)));
  return `متبقي ${hours.toLocaleString('ar-SA')} ${hours === 1 ? 'ساعة' : 'ساعات'}`;
}
