import { useCallback, useEffect, useState } from 'react';

/** مدة المنع بعد المحاولة الخاطئة: ١٠ ثوانٍ. */
export const LOCKOUT_MS = 10_000;

function readLockedUntil(storageKey: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(storageKey);
    const value = raw ? Number(raw) : 0;
    if (!Number.isFinite(value) || value <= Date.now()) {
      if (raw) window.localStorage.removeItem(storageKey);
      return 0;
    }
    return value;
  } catch {
    return 0;
  }
}

function writeLockedUntil(storageKey: string, until: number) {
  if (typeof window === 'undefined') return;
  try {
    if (until > Date.now()) window.localStorage.setItem(storageKey, String(until));
    else window.localStorage.removeItem(storageKey);
  } catch {
    /* ignore quota / privacy mode */
  }
}

/**
 * قفل محاولات لمدة ١٠ ثوانٍ بعد بيانات دخول/تسجيل خاطئة.
 * يُحفظ في localStorage حتى لا يلتف المستخدم على القفل بإعادة تحميل الصفحة.
 */
export function useAttemptLockout(key: string, ms: number = LOCKOUT_MS) {
  const storageKey = `souq-lockout:${key}`;
  const [lockedUntil, setLockedUntil] = useState(() => readLockedUntil(storageKey));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  const remainingMs = Math.max(0, lockedUntil - now);
  const locked = remainingMs > 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  useEffect(() => {
    if (lockedUntil > 0 && remainingMs === 0) {
      writeLockedUntil(storageKey, 0);
      setLockedUntil(0);
    }
  }, [remainingMs, lockedUntil, storageKey]);

  const registerFailure = useCallback(() => {
    const until = Date.now() + ms;
    writeLockedUntil(storageKey, until);
    setNow(Date.now());
    setLockedUntil(until);
    return Math.ceil(ms / 1000);
  }, [ms, storageKey]);

  /** مسح القفل (مثلاً بعد نجاح المحاولة). */
  const reset = useCallback(() => {
    writeLockedUntil(storageKey, 0);
    setLockedUntil(0);
    setNow(Date.now());
  }, [storageKey]);

  return { locked, remainingMs, remainingSeconds, registerFailure, reset };
}
