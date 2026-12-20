import { useCallback, useEffect, useState } from 'react';

/** حد أدنى ١٠ ثوانٍ بين كل محاولة فاشلة. */
export const ATTEMPT_COOLDOWN_MS = 10_000;
/** بعد ٥ محاولات خاطئة يُقفل الحساب/الجهاز ليوم كامل. */
export const MAX_ATTEMPTS = 5;
export const DAY_LOCK_MS = 24 * 60 * 60 * 1000;

type StoredLockout = {
  failures: number;
  lockedUntil: number;
  /** true عندما يكون القفل ناتجاً عن تجاوز ٥ محاولات (يوم كامل). */
  severe: boolean;
};

const EMPTY: StoredLockout = { failures: 0, lockedUntil: 0, severe: false };

function storageKeyFor(key: string) {
  return `souq-lockout:${key}`;
}

function readState(storageKey: string): StoredLockout {
  if (typeof window === 'undefined') return { ...EMPTY };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<StoredLockout>;
    const failures = Number.isFinite(parsed.failures) ? Math.max(0, Number(parsed.failures)) : 0;
    const lockedUntil = Number.isFinite(parsed.lockedUntil) ? Number(parsed.lockedUntil) : 0;
    const severe = Boolean(parsed.severe);
    if (lockedUntil <= Date.now()) {
      // انتهى قفل اليوم: ابدأ عدّاداً نظيفاً.
      if (severe) {
        window.localStorage.removeItem(storageKey);
        return { ...EMPTY };
      }
      // انتهت مهلة الـ١٠ ثوانٍ فقط: احتفظ بعدد المحاولات الخاطئة.
      return { failures, lockedUntil: 0, severe: false };
    }
    return { failures, lockedUntil, severe };
  } catch {
    return { ...EMPTY };
  }
}

function writeState(storageKey: string, state: StoredLockout) {
  if (typeof window === 'undefined') return;
  try {
    if (state.lockedUntil > Date.now() || state.failures > 0) {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    /* ignore quota / privacy mode */
  }
}

export function formatLockoutDuration(ms: number): string {
  if (ms <= 0) return '0';
  const totalSeconds = Math.ceil(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds.toLocaleString('ar-SA')} ثانية`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.ceil((totalSeconds % 3600) / 60);
  if (hours >= 1) return `${hours.toLocaleString('ar-SA')} ساعة${minutes ? ` و${minutes.toLocaleString('ar-SA')} دقيقة` : ''}`;
  return `${minutes.toLocaleString('ar-SA')} دقيقة`;
}

export type FailureResult = {
  /** عدد الثواني التي يجب انتظارها قبل المحاولة التالية. */
  seconds: number;
  severe: boolean;
  attemptsLeft: number;
  remainingLabel: string;
};

/**
 * سياسة محاولات الدخول:
 * - كل محاولة فاشلة تفرض ١٠ ثوانٍ قبل السماح بمحاولة أخرى.
 * - المحاولة الفاشلة الخامسة تُقفل لمدة ٢٤ ساعة.
 * - الحالة محفوظة في localStorage حتى لا تُلتف بإعادة تحميل الصفحة.
 */
export function useAttemptLockout(key: string) {
  const storageKey = storageKeyFor(key);
  const [state, setState] = useState<StoredLockout>(() => readState(storageKey));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (state.lockedUntil <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [state.lockedUntil]);

  const remainingMs = Math.max(0, state.lockedUntil - now);
  const locked = remainingMs > 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const remainingLabel = formatLockoutDuration(remainingMs);
  const attemptsLeft = state.severe ? 0 : Math.max(0, MAX_ATTEMPTS - state.failures);

  useEffect(() => {
    if (state.lockedUntil > 0 && remainingMs === 0) {
      // قفل اليوم ينتهي بعداد نظيف؛ مهلة الـ١٠ ثوانٍ تحتفظ بالعداد.
      const next = state.severe ? { ...EMPTY } : { ...state, lockedUntil: 0, severe: false };
      writeState(storageKey, next);
      setState(next);
    }
  }, [remainingMs, state.lockedUntil, state.severe, state.failures, storageKey]);

  const registerFailure = useCallback((): FailureResult => {
    const current = readState(storageKey);
    // لا تُحتسب محاولات إضافية أثناء القفل القائم أصلاً.
    if (current.lockedUntil > Date.now()) {
      const left = current.lockedUntil - Date.now();
      return {
        seconds: Math.ceil(left / 1000),
        severe: current.severe,
        attemptsLeft: current.severe ? 0 : Math.max(0, MAX_ATTEMPTS - current.failures),
        remainingLabel: formatLockoutDuration(left),
      };
    }
    const failures = current.failures + 1;
    const severe = failures >= MAX_ATTEMPTS;
    const lockedUntil = Date.now() + (severe ? DAY_LOCK_MS : ATTEMPT_COOLDOWN_MS);
    const next: StoredLockout = severe
      ? { failures: 0, lockedUntil, severe: true }
      : { failures, lockedUntil, severe: false };
    writeState(storageKey, next);
    setNow(Date.now());
    setState(next);
    return {
      seconds: Math.ceil((lockedUntil - Date.now()) / 1000),
      severe,
      attemptsLeft: severe ? 0 : MAX_ATTEMPTS - failures,
      remainingLabel: formatLockoutDuration(lockedUntil - Date.now()),
    };
  }, [storageKey]);

  /** مسح القفل بعد نجاح التحقق. */
  const reset = useCallback(() => {
    writeState(storageKey, { ...EMPTY });
    setState({ ...EMPTY });
    setNow(Date.now());
  }, [storageKey]);

  return {
    locked,
    isDayLock: state.severe && locked,
    remainingMs,
    remainingSeconds,
    remainingLabel,
    attemptsLeft,
    registerFailure,
    reset,
  };
}
