import { sha256Hex } from './crypto';

/**
 * يتحقق من رمز الإدارة المحلي.
 * الأفضل ضبط VITE_ADMIN_PIN_HASH (SHA-256) حتى لا يظهر الرمز صريحاً في الحزمة.
 * يُبقى VITE_ADMIN_PIN كخيار توافق مع الإعداد الحالي للوضع التجريبي.
 */
export async function verifyAdminPin(pin: string): Promise<boolean> {
  const configuredHash = (import.meta.env.VITE_ADMIN_PIN_HASH as string | undefined)?.trim();
  if (configuredHash && /^[a-f0-9]{64}$/i.test(configuredHash)) {
    return (await sha256Hex(pin)) === configuredHash.toLowerCase();
  }
  const fallback = (import.meta.env.VITE_ADMIN_PIN as string | undefined) || '2026';
  return pin === fallback;
}
