import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';

// scrypt with Node's built-in crypto: no external dependency. Format: scrypt$N$r$p$salt$hash (base64).
const N = 16384, r = 8, p = 1, keylen = 64;
const derive = (password, salt, n = N, rr = r, pp = p) => new Promise((resolve, reject) => {
  scrypt(password.normalize('NFKC'), salt, keylen, { N: n, r: rr, p: pp, maxmem: 64 * 1024 * 1024 }, (err, key) => err ? reject(err) : resolve(key));
});

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [kind, n, rr, pp, salt, expected] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !expected) return false;
  const key = await derive(password, Buffer.from(salt, 'base64'), Number(n), Number(rr), Number(pp));
  const want = Buffer.from(expected, 'base64');
  return want.length === key.length && timingSafeEqual(want, key);
}

// A fixed hash to compare against when the email is unknown, so timing does not reveal accounts.
export const decoyHash = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export function checkCredentials({ email, password }) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { error: '이메일 주소를 확인해 주세요.' };
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) return { error: '비밀번호는 10자 이상 200자 이하로 입력해 주세요.' };
  return { email: normalized, password };
}
