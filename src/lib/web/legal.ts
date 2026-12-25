import 'server-only';
import { after } from 'next/server';
import { db } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/auth';
import { hashPassword, randomToken, verifyPassword } from '@/lib/crypto';
import { sendEmail } from '@/lib/notify';
import { checkSecond, sessionOf, type Out } from './ops';
import { secEvent, tlog } from './trust';

/**
 * الامتثال في زَبون (zaboon-web):
 * - بيانات المنصة النظامية للعامة (المادة 6 من نظام التجارة الإلكترونية، والمادة 18/2/ج من اللائحة).
 * - تسجيل الموافقة على الشروط والخصوصية وإصدارها، وموافقة التسويق منفصلة (نظام حماية البيانات الشخصية).
 * - بلاغات المحتوى والمتاجر للإدارة (المادة 18/2/هـ، وإرشاد Apple 1.2).
 * - نسخة من بيانات الحساب، وحذف الحساب من داخل التطبيق (حقوق صاحب البيانات، وإرشاد Apple 5.1.1(v)).
 * كل ذلك في جدول Setting الموجود: لا ترحيل لقاعدة البيانات.
 */
type D = Record<string, unknown>;
const ok = (b: object = {}): Out => ({ body: { ok: true, ...b } });
const bad = (error: string, status = 400, extra: object = {}): Out => ({ body: { error, ...extra }, status });
const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const digits = (v: unknown) => String(v ?? '').replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/\D/g, '');
const mailOf = (v: unknown) => { const s = String(v ?? '').trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(s) && s.length <= 254 ? s : ''; };
const dateOf = (v: unknown) => { const s = str(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };

/** إصدار الشروط وسياسة الخصوصية الحالي. يتغيّر من إعدادات المنصة عند أي تعديل جوهري */
export const LEGAL_V0 = '2026-12-25';
export type Site = { name: string; brand: string; cr: string; vat: string; sbc: string; addr: string; city: string; email: string; phone: string; v: string; eff: string; note: string };
const SITE0: Site = { name: '', brand: 'زَبون', cr: '', vat: '', sbc: '', addr: '', city: '', email: '', phone: '', v: LEGAL_V0, eff: LEGAL_V0, note: '' };

async function getJ<T>(key: string, def: T): Promise<T> { const r = await db.setting.findUnique({ where: { key } }); return (r?.value as T) ?? def; }
const putJ = (key: string, value: object) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });

export async function siteOf(): Promise<Site> {
  const s = { ...SITE0, ...(await getJ<Partial<Site>>('web:legal', {})) };
  if (!s.email) s.email = (await getJ<{ support?: string }>('web:cfg', {})).support || '';
  return s;
}

/** يُنظّف بيانات المنصة القادمة من إعدادات الإدارة */
export function cleanSite(c: D, prev: Site): Site {
  const v = dateOf(c.v) || prev.v || LEGAL_V0;
  return {
    name: str(c.name, 120), brand: str(c.brand, 60) || 'زَبون', cr: digits(c.cr).slice(0, 10), vat: digits(c.vat).slice(0, 15),
    sbc: str(c.sbc, 40), addr: str(c.addr, 200), city: str(c.city, 60), email: mailOf(c.email), phone: digits(c.phone).slice(0, 15),
    v, eff: dateOf(c.eff) || v, note: str(c.note, 300),
  };
}

/** تسجيل الموافقة: من أي إصدار، ومتى، ومن أي عنوان، وهل وافق على التسويق */
export async function recordConsent(userId: string, d: D) {
  const site = await siteOf();
  const c = (d.consent ?? {}) as D;
  const prev = await getJ<{ hist?: unknown[] }>(`web:consent:${userId}`, {});
  const rec = { v: str(c.v, 10) || site.v, at: Date.now(), ip: await clientIp(), mk: !!c.mk };
  await putJ(`web:consent:${userId}`, { ...rec, hist: [...(Array.isArray(prev.hist) ? prev.hist : []), rec].slice(-20) });
  await db.user.update({ where: { id: userId }, data: { marketingOptIn: rec.mk } });
  return rec;
}

const REASONS = ['محتوى مخالف للأنظمة', 'منتج مقلّد أو منسوخ', 'احتيال أو تضليل', 'محتوى مسيء', 'بيانات البائع ناقصة أو غير صحيحة', 'أخرى'];

export async function legalOp(op: string, d: D, req: Request): Promise<Out | null> {
  const ip = await clientIp();

  // ===== للعامة =====
  if (op === 'site') {
    if (!(await rateLimit(`web-site:${ip}`, 600, 3600))) return bad('محاولات كثيرة.', 429);
    const s = await siteOf();
    return ok({ site: { ...s, note: undefined }, reasons: REASONS });
  }

  if (op === 'report') {
    // بلاغ عن متجر أو منتج: يصل للإدارة وتقدر توقف المتجر من لوحتها
    if (!(await rateLimit(`web-rep:${ip}`, 20, 3600))) return bad('أرسلت بلاغات كثيرة. حاول بعد ساعة.', 429);
    const slug = str(d.slug, 60), reason = str(d.reason, 60), note = str(d.note, 1000), contact = str(d.contact, 120), pid = str(d.pid, 40), pname = str(d.pname, 120), sname = str(d.sname, 60);
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return bad('طلب غير صالح.');
    if (!REASONS.includes(reason)) return bad('اختر سبب البلاغ.');
    if (reason === 'أخرى' && note.length < 5) return bad('اكتب تفاصيل البلاغ.');
    const id = `${Date.now().toString(36)}-${randomToken(4)}`;
    await putJ(`web:rep:${id}`, { id, slug, sname, pid, pname, reason, note, contact, ip, at: Date.now(), st: 'new' });
    const site = await siteOf();
    if (site.email) after(() => sendEmail(site.email, 'بلاغ جديد في زَبون', `وصل بلاغ عن المتجر «${sname || slug}»${pname ? ` (المنتج: ${pname})` : ''}. السبب: ${reason}. راجعه من لوحة الإدارة، قسم البلاغات.`));
    return ok({ id });
  }

  // ===== تحتاج دخول =====
  if (!['consent', 'export', 'acct.del'].includes(op)) return null;
  const s = await sessionOf(d);
  if (!s) return bad('انتهت الجلسة. سجّل الدخول مرة ثانية.', 401, { out: true });
  const u = s.user;

  if (op === 'consent') {
    if (!(await rateLimit(`web-consent:${u.id}`, 30, 3600))) return bad('محاولات كثيرة.', 429);
    const rec = await recordConsent(u.id, d);
    await tlog({ id: u.id, email: u.email }, 'account.consent', u.email, { v: rec.v, mk: rec.mk });
    return ok({ consent: { v: rec.v, at: rec.at, mk: rec.mk } });
  }

  if (op === 'export') {
    // حق الحصول على نسخة من البيانات (نظام حماية البيانات الشخصية)
    if (!(await rateLimit(`web-export:${u.id}`, 10, 3600))) return bad('محاولات كثيرة. حاول بعد ساعة.', 429);
    const [sessions, consent, snap, kyc, bank, wds, events] = await Promise.all([
      db.session.findMany({ where: { userId: u.id }, orderBy: { lastSeenAt: 'desc' }, take: 50, select: { createdAt: true, lastSeenAt: true, userAgent: true, ip: true, expiresAt: true } }),
      getJ(`web:consent:${u.id}`, null),
      getJ(`web:u:${u.id}`, null),
      db.webKyc.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, select: { slug: true, kind: true, docType: true, level: true, status: true, fullName: true, idLast4: true, crLast4: true, crName: true, phoneMask: true, reason: true, decidedAt: true, createdAt: true } }),
      db.webBank.findUnique({ where: { userId: u.id }, select: { bank: true, holder: true, last4: true, createdAt: true, updatedAt: true } }),
      db.webWithdrawal.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, select: { slug: true, amount: true, last4: true, status: true, reason: true, createdAt: true, paidAt: true } }),
      db.webSecEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 100, select: { kind: true, ip: true, ua: true, createdAt: true } }),
    ]);
    await tlog({ id: u.id, email: u.email }, 'account.export', u.email);
    return ok({
      data: {
        exportedAt: new Date().toISOString(),
        account: { email: u.email, name: u.name, phone: u.phone, createdAt: u.createdAt, emailVerifiedAt: u.emailVerifiedAt, marketingOptIn: u.marketingOptIn },
        consent, sessions, securityEvents: events, verification: kyc, bank, withdrawals: wds, serverStoreSummary: snap,
      },
    });
  }

  if (op === 'acct.del') {
    // حذف الحساب من داخل التطبيق: يقفل الدخول، ويمسح البيانات الشخصية، ويبقي فقط ما تفرض الأنظمة الاحتفاظ به
    if (!(await rateLimit(`web-del:${u.id}`, 5, 3600))) return bad('محاولات كثيرة. حاول بعد ساعة.', 429);
    if (u.role === 'ADMIN') return bad('حساب صاحب المنصة ما ينحذف من هنا.', 400);
    if (!(await verifyPassword(String(d.password ?? ''), u.passwordHash))) { await secEvent(u.id, 'delete_wrong_pw', 2, {}, req); return bad('كلمة المرور غير صحيحة.', 401); }
    if (!(await checkSecond(u, d.code))) return bad('رمز التحقق بخطوتين غير صحيح.', 401);
    const open = await db.webWithdrawal.count({ where: { userId: u.id, status: { in: ['review', 'approved', 'hold'] } } });
    if (open) return bad('عندك طلب سحب ما اكتمل. انتظر حتى يكتمل أو ألغه، ثم احذف الحساب.', 409);
    const email = u.email;
    const gone = `deleted-${u.id}@deleted.zaboon.invalid`;
    const kycIds = (await db.webKyc.findMany({ where: { userId: u.id }, select: { id: true } })).map((k) => k.id);
    await db.$transaction([
      db.session.deleteMany({ where: { userId: u.id } }),
      db.authToken.deleteMany({ where: { userId: u.id } }),
      db.webSec.deleteMany({ where: { userId: u.id } }),
      db.webBank.deleteMany({ where: { userId: u.id } }),
      db.webStaff.deleteMany({ where: { userId: u.id } }),
      db.setting.deleteMany({ where: { key: { in: [`web:u:${u.id}`, `web:consent:${u.id}`] } } }),
      // صور المستندات تُمسح، ويبقى من طلب التوثيق ما يمنع إعادة استخدام هوية موقوفة (بصمة لا تكشف الرقم)
      db.webKycDoc.updateMany({ where: { kycId: { in: kycIds }, purgedAt: null }, data: { data: null, purgedAt: new Date() } }),
      db.webKyc.updateMany({ where: { userId: u.id }, data: { fullName: 'حساب محذوف', nameEn: null, idEnc: null, crEnc: null, dob: null, phoneMask: null, updatedAt: new Date() } }),
      db.user.update({ where: { id: u.id }, data: { email: gone, name: 'حساب محذوف', phone: null, passwordHash: await hashPassword(randomToken(24)), status: 'DISABLED', marketingOptIn: false } }),
    ]);
    await tlog({ id: u.id, email: gone }, 'account.delete', gone, { by: 'self' });
    after(() => sendEmail(email, 'تم حذف حسابك في زَبون', 'حذفنا حسابك وبياناتك الشخصية بناءً على طلبك. نحتفظ فقط بسجلات العقود والفواتير للمدة التي تفرضها الأنظمة. إن لم تطلب ذلك، تواصل مع الدعم فورًا.'));
    return ok();
  }
  return null;
}

/** بلاغات للوحة الإدارة */
export async function reportsList() {
  const rows = await db.setting.findMany({ where: { key: { startsWith: 'web:rep:' } }, orderBy: { key: 'desc' }, take: 300 });
  return rows.map((r) => r.value as Record<string, unknown>).sort((a, b) => Number(b.at ?? 0) - Number(a.at ?? 0));
}
export async function reportSet(id: string, st: string, note: string): Promise<Record<string, unknown> | null> {
  const key = `web:rep:${id}`;
  const cur = await getJ<Record<string, unknown> | null>(key, null);
  if (!cur) return null;
  const next: Record<string, unknown> = { ...cur, st: ['new', 'done', 'rejected'].includes(st) ? st : 'done', anote: note, dat: Date.now() };
  await putJ(key, next);
  return next;
}
