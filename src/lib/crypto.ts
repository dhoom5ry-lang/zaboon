import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt) as (p: string, s: Buffer, l: number, o: crypto.ScryptOptions) => Promise<Buffer>;
const N = 32768, r = 8, p = 1, maxmem = 96 * 1024 * 1024;
const secret = () => process.env.APP_SECRET ?? '';
const keyFor = (use: string) => crypto.createHmac('sha256', secret()).update(use).digest();

export async function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  const k = await scrypt(pw.normalize('NFKC'), salt, 32, { N, r, p, maxmem });
  return `s1$${salt.toString('base64')}$${k.toString('base64')}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [, s, h] = stored.split('$');
  if (!s || !h) return false;
  const k = await scrypt(pw.normalize('NFKC'), Buffer.from(s, 'base64'), 32, { N, r, p, maxmem });
  return crypto.timingSafeEqual(k, Buffer.from(h, 'base64'));
}
export const randomToken = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const sha256 = (v: string | Buffer) => crypto.createHash('sha256').update(v).digest('hex');
export const hmac = (use: string, v: string) => crypto.createHmac('sha256', keyFor(use)).update(v).digest('base64url');
export function safeEqual(a: string, b: string) {
  const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
}
export function signToken(use: string, data: object, ttlSec: number) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + ttlSec })).toString('base64url');
  return `${body}.${hmac(use, body)}`;
}
export function readToken<T>(use: string, token: string): (T & { exp: number }) | null {
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, hmac(use, body))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString());
    return d.exp > Date.now() / 1000 ? d : null;
  } catch { return null; }
}
export function encrypt(v: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyFor('encrypt'), iv);
  const d = Buffer.concat([c.update(v, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64');
}
export function decrypt(v: string) {
  const b = Buffer.from(v, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', keyFor('encrypt'), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
/** تحقق من صحة آيبان سعودي بخوارزمية mod-97 */
export function validSaudiIban(raw: string) {
  const v = raw.replace(/\s/g, '').toUpperCase();
  if (!/^SA\d{22}$/.test(v)) return false;
  const n = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let m = 0;
  for (const c of n) m = (m * 10 + Number(c)) % 97;
  return m === 1;
}
