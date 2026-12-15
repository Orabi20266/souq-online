/** صفحة الإدارة محلية فقط: تعمل على جهاز المطوّر/المدير ولا تعمل على الموقع العام. */
export function isLocalAdminHost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}
