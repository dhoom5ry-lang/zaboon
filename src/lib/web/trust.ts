import 'server-only';
import crypto from 'node:crypto';
import { db } from '@/lib/db';
import { clientIp } from '@/lib/auth';

/**
 * أدوات مركز التحقق والأمان لموقع زَبون (zaboon-web).
 * - الصلاحيات: مدير النظام (User.role = ADMIN) + أدوار WebStaff.
 * - سجل التدقيق WebTrustLog: سلسلة بصمات، والقاعدة ترفض تعديله أو حذفه.
 * - تشفير المستندات وأرقام الهوية بمفتاح مشتق منفصل عن باقي المنصة.
 */

// ───── الصلاحيات ─────
export const STAFF_ROLES = ['verify', 'finance', 'support', 'review'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number] | 'admin';
export const ROLE_AR: Record<StaffRole, string> = { admin: 'مدير النظام', verify: 'مسؤول التوثيق', finance: 'مسؤول المدفوعات', support: 'مسؤول الدعم', review: 'مسؤول المراجعة' };

const P = {
  'admin.overview': ['admin'],
  'users.read': ['admin', 'support', 'review'],
  'users.manage': ['admin'],
  'staff.manage': ['admin'],
  'stores.block': ['admin', 'review'],
  'kyc.read': ['admin', 'verify', 'review', 'support'],
  'kyc.docs': ['admin', 'verify'],
  'kyc.decide': ['admin', 'verify'],
  'kyc.escalated': ['admin', 'review'],
  'trust.change': ['admin', 'verify', 'review'],
  'sec.read': ['admin', 'review'],
  'sec.review': ['admin', 'review'],
  'money.read': ['admin', 'finance'],
  'money.decide': ['admin', 'finance'],
  'log.read': ['admin', 'review'],
  'cfg.manage': ['admin'],
} as const satisfies Record<string, StaffRole[]>;
export type WebPerm = keyof typeof P;
export const can = (role: StaffRole | null, perm: WebPerm) => !!role && (P[perm] as readonly string[]).includes(role);
export const permsOf = (role: StaffRole | null) => (Object.keys(P) as WebPerm[]).filter((k) => can(role, k));

export async function staffRole(u: { id: string; role: string }): Promise<StaffRole | null> {
  if (u.role === 'ADMIN') return 'admin';
  const s = await db.webStaff.findUnique({ where: { userId: u.id } });
  return s && (STAFF_ROLES as readonly string[]).includes(s.role) ? (s.role as StaffRole) : null;
}

// ───── التشفير ─────
const master = () => process.env.KYC_SECRET || process.env.APP_SECRET || '';
const kdf = (use: string) => crypto.createHmac('sha256', master()).update(`zaboon-web:${use}`).digest();
export function sealBytes(b: Buffer) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kdf('kyc-doc'), iv);
  const d = Buffer.concat([c.update(b), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), d]);
}
export function openBytes(b: Buffer) {
  if (b[0] !== 1) throw new Error('bad envelope');
  const d = crypto.createDecipheriv('aes-256-gcm', kdf('kyc-doc'), b.subarray(1, 13));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}
export const sealText = (v: string) => sealBytes(Buffer.from(v, 'utf8')).toString('base64');
export const openText = (v: string) => openBytes(Buffer.from(v, 'base64')).toString('utf8');
/** بصمة ثابتة لرقم (هوية/سجل/آيبان) لكشف التكرار دون حفظ الرقم */
export const fingerprint = (kind: string, v: string) => crypto.createHmac('sha256', kdf('fp')).update(`${kind}:${v}`).digest('hex');

// ───── سجل التدقيق ─────
type Actor = { id?: string | null; email: string; role?: StaffRole | null } | null;
/** يحذف أي رقم طويل (هوية، آيبان، جوال) من بيانات السجل قبل الحفظ */
function scrub(v: unknown): unknown {
  if (typeof v === 'string') return v.replace(/\d{7,}/g, (m) => '•'.repeat(Math.max(0, m.length - 4)) + m.slice(-4)).replace(/SA\d{2}[\d ]{10,}/gi, 'SA••');
  if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x)]));
  return v;
}
export async function tlog(actor: Actor, action: string, target: string | null, data: object = {}, opt: { result?: string; money?: boolean } = {}) {
  const ip = await clientIp().catch(() => null);
  const row = { actorId: actor?.id ?? null, actor: actor?.email ?? 'system', role: actor?.role ?? null, action, target: target ? String(scrub(target)).slice(0, 200) : null, result: opt.result ?? 'ok', money: !!opt.money, ip, data: JSON.parse(JSON.stringify(scrub(data))) as object };
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(72708010)`;
    const last = await tx.webTrustLog.findFirst({ orderBy: { seq: 'desc' }, select: { hash: true } });
    const prev = last?.hash ?? 'genesis';
    const at = new Date();
    const hash = chainHash(prev, row, at);
    await tx.webTrustLog.create({ data: { ...row, prev, hash, createdAt: at } });
  });
}
/** JSON بترتيب مفاتيح ثابت: قاعدة البيانات تعيد ترتيب مفاتيح JSONB، فالبصمة لازم ما تعتمد على الترتيب */
const canon = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
};
export function chainHash(prev: string, r: { actorId: string | null; actor: string; action: string; target: string | null; result: string; money: boolean; data: unknown }, at: Date) {
  return crypto.createHash('sha256').update(canon([prev, r.actorId, r.actor, r.action, r.target, r.result, r.money, r.data, at.toISOString()])).digest('hex');
}
/** يتحقق من سلامة السلسلة كاملة: أي سطر عُدّل أو حُذف يكسرها */
export async function verifyChain() {
  let prev = 'genesis', n = 0, cursor: bigint | undefined;
  for (;;) {
    const rows = await db.webTrustLog.findMany({ where: cursor ? { seq: { gt: cursor } } : {}, orderBy: { seq: 'asc' }, take: 1000 });
    if (!rows.length) break;
    for (const r of rows) {
      if (r.prev !== prev || chainHash(prev, { ...r, data: r.data }, r.createdAt) !== r.hash) return { ok: false, n, brokenAt: Number(r.seq) };
      prev = r.hash; n++; cursor = r.seq;
    }
  }
  return { ok: true, n };
}

// ───── أحداث الأمان ─────
export async function secEvent(userId: string | null, kind: string, level: 1 | 2 | 3, data: object = {}, req?: Request) {
  await db.webSecEvent.create({ data: { userId, kind, level, ip: await clientIp().catch(() => null), ua: req?.headers.get('user-agent')?.slice(0, 200) ?? null, data: scrub(data) as object } });
}

// ───── المصادقة الثنائية (TOTP, RFC 6238) ─────
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32(buf: Buffer) { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; }
function unb32(s: string) { let bits = ''; for (const c of s.replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); }
function hotp(key: Buffer, counter: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', key).update(c).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
export const newTotpSecret = () => b32(crypto.randomBytes(20));
/** يقبل الرمز الحالي ونافذة واحدة قبله وبعده. يعيد رقم الخطوة لمنع إعادة استخدام نفس الرمز */
export function totpCheck(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return -1;
  const key = unb32(secret), t = Math.floor(now / 30000);
  for (const w of [0, -1, 1]) if (crypto.timingSafeEqual(Buffer.from(hotp(key, t + w)), Buffer.from(code))) return t + w;
  return -1;
}
export const totpNow = (secret: string, now = Date.now()) => hotp(unb32(secret), Math.floor(now / 30000));

// ───── فحص الصور ─────
export type ImgInfo = { mime: string; w: number; h: number; sharp: number | null; ahash: string | null; edited: string | null };
const SIG: [string, number[]][] = [['image/jpeg', [0xff, 0xd8, 0xff]], ['image/png', [0x89, 0x50, 0x4e, 0x47]], ['image/webp', [0x52, 0x49, 0x46, 0x46]]];
export async function inspectImage(b: Buffer): Promise<ImgInfo | null> {
  const t = SIG.find(([, s]) => s.every((x, i) => b[i] === x));
  if (!t) return null;
  if (t[0] === 'image/webp' && b.subarray(8, 12).toString() !== 'WEBP') return null;
  try {
    const sharp = (await import('sharp')).default;
    const img = sharp(b, { failOn: 'error' });
    const m = await img.metadata();
    // حدة الصورة: تباين مرشح لابلاس على نسخة رمادية مصغّرة. أقل من ~8 غالبًا صورة مهزوزة
    const lap = await sharp(b).rotate().greyscale().resize({ width: 800, withoutEnlargement: true }).convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] }).stats();
    const px = await sharp(b).rotate().greyscale().resize(8, 8, { fit: 'fill' }).raw().toBuffer();
    const avg = px.reduce((a, x) => a + x, 0) / px.length;
    const ahash = BigInt('0b' + [...px].map((x) => (x >= avg ? '1' : '0')).join('')).toString(16).padStart(16, '0');
    // علامة تحرير: برامج تعديل الصور تكتب اسمها في بيانات الملف
    const meta = (m.exif ? m.exif.toString('latin1') : '') + (m.xmp ? m.xmp.toString('latin1') : '');
    const ed = /(Photoshop|GIMP|Lightroom|Snapseed|PicsArt|Canva|Pixelmator|Affinity|Facetune)/i.exec(meta);
    return { mime: t[0], w: m.autoOrient?.width ?? m.width ?? 0, h: m.autoOrient?.height ?? m.height ?? 0, sharp: Math.round((lap.channels[0]?.stdev ?? 0) * 10) / 10, ahash, edited: ed ? ed[1] : null };
  } catch { return null; }
}
export const hamming = (a: string, b: string) => { let x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; };

// ───── الأرقام السعودية ─────
export const luhn10 = (n: string) => { if (!/^\d{10}$/.test(n)) return false; let s = 0; for (let i = 0; i < 10; i++) { let d = +n[i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } s += d; } return s % 10 === 0; };
export function validIban(raw: string) {
  const v = raw.replace(/\s/g, '').toUpperCase();
  if (!/^SA\d{22}$/.test(v)) return '';
  const n = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let m = 0; for (const c of n) m = (m * 10 + Number(c)) % 97;
  return m === 1 ? v : '';
}
export const BANKS: Record<string, string> = { '80': 'مصرف الراجحي', '10': 'البنك الأهلي السعودي', '05': 'مصرف الإنماء', '15': 'بنك البلاد', '20': 'بنك الرياض', '30': 'البنك العربي الوطني', '40': 'البنك السعودي الأول (ساب)', '45': 'البنك السعودي الأول (ساب)', '55': 'البنك السعودي الفرنسي', '60': 'بنك الجزيرة', '65': 'البنك السعودي للاستثمار', '90': 'بنك الخليج الدولي', '95': 'بنك الإمارات دبي الوطني', '76': 'بنك مسقط', '71': 'بنك الخليج الدولي', '86': 'بنك جي بي مورقان', '84': 'STC Bank', '25': 'D360 Bank' };
/** تطبيع الاسم للمقارنة: يشيل التشكيل والهمزات والألقاب */
export const normName = (s: string) => s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\b(بن|ابن|بنت|ال)\b/g, ' ').replace(/[^\u0621-\u064Aa-z ]/gi, ' ').toLowerCase().replace(/\s+/g, ' ').trim();
export function nameMatch(a: string, b: string) {
  const x = normName(a).split(' ').filter((w) => w.length > 1), y = new Set(normName(b).split(' ').filter((w) => w.length > 1));
  if (!x.length || !y.size) return false;
  const hit = x.filter((w) => y.has(w)).length;
  return hit >= Math.min(2, x.length) && !!x[0] && y.has(x[0]);
}
/** تاريخ بصيغة yyyy/mm/dd (هجري أو ميلادي) إلى ميلادي تقريبي */
export function toGreg(s: string) {
  const m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  let [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  if (y < 1600) { // هجري: تحويل حسابي تقريبي (±يوم)، يكفي لفحص الانتهاء
    const jd = Math.floor((11 * y + 3) / 30) + 354 * y + 30 * mo - Math.floor((mo - 1) / 2) + d + 1948440 - 385;
    const ms = (jd - 2440587.5) * 864e5; const g = new Date(ms); y = g.getUTCFullYear(); mo = g.getUTCMonth() + 1; d = g.getUTCDate();
  }
  return new Date(Date.UTC(y, mo - 1, d));
}
