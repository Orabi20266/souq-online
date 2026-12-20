/**
 * أدوات تشفير تعتمد على Web Crypto API.
 * كلمات المرور لا تُحفظ أبداً كنص صريح: تُخزَّن فقط كـ PBKDF2-SHA256 مع ملح عشوائي.
 */

export const PASSWORD_ITERATIONS = 600_000;

export type PasswordHash = {
  version: 1;
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  hash: string;
  createdAt: string;
};

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** مقارنة ثابتة الزمن لتجنّب تسرّب المعلومات عبر الزمن. */
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  if (!crypto?.subtle) throw new Error('Web Crypto غير متاح في هذا السياق');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await pbkdf2(password, salt, PASSWORD_ITERATIONS);
  return {
    version: 1,
    algorithm: 'PBKDF2-SHA256',
    iterations: PASSWORD_ITERATIONS,
    salt: toBase64(salt),
    hash: toBase64(derived),
    createdAt: new Date().toISOString(),
  };
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  if (!crypto?.subtle || stored.version !== 1 || stored.algorithm !== 'PBKDF2-SHA256') return false;
  try {
    const salt = fromBase64(stored.salt);
    const expected = fromBase64(stored.hash);
    const actual = await pbkdf2(password, salt, stored.iterations || PASSWORD_ITERATIONS);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** SHA-256 سداسي، يُستخدم للبريد Pseudonymous ولربط الهوية بدون حفظ الرقم صريحاً. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
