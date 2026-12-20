import { hashPassword, sha256Hex, verifyPassword, type PasswordHash } from './crypto';

/**
 * سجلات الاعتماد المحلية (الوضع التجريبي فقط).
 * لا تحتوي على رقم الجوال ولا على كلمة المرور كنص صريح — فقط ملح وهاش PBKDF2.
 * عند ضبط Supabase تُدار الهوية بالكامل هناك ولا يُحفظ أي هاش محلي.
 */

export type CredentialRole = 'vendor' | 'courier';

type CredentialRecord = PasswordHash & {
  role: CredentialRole;
  /** SHA-256 للدور+الجوال؛ لا نحفظ الجوال صريحاً هنا. */
  key: string;
};

const CREDENTIALS_KEY = 'souq-online-credentials-v1';

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function readAll(): CredentialRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CREDENTIALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as CredentialRecord[] : [];
  } catch {
    return [];
  }
}

function writeAll(records: CredentialRecord[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(records));
}

async function keyFor(role: CredentialRole, phone: string): Promise<string> {
  return sha256Hex(`${role}:${normalizePhone(phone)}`);
}

/** بريد مشتق من الجوال بطريقة غير قابلة للقراءة: يُستخدم كمعرّف Supabase فقط. */
export async function authEmailFor(role: CredentialRole, phone: string): Promise<string> {
  const digest = await keyFor(role, phone);
  return `${role === 'vendor' ? 'shop' : 'ride'}-${digest.slice(0, 24)}@souq-online.local`;
}

export async function saveLocalCredential(role: CredentialRole, phone: string, password: string): Promise<void> {
  const key = await keyFor(role, phone);
  const hashed = await hashPassword(password);
  const records = readAll().filter((record) => !(record.role === role && record.key === key));
  records.push({ role, key, ...hashed });
  writeAll(records);
}

export async function verifyLocalCredential(role: CredentialRole, phone: string, password: string): Promise<boolean> {
  const key = await keyFor(role, phone);
  const record = readAll().find((item) => item.role === role && item.key === key);
  if (!record) return false;
  return verifyPassword(password, record);
}

export async function hasLocalCredential(role: CredentialRole, phone: string): Promise<boolean> {
  const key = await keyFor(role, phone);
  return readAll().some((item) => item.role === role && item.key === key);
}
