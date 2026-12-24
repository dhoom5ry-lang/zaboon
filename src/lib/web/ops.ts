import 'server-only';
import { after } from 'next/server';
import { db } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/auth';
import { hashPassword, randomToken, readToken, sha256, signToken, verifyPassword } from '@/lib/crypto';
import { sendEmail } from '@/lib/notify';
import {
  BANKS, ROLE_AR, STAFF_ROLES, can, fingerprint, hamming, inspectImage, luhn10, nameMatch, newTotpSecret, openBytes, openText,
  permsOf, sealBytes, sealText, secEvent, staffRole, tlog, toGreg, totpCheck, validIban, verifyChain, type StaffRole, type WebPerm,
} from './trust';
import { checkBankOwnership, checkFace, checkIdentity, checkRegistry, providerStatus, type Check } from './providers';

type D = Record<string, unknown>;
type U = { id: string; email: string; name: string; role: string; status: string; passwordHash: string };
export type Out = { body: object; status?: number };
const ok = (b: object = {}): Out => ({ body: { ok: true, ...b } });
const bad = (error: string, status = 400, extra: object = {}): Out => ({ body: { error, ...extra }, status });
const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const digits = (v: unknown) => String(v ?? '').replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/\D/g, '');
const OPEN = ['new', 'review', 'more', 'hold', 'escalated', 'suspicious'];
const DECIDABLE = ['new', 'review', 'hold', 'escalated', 'suspicious'];
const ST_AR: Record<string, string> = { new: 'جديد', review: 'قيد المراجعة', more: 'بانتظار استكمال', hold: 'معلّق', escalated: 'مصعّد', suspicious: 'مشبوه', approved: 'مقبول', rejected: 'مرفوض', replaced: 'استُبدل بطلب أحدث' };
export const PW_MIN = 8;

// ───── الجلسة ─────
export async function sessionOf(d: D) {
  const tk = String(d.tk ?? '');
  if (!/^[\w-]{20,100}$/.test(tk)) return null;
  const s = await db.session.findUnique({ where: { tokenHash: sha256(tk) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || s.user.status !== 'ACTIVE') return null;
  if (Date.now() - s.lastSeenAt.getTime() > 10 * 60e3) await db.session.updateMany({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return s;
}
export async function issueSession(req: Request, userId: string) {
  const tk = randomToken();
  await db.session.create({ data: { userId, tokenHash: sha256(tk), userAgent: req.headers.get('user-agent')?.slice(0, 250), ip: await clientIp(), expiresAt: new Date(Date.now() + 30 * 864e5) } });
  return tk;
}
const secOf = async (userId: string) => (await db.webSec.findUnique({ where: { userId } })) ?? { userId, totpEnc: null, totpOn: false, totpAt: null, recovery: [] as unknown, devices: [] as unknown, pwChangedAt: null, updatedAt: new Date() };
const putSec = (userId: string, data: Record<string, unknown>) => db.webSec.upsert({ where: { userId }, create: { userId, ...data }, update: { ...data, updatedAt: new Date() } });

/** رمز التحقق بخطوتين أو رمز استرداد. يمنع إعادة استخدام نفس الرمز */
async function second(u: { id: string }, code: unknown): Promise<boolean> {
  const sec = await secOf(u.id);
  if (!sec.totpOn || !sec.totpEnc) return true;
  const c = String(code ?? '').replace(/\s/g, '');
  if (!(await rateLimit(`web-2fa:${u.id}`, 8, 900))) return false;
  if (/^\d{6}$/.test(c)) {
    const step = totpCheck(openText(sec.totpEnc), c);
    if (step < 0) return false;
    return (await rateLimit(`web-2fa-step:${u.id}:${step}`, 1, 120));
  }
  const rec = (sec.recovery as string[]) ?? [];
  const h = sha256(c.toUpperCase());
  if (!rec.includes(h)) return false;
  await putSec(u.id, { recovery: rec.filter((x) => x !== h) });
  await secEvent(u.id, 'recovery_code_used', 2);
  return true;
}
export const needs2fa = async (userId: string) => (await secOf(userId)).totpOn;
export const mfaToken = (userId: string, dev: string) => signToken('web-mfa', { u: userId, d: dev }, 300);
export const readMfa = (t: string) => readToken<{ u: string; d: string }>('web-mfa', t);
export { second as checkSecond };

/** تسجيل الجهاز بعد الدخول: جهاز جديد = حدث أمان وتنبيه بالبريد */
export async function noteDevice(req: Request, u: { id: string; email: string }, dev: unknown) {
  const raw = str(dev, 80);
  const h = fingerprint('dev', /^[\w-]{16,80}$/.test(raw) ? raw : `ua:${req.headers.get('user-agent') ?? ''}`);
  const sec = await secOf(u.id);
  const list = ((sec.devices as { h: string; ua: string; first: number; last: number }[]) ?? []).filter((x) => x && x.h);
  const ua = (req.headers.get('user-agent') ?? '').slice(0, 160);
  const known = list.find((x) => x.h === h);
  if (known) known.last = Date.now();
  else {
    list.unshift({ h, ua, first: Date.now(), last: Date.now() });
    if (list.length > 1) {
      await secEvent(u.id, 'new_device', 2, { ua: ua.slice(0, 120) }, req);
      after(() => sendEmail(u.email, 'دخول من جهاز جديد', `تم الدخول لحسابك في زَبون من جهاز جديد.\nالجهاز: ${ua.slice(0, 120)}\nإن لم تكن أنت، غيّر كلمة المرور فورًا وسجّل الخروج من كل الأجهزة من صفحة «الأمان».`));
    }
  }
  await putSec(u.id, { devices: list.slice(0, 20) });
}

// ───── مستوى الثقة ─────
export type Level = 'none' | 'pending' | 'id' | 'biz' | 'id_biz' | 'suspended' | 'revoked';
export const LEVEL_AR: Record<Level, string> = { none: 'غير موثّق', pending: 'طلب التوثيق قيد المراجعة', id: 'موثّق الهوية', biz: 'موثّق تجاريًا', id_biz: 'موثّق الهوية والمنشأة', suspended: 'موقوف مؤقتًا', revoked: 'ملغي التوثيق' };
export async function levelOf(userId: string, slug: string): Promise<{ level: Level; since: Date | null }> {
  const [t, kyc] = await Promise.all([
    db.webTrust.findUnique({ where: { userId_slug: { userId, slug } } }),
    db.webKyc.findMany({ where: { userId, status: { in: ['approved', ...OPEN] } }, select: { level: true, slug: true, status: true, decidedAt: true } }),
  ]);
  if (t?.state === 'suspended') return { level: 'suspended', since: t.updatedAt };
  if (t?.state === 'revoked') return { level: 'revoked', since: t.updatedAt };
  const appr = kyc.filter((k) => k.status === 'approved');
  const idK = appr.filter((k) => k.level === 'id'), bizK = appr.filter((k) => k.level === 'biz' && k.slug === slug);
  const since = [...idK, ...bizK].map((k) => k.decidedAt).filter(Boolean).sort((a, b) => +b! - +a!)[0] ?? null;
  if (idK.length && bizK.length) return { level: 'id_biz', since };
  if (idK.length) return { level: 'id', since };
  if (bizK.length) return { level: 'biz', since };
  if (kyc.some((k) => OPEN.includes(k.status))) return { level: 'pending', since: null };
  return { level: 'none', since: null };
}
/** للعامة: نوع التوثيق وتاريخه فقط، بدون أي بيانات شخصية */
export async function publicTrust(slug: string) {
  const owners = await db.webTrust.findMany({ where: { slug }, select: { userId: true } });
  const k = owners[0] ?? (await db.webKyc.findFirst({ where: { slug }, orderBy: { createdAt: 'desc' }, select: { userId: true } }));
  if (!k) return null;
  const l = await levelOf(k.userId, slug);
  return { level: l.level, label: LEVEL_AR[l.level], since: l.since };
}

// ───── رفع المستندات ─────
type Doc = { part: string; mime: string; buf: Buffer; info: Awaited<ReturnType<typeof inspectImage>> };
async function takeDocs(list: unknown, need: string[], allow: string[]): Promise<{ docs: Doc[] } | { error: string }> {
  const arr = Array.isArray(list) ? list.slice(0, 6) : [];
  const docs: Doc[] = [];
  let total = 0;
  for (const x of arr as D[]) {
    const part = str(x.part, 12);
    if (!allow.includes(part) || docs.some((d) => d.part === part)) continue;
    const b64 = String(x.b64 ?? '').replace(/^data:[^,]+,/, '');
    const buf = Buffer.from(b64, 'base64');
    total += buf.length;
    if (buf.length < (part === 'selfie' ? 10_000 : 20_000)) return { error: 'إحدى الصور صغيرة جدًا أو غير واضحة. صوّرها من قريب في إضاءة جيدة.' };
    if (buf.length > 6_000_000 || total > 16_000_000) return { error: 'حجم الملفات كبير. الحد 6 ميجابايت للملف.' };
    if (buf.subarray(0, 5).toString() === '%PDF-' && part !== 'front' && part !== 'selfie') { docs.push({ part, mime: 'application/pdf', buf, info: null }); continue; }
    const info = await inspectImage(buf);
    if (!info) return { error: 'نوع الملف غير مدعوم. ارفع صورة JPG أو PNG أو WebP.' };
    const short = Math.min(info.w, info.h), long = Math.max(info.w, info.h);
    if (part !== 'selfie' && (short < 480 || long < 760)) return { error: 'دقة صورة المستند منخفضة. صوّره بكاميرا الجوال مباشرة وبدون قص زائد.' };
    if (part === 'selfie' && short < 320) return { error: 'الصورة الشخصية صغيرة. صوّر وجهك بالكاميرا الأمامية.' };
    if (info.sharp !== null && info.sharp < 6) return { error: part === 'selfie' ? 'الصورة الشخصية مهزوزة. ثبّت الجوال وصوّر مرة ثانية.' : 'صورة المستند مهزوزة أو غير واضحة. ثبّت الجوال وصوّر مرة ثانية.' };
    docs.push({ part, mime: info.mime, buf, info });
  }
  const miss = need.filter((p) => !docs.some((d) => d.part === p));
  if (miss.length) return { error: miss.includes('selfie') ? 'صوّر وجهك بالكاميرا لإكمال الطلب.' : 'ارفع صورة المستند المطلوبة.' };
  return { docs };
}

const KIND: Record<string, { level: 'id' | 'biz'; lead?: string }> = {
  'الهوية الوطنية': { level: 'id', lead: '1' }, 'الإقامة': { level: 'id', lead: '2' },
  'السجل التجاري': { level: 'biz' }, 'شهادة العمل الحر': { level: 'biz' }, 'ترخيص النشاط': { level: 'biz' },
};

async function kycSubmit(u: U, d: D, req: Request): Promise<Out> {
  if (!(await rateLimit(`web-kyc:${u.id}`, 15, 86400))) return bad('وصلت الحد اليومي لطلبات التوثيق. حاول بكرة.', 429);
  const slug = str(d.slug, 60), docType = str(d.docType, 30), k = KIND[docType];
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return bad('اختر المتجر.');
  if (!k) return bad('نوع المستند غير مدعوم.');
  const open = await db.webKyc.findFirst({ where: { userId: u.id, level: k.level, status: { in: OPEN.filter((s) => s !== 'more') } } });
  if (open) return bad('عندك طلب توثيق قيد المراجعة. انتظر قرار الإدارة.', 409);
  const fullName = str(d.fullName, 120).replace(/\s+/g, ' ');
  const checks: Record<string, unknown> = {}, flags: string[] = [];
  let risk = 0;
  const add = (f: string, w: number) => { flags.push(f); risk += w; };
  const today = new Date();
  let idEnc: string | null = null, idLast4: string | null = null, idHmac: string | null = null, crEnc: string | null = null, crLast4: string | null = null, crHmac: string | null = null;
  let docs: Doc[] = [];
  let idNumber = '';

  if (k.level === 'id') {
    idNumber = digits(d.idNumber);
    if (fullName.split(' ').length < 3) return bad('اكتب الاسم كاملًا كما في الهوية (ثلاثي على الأقل).');
    if (!/^\d{10}$/.test(idNumber) || idNumber[0] !== k.lead) return bad(`رقم ${docType} 10 أرقام ويبدأ بـ ${k.lead}.`);
    if (!luhn10(idNumber)) return bad('رقم الهوية غير صحيح. تأكد من الأرقام.');
    const exp = toGreg(str(d.expiry, 12)), dob = toGreg(str(d.dob, 12));
    if (!exp) return bad('اكتب تاريخ انتهاء الهوية بالصيغة سنة/شهر/يوم.');
    if (exp < today) return bad('الهوية منتهية. جدّدها ثم قدّم الطلب.');
    if (dob && (today.getTime() - dob.getTime()) / 31557600000 < 18) return bad('صاحب المتجر لازم يكون عمره 18 سنة أو أكثر.');
    checks.number = { luhn: true, lead: true };
    checks.expiry = { valid: true, days: Math.round((exp.getTime() - today.getTime()) / 864e5) };
    if ((checks.expiry as { days: number }).days < 30) add('expires_soon', 10);
    const t = await takeDocs(d.docs, ['front', 'selfie'], ['front', 'back', 'selfie']);
    if ('error' in t) return bad(t.error);
    docs = t.docs;
    idEnc = sealText(idNumber); idLast4 = idNumber.slice(-4); idHmac = fingerprint('id', idNumber);
    const dup = await db.webKyc.findFirst({ where: { idHmac, userId: { not: u.id } }, select: { id: true } });
    if (dup) add('id_used_by_other_account', 60);
    // مقارنة ما قرأه جوال البائع من الصورة بما كتبه (بيانات من المتصفح، استرشادية فقط)
    const ocr = (d.ocr ?? {}) as D;
    if (ocr && (ocr.no || ocr.name)) {
      checks.ocr = { source: 'client', number: ocr.no ? digits(ocr.no) === idNumber : null, name: ocr.name ? nameMatch(String(ocr.name), fullName) : null, expiry: ocr.exp ? str(ocr.exp, 12) === str(d.expiry, 12) : null };
      if ((checks.ocr as D).number === false) add('typed_number_differs_from_photo', 25);
      if ((checks.ocr as D).name === false) add('typed_name_differs_from_photo', 15);
    } else checks.ocr = { source: 'none' };
  } else {
    const no = docType === 'السجل التجاري' ? digits(d.crNumber) : str(d.crNumber, 20).toUpperCase();
    if (docType === 'السجل التجاري' && !/^[1-7]\d{9}$/.test(no)) return bad('رقم السجل التجاري 10 أرقام.');
    if (docType !== 'السجل التجاري' && !/^[A-Z0-9-]{4,20}$/.test(no)) return bad('اكتب رقم الوثيقة كما هو فيها.');
    const crName = str(d.crName, 160);
    if (crName.length < 2) return bad('اكتب الاسم التجاري كما في الوثيقة.');
    const exp = toGreg(str(d.crExpiry, 12));
    if (exp && exp < today) return bad('الوثيقة منتهية. جدّدها ثم قدّم الطلب.');
    const rep = str(d.repRole, 20);
    if (!['owner', 'manager', 'agent'].includes(rep)) return bad('حدّد صفتك في المنشأة.');
    const t = await takeDocs(d.docs, ['cr'], ['cr', 'extra']);
    if ('error' in t) return bad(t.error);
    docs = t.docs;
    if (rep === 'agent' && !docs.some((x) => x.part === 'extra')) return bad('أرفق تفويضًا أو وكالة تثبت صفتك في المنشأة.');
    crEnc = sealText(no); crLast4 = no.slice(-4); crHmac = fingerprint('cr', no);
    const dup = await db.webKyc.findFirst({ where: { crHmac, userId: { not: u.id } }, select: { id: true } });
    if (dup) add('cr_used_by_other_account', 40);
    const idK = await db.webKyc.findFirst({ where: { userId: u.id, level: 'id', status: { in: ['approved', ...OPEN] } }, orderBy: { createdAt: 'desc' } });
    if (!idK) add('no_identity_request', 20);
    checks.number = { format: true };
    checks.expiry = exp ? { valid: true, days: Math.round((exp.getTime() - today.getTime()) / 864e5) } : { valid: null };
    d.__crNo = no;
    d.__idK = idK?.idEnc ?? null;
    d.__crName = crName;
  }

  // فحص الصور: تكرار نفس الملف عند حساب آخر، علامات برامج التعديل، تشابه الصورة الشخصية مع صورة المستند
  for (const x of docs) {
    const sha = sha256(x.buf);
    const reuse = await db.webKycDoc.findFirst({ where: { sha }, select: { kycId: true } });
    if (reuse) {
      const other = await db.webKyc.findUnique({ where: { id: reuse.kycId }, select: { userId: true } });
      if (other && other.userId !== u.id) add('image_reused_by_other_account', 50);
    }
    if (x.info?.edited) add(`edited_with_${x.info.edited.toLowerCase()}`, 25);
  }
  const front = docs.find((x) => x.part === 'front'), selfie = docs.find((x) => x.part === 'selfie');
  if (front?.info?.ahash && selfie?.info?.ahash && hamming(front.info.ahash, selfie.info.ahash) <= 6) add('selfie_looks_like_document_photo', 30);
  checks.images = docs.map((x) => ({ part: x.part, w: x.info?.w ?? 0, h: x.info?.h ?? 0, sharp: x.info?.sharp ?? null, edited: x.info?.edited ?? null }));
  checks.flags = flags;
  checks.phone = { mask: str(d.phoneMask, 16) || null, real: false, note: 'رسائل SMS وواتساب غير مربوطة. الرمز الحالي تجريبي ولا يُعتبر تحققًا.' };

  // المصادر الرسمية: لا يُعتبر أي منها ناجحًا إلا برد فعلي
  const provider: Record<string, Check> = {};
  if (k.level === 'id') {
    provider.identity = await checkIdentity({ idNumber, dob: str(d.dob, 12) });
    provider.face = front && selfie ? await checkFace({ selfie: selfie.buf, idPhoto: front.buf }) : { status: 'not_configured', source: 'face', at: Date.now() };
  } else {
    let repId: string | null = null;
    try { repId = d.__idK ? openText(String(d.__idK)) : null; } catch { repId = null; }
    provider.registry = docType === 'السجل التجاري' ? await checkRegistry(String(d.__crNo), { idNumber: repId, name: fullName || u.name }) : { status: 'not_configured', source: 'registry', at: Date.now(), detail: 'لا توجد خدمة رسمية مربوطة للتحقق من هذه الوثيقة.' };
    if (provider.registry.status === 'failed') add('registry_check_failed', 40);
    if (provider.registry.data?.representative === false) add('not_listed_as_owner_or_manager', 30);
    if (provider.registry.data?.name && !nameMatch(String(provider.registry.data.name), String(d.__crName)) && !String(provider.registry.data.name).includes(String(d.__crName))) add('trade_name_differs_from_registry', 15);
  }

  const status = flags.some((f) => /other_account|registry_check_failed/.test(f)) ? 'suspicious' : 'new';
  await db.webKyc.updateMany({ where: { userId: u.id, level: k.level, status: 'more' }, data: { status: 'replaced', updatedAt: new Date() } });
  const row = await db.webKyc.create({
    data: {
      userId: u.id, slug, kind: k.level, docType, level: k.level, status,
      fullName: k.level === 'id' ? fullName : (fullName || u.name), nameEn: str(d.nameEn, 120) || null,
      idEnc, idLast4, idHmac, dob: str(d.dob, 12) || null, expiry: str(d.expiry, 12) || null,
      crEnc, crLast4, crHmac, crName: k.level === 'biz' ? String(d.__crName) : null, crExpiry: str(d.crExpiry, 12) || null, repRole: str(d.repRole, 20) || null,
      phoneMask: str(d.phoneMask, 16) || null, phoneTrial: true, checks: checks as object, provider: provider as object, risk: Math.min(100, risk),
    },
  });
  await db.webKycDoc.createMany({ data: docs.map((x) => ({ kycId: row.id, part: x.part, mime: x.mime, size: x.buf.length, sha: sha256(x.buf), ahash: x.info?.ahash ?? null, w: x.info?.w ?? 0, h: x.info?.h ?? 0, sharp: x.info?.sharp ?? null, data: sealBytes(x.buf) })) });
  await tlog({ id: u.id, email: u.email }, 'kyc.submit', `${row.id} / ${slug}`, { docType, level: k.level, risk: row.risk, flags });
  if (status === 'suspicious') await secEvent(u.id, 'kyc_suspicious', 3, { kyc: row.id, flags }, req);
  return ok({ id: row.id, status, label: ST_AR[status] });
}

// ───── مساعدات الإدارة ─────
async function staffGate(u: U, perm: WebPerm): Promise<{ role: StaffRole } | Out> {
  const role = await staffRole(u);
  if (!can(role, perm)) return bad('ما عندك صلاحية لهذا القسم.', 403);
  return { role: role! };
}
const isOut = (x: unknown): x is Out => !!x && typeof x === 'object' && 'body' in (x as object);
const maskEmail = (e: string) => e.replace(/^(.).*?(.)@/, '$1•••$2@');

async function retention() {
  const c = await db.setting.findUnique({ where: { key: 'web:kycret' } });
  const v = (c?.value as { approved?: number; rejected?: number }) ?? {};
  return { approved: Math.max(30, Math.min(3650, Number(v.approved) || 365)), rejected: Math.max(7, Math.min(3650, Number(v.rejected) || 90)) };
}
async function purgeDue() {
  const last = await db.setting.findUnique({ where: { key: 'web:purgeAt' } });
  if (last && Date.now() - Number(last.value) < 6 * 3600e3) return 0;
  await db.setting.upsert({ where: { key: 'web:purgeAt' }, create: { key: 'web:purgeAt', value: Date.now() }, update: { value: Date.now() } });
  const due = await db.webKyc.findMany({ where: { purgeAfter: { lt: new Date() } }, select: { id: true } });
  if (!due.length) return 0;
  const r = await db.webKycDoc.updateMany({ where: { kycId: { in: due.map((x) => x.id) }, purgedAt: null }, data: { data: null, purgedAt: new Date() } });
  if (r.count) await tlog(null, 'kyc.purge', `${r.count} docs`, { requests: due.length });
  return r.count;
}

function kycRow(k: Awaited<ReturnType<typeof db.webKyc.findFirst>> & object, email?: string) {
  return { id: k.id, uid: k.userId, email: email ?? null, slug: k.slug, docType: k.docType, level: k.level, status: k.status, label: ST_AR[k.status] ?? k.status, name: k.fullName, crName: k.crName, idLast4: k.idLast4, crLast4: k.crLast4, risk: k.risk, flags: ((k.checks as D)?.flags as string[]) ?? [], at: k.createdAt, decidedAt: k.decidedAt, reason: k.reason };
}

// ───── نقطة الدخول ─────
export async function webOp(op: string, d: D, req: Request): Promise<Out | null> {
  const s = await sessionOf(d);
  const needLogin = () => bad('انتهت الجلسة. سجّل الدخول مرة ثانية.', 401, { out: true });

  // ===== حساب البائع =====
  if (op === 'sec') {
    if (!s) return needLogin();
    const u = s.user;
    const [sec, sessions, events, bank, wds, kyc, trust] = await Promise.all([
      secOf(u.id),
      db.session.findMany({ where: { userId: u.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: 'desc' }, take: 30 }),
      db.webSecEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      db.webBank.findUnique({ where: { userId: u.id } }),
      db.webWithdrawal.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 30 }),
      db.webKyc.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      db.webTrust.findMany({ where: { userId: u.id } }),
    ]);
    const slugs = [...new Set([...kyc.map((k) => k.slug), ...trust.map((t) => t.slug), ...(Array.isArray(d.slugs) ? (d.slugs as unknown[]).map((x) => str(x, 60)).filter((x) => /^[a-z0-9-]{1,60}$/.test(x)).slice(0, 20) : [])])];
    const levels = Object.fromEntries(await Promise.all(slugs.map(async (sl) => { const l = await levelOf(u.id, sl); return [sl, { ...l, label: LEVEL_AR[l.level] }]; })));
    const ipMask = (ip: string | null) => (ip ? ip.replace(/(\d+)\.(\d+)$/, '•.•').replace(/:[0-9a-f]*:[0-9a-f]*$/i, ':•') : '');
    return ok({
      totp: sec.totpOn, recoveryLeft: ((sec.recovery as string[]) ?? []).length, pwChangedAt: sec.pwChangedAt,
      sessions: sessions.map((x) => ({ id: x.id, ua: x.userAgent ?? '', ip: ipMask(x.ip), at: x.createdAt, seen: x.lastSeenAt, me: x.id === s.id })),
      devices: ((sec.devices as { ua: string; first: number; last: number }[]) ?? []).map((x) => ({ ua: x.ua, first: x.first, last: x.last })),
      events: events.map((e) => ({ kind: e.kind, level: e.level, at: e.createdAt })),
      bank: bank ? { last4: bank.last4, bank: bank.bank, holder: bank.holder, nameMatch: bank.nameMatch, ownership: bank.ownership, holdUntil: bank.holdUntil, at: bank.updatedAt } : null,
      withdrawals: wds.map((w) => ({ id: w.id, amount: w.amount, status: w.status, reason: w.reason, reference: w.reference, at: w.createdAt, paidAt: w.paidAt })),
      kyc: kyc.map((k) => ({ id: k.id, slug: k.slug, docType: k.docType, level: k.level, status: k.status, label: ST_AR[k.status] ?? k.status, reason: ['rejected', 'more'].includes(k.status) ? k.reason : null, at: k.createdAt, decidedAt: k.decidedAt })),
      levels, providers: providerStatus(),
    });
  }

  if (op === 'sess.out' || op === 'sess.all') {
    if (!s) return needLogin();
    if (op === 'sess.out') {
      const id = str(d.id, 40);
      const r = await db.session.deleteMany({ where: { id, userId: s.userId } });
      if (!r.count) return bad('الجلسة غير موجودة.', 404);
    } else await db.session.deleteMany({ where: { userId: s.userId, id: { not: s.id } } });
    await secEvent(s.userId, op === 'sess.all' ? 'logout_all' : 'logout_device', 1, {}, req);
    return ok();
  }

  if (op === '2fa.init' || op === '2fa.on' || op === '2fa.off') {
    if (!s) return needLogin();
    const u = s.user;
    if (!(await rateLimit(`web-2fa-cfg:${u.id}`, 20, 3600))) return bad('محاولات كثيرة. انتظر ساعة.', 429);
    const sec = await secOf(u.id);
    if (op === '2fa.init') {
      if (sec.totpOn) return bad('التحقق بخطوتين مفعّل من قبل.');
      if (!(await verifyPassword(String(d.password ?? ''), u.passwordHash))) return bad('كلمة المرور غير صحيحة.', 401);
      const secret = newTotpSecret();
      await putSec(u.id, { totpEnc: sealText(secret), totpOn: false });
      return ok({ secret, uri: `otpauth://totp/${encodeURIComponent('زَبون')}:${encodeURIComponent(u.email)}?secret=${secret}&issuer=${encodeURIComponent('Zaboon')}&digits=6&period=30` });
    }
    if (op === '2fa.on') {
      if (sec.totpOn || !sec.totpEnc) return bad('ابدأ الإعداد من جديد.');
      if (totpCheck(openText(sec.totpEnc), String(d.code ?? '').trim()) < 0) return bad('الرمز غير صحيح. تأكد من وقت الجوال واكتب الرمز الحالي.');
      const codes = Array.from({ length: 8 }, () => randomToken(6).replace(/[-_]/g, 'X').toUpperCase().slice(0, 8));
      await putSec(u.id, { totpOn: true, totpAt: new Date(), recovery: codes.map((c) => sha256(c)) });
      await secEvent(u.id, '2fa_on', 1, {}, req);
      await tlog({ id: u.id, email: u.email }, 'account.2fa_on', u.email);
      after(() => sendEmail(u.email, 'تفعيل التحقق بخطوتين', 'تم تفعيل التحقق بخطوتين لحسابك في زَبون. إن لم تكن أنت، تواصل مع الدعم فورًا.'));
      return ok({ recovery: codes });
    }
    if (!sec.totpOn) return bad('التحقق بخطوتين غير مفعّل.');
    if (!(await verifyPassword(String(d.password ?? ''), u.passwordHash))) return bad('كلمة المرور غير صحيحة.', 401);
    if (!(await second(u, d.code))) return bad('رمز التحقق غير صحيح.', 401);
    await putSec(u.id, { totpOn: false, totpEnc: null, recovery: [] });
    await secEvent(u.id, '2fa_off', 2, {}, req);
    await tlog({ id: u.id, email: u.email }, 'account.2fa_off', u.email);
    after(() => sendEmail(u.email, 'إيقاف التحقق بخطوتين', 'تم إيقاف التحقق بخطوتين لحسابك في زَبون. إن لم تكن أنت، غيّر كلمة المرور فورًا.'));
    return ok();
  }

  if (op === 'pw.change') {
    if (!s) return needLogin();
    const u = s.user;
    if (!(await rateLimit(`web-pw:${u.id}`, 10, 3600))) return bad('محاولات كثيرة. انتظر ساعة.', 429);
    const nw = String(d.next ?? '');
    if (nw.length < PW_MIN || nw.length > 200) return bad(`كلمة المرور الجديدة ${PW_MIN} خانات على الأقل.`);
    if (!(await verifyPassword(String(d.password ?? ''), u.passwordHash))) { await secEvent(u.id, 'pw_change_wrong', 2, {}, req); return bad('كلمة المرور الحالية غير صحيحة.', 401); }
    if (!(await second(u, d.code))) return bad('رمز التحقق بخطوتين غير صحيح.', 401);
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(nw) } });
    await db.session.deleteMany({ where: { userId: u.id, id: { not: s.id } } });
    await putSec(u.id, { pwChangedAt: new Date() });
    await secEvent(u.id, 'pw_changed', 2, {}, req);
    await tlog({ id: u.id, email: u.email }, 'account.password', u.email);
    after(() => sendEmail(u.email, 'تغيّرت كلمة المرور', 'تم تغيير كلمة مرور حسابك في زَبون وتسجيل الخروج من الأجهزة الأخرى. إن لم تكن أنت، استخدم «نسيت كلمة المرور» فورًا وتواصل مع الدعم.'));
    return ok();
  }

  if (op === 'kyc.submit') {
    if (!s) return needLogin();
    return kycSubmit(s.user, d, req);
  }

  if (op === 'bank.set') {
    if (!s) return needLogin();
    const u = s.user;
    if (!(await rateLimit(`web-bank:${u.id}`, 6, 86400))) return bad('محاولات كثيرة اليوم. حاول بكرة.', 429);
    const iban = validIban(String(d.iban ?? ''));
    if (!iban) return bad('رقم الآيبان غير صحيح. يبدأ بـ SA ويتكون من 24 خانة.');
    const holder = str(d.holder, 120).replace(/\s+/g, ' ');
    if (holder.split(' ').length < 2) return bad('اكتب اسم صاحب الحساب كما في البنك.');
    if (!(await verifyPassword(String(d.password ?? ''), u.passwordHash))) { await secEvent(u.id, 'bank_change_wrong_password', 2, {}, req); return bad('كلمة المرور غير صحيحة.', 401); }
    if (!(await second(u, d.code))) return bad('رمز التحقق بخطوتين غير صحيح.', 401);
    const idK = await db.webKyc.findFirst({ where: { userId: u.id, level: 'id', status: 'approved' }, orderBy: { decidedAt: 'desc' } });
    if (!idK) return bad('وثّق هويتك أولًا، بعدها تقدر تضيف الحساب البنكي.', 403);
    const match = nameMatch(holder, idK.fullName) || (!!idK.nameEn && nameMatch(holder, idK.nameEn));
    const prev = await db.webBank.findUnique({ where: { userId: u.id } });
    const fp = fingerprint('iban', iban);
    const dupBank = await db.webSecEvent.findFirst({ where: { kind: 'bank_set', userId: { not: u.id }, data: { path: ['fp'], equals: fp } } });
    const holdUntil = new Date(Date.now() + (prev ? 72 : 24) * 3600e3);
    const own = await checkBankOwnership({ iban, name: idK.fullName });
    await db.webBank.upsert({
      where: { userId: u.id },
      create: { userId: u.id, ibanEnc: sealText(iban), last4: iban.slice(-4), bank: BANKS[iban.slice(4, 6)] ?? 'بنك آخر', holder, nameMatch: match, ownership: own.status === 'passed' ? 'verified' : 'unverified', holdUntil },
      update: { ibanEnc: sealText(iban), last4: iban.slice(-4), bank: BANKS[iban.slice(4, 6)] ?? 'بنك آخر', holder, nameMatch: match, ownership: own.status === 'passed' ? 'verified' : 'unverified', holdUntil, changes: { increment: 1 }, updatedAt: new Date() },
    });
    await secEvent(u.id, 'bank_set', prev ? 3 : 2, { fp, last4: iban.slice(-4), nameMatch: match, changed: !!prev, sharedWithOther: !!dupBank }, req);
    await tlog({ id: u.id, email: u.email }, prev ? 'money.bank_change' : 'money.bank_add', u.email, { last4: iban.slice(-4), nameMatch: match, sharedWithOther: !!dupBank }, { money: true });
    after(() => sendEmail(u.email, prev ? 'تغيّر الحساب البنكي' : 'أُضيف حساب بنكي', `${prev ? 'تم تغيير' : 'تمت إضافة'} الحساب البنكي لاستلام أرباحك في زَبون (ينتهي بـ ${iban.slice(-4)}). السحب يتوقف ${prev ? '72' : '24'} ساعة للحماية. إن لم تكن أنت، غيّر كلمة المرور فورًا وتواصل مع الدعم.`));
    return ok({ last4: iban.slice(-4), nameMatch: match, holdUntil });
  }

  if (op === 'wd.req') {
    if (!s) return needLogin();
    const u = s.user;
    if (!(await rateLimit(`web-wd:${u.id}`, 10, 86400))) return bad('محاولات كثيرة اليوم.', 429);
    const idem = str(d.idem, 64), slug = str(d.slug, 60), amount = Math.round(Number(d.amount) * 100);
    if (!/^[\w-]{12,64}$/.test(idem)) return bad('طلب غير صالح.');
    const same = await db.webWithdrawal.findUnique({ where: { userId_idem: { userId: u.id, idem } } });
    if (same) return ok({ id: same.id, status: same.status, dup: true });
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return bad('اختر المتجر.');
    if (!Number.isFinite(amount) || amount < 1000 || amount > 100_000_000) return bad('أقل مبلغ للسحب 10 ريال.');
    const lvl = await levelOf(u.id, slug);
    if (!['id', 'id_biz', 'biz'].includes(lvl.level)) return bad('السحب يحتاج متجرًا موثّقًا من إدارة زَبون.', 403);
    const bank = await db.webBank.findUnique({ where: { userId: u.id } });
    if (!bank) return bad('أضف حسابك البنكي أولًا.', 403);
    if (bank.holdUntil && bank.holdUntil > new Date()) return bad('تغيّر الحساب البنكي مؤخرًا، فالسحب موقوف مؤقتًا للحماية.', 403, { holdUntil: bank.holdUntil });
    if (!(await second(u, d.code))) return bad('رمز التحقق بخطوتين غير صحيح.', 401);
    const openW = await db.webWithdrawal.findFirst({ where: { userId: u.id, status: { in: ['review', 'approved'] } } });
    if (openW) return bad('عندك طلب سحب قيد المعالجة. انتظر حتى يكتمل.', 409);
    const flags = ['balance_not_verified_by_server'];
    const recentDevice = await db.webSecEvent.findFirst({ where: { userId: u.id, kind: 'new_device', createdAt: { gt: new Date(Date.now() - 864e5) } } });
    if (recentDevice) flags.push('new_device_last_24h');
    if (bank.changes > 0 && Date.now() - bank.updatedAt.getTime() < 7 * 864e5) flags.push('bank_changed_last_7d');
    if (!bank.nameMatch) flags.push('bank_name_differs_from_identity');
    if (amount > 500_000) flags.push('large_amount');
    try {
      const w = await db.webWithdrawal.create({ data: { userId: u.id, slug, amount, last4: bank.last4, idem, flags } });
      await tlog({ id: u.id, email: u.email }, 'money.withdraw_request', `${w.id} / ${slug}`, { amount, flags }, { money: true });
      if (flags.length > 2) await secEvent(u.id, 'withdraw_flagged', 2, { id: w.id, flags }, req);
      return ok({ id: w.id, status: w.status });
    } catch {
      const again = await db.webWithdrawal.findUnique({ where: { userId_idem: { userId: u.id, idem } } });
      return again ? ok({ id: again.id, status: again.status, dup: true }) : bad('تعذّر إنشاء الطلب.', 500);
    }
  }

  if (op === 'wd.cancel') {
    if (!s) return needLogin();
    const r = await db.webWithdrawal.updateMany({ where: { id: str(d.id, 40), userId: s.userId, status: 'review' }, data: { status: 'cancelled', reason: 'ألغاه البائع', decidedAt: new Date() } });
    if (!r.count) return bad('ما يمكن إلغاء الطلب الحين.', 409);
    await tlog({ id: s.userId, email: s.user.email }, 'money.withdraw_cancel', str(d.id, 40), {}, { money: true });
    return ok();
  }

  // ===== لوحة الإدارة =====
  if (!op.startsWith('st.')) return null;
  if (!s) return needLogin();
  const u = s.user;
  if (!(await rateLimit(`web-staff:${u.id}`, 900, 3600))) return bad('محاولات كثيرة.', 429);

  if (op === 'st.me') {
    const role = await staffRole(u);
    if (!role) return bad('هذه الصفحة لفريق زَبون فقط.', 403);
    return ok({ role, roleLabel: ROLE_AR[role], perms: permsOf(role), providers: providerStatus() });
  }

  if (op === 'st.users') {
    const g = await staffGate(u, 'users.read'); if (isOut(g)) return g;
    const [users, staff, sess] = await Promise.all([
      db.user.findMany({ where: { isDemo: false }, orderBy: { createdAt: 'desc' }, take: 2000, select: { id: true, email: true, name: true, role: true, status: true, createdAt: true } }),
      db.webStaff.findMany(),
      db.session.groupBy({ by: ['userId'], _max: { lastSeenAt: true } }),
    ]);
    const sm = Object.fromEntries(staff.map((x) => [x.userId, x.role])), seen = Object.fromEntries(sess.map((x) => [x.userId, x._max.lastSeenAt]));
    return ok({ users: users.map((x) => ({ ...x, staff: x.role === 'ADMIN' ? 'admin' : sm[x.id] ?? null, seen: seen[x.id] ?? null })) });
  }

  if (op === 'st.staff') {
    const g = await staffGate(u, 'staff.manage'); if (isOut(g)) return g;
    const email = String(d.email ?? '').trim().toLowerCase(), role = str(d.role, 12);
    const t = await db.user.findUnique({ where: { email }, select: { id: true, email: true, role: true, status: true } });
    if (!t) return bad('ما فيه حساب بهذا البريد. لازم يسجّل في زَبون أولًا.', 404);
    if (t.role === 'ADMIN') return bad('حساب مدير النظام ما يتغيّر من هنا.');
    if (t.id === u.id) return bad('ما تقدر تغيّر صلاحيتك أنت.');
    if (role === 'none') await db.webStaff.deleteMany({ where: { userId: t.id } });
    else if ((STAFF_ROLES as readonly string[]).includes(role)) await db.webStaff.upsert({ where: { userId: t.id }, create: { userId: t.id, role, grantedBy: u.id }, update: { role, grantedBy: u.id } });
    else return bad('صلاحية غير معروفة.');
    await tlog({ id: u.id, email: u.email, role: g.role }, role === 'none' ? 'staff.remove' : 'staff.grant', t.email, { role });
    await secEvent(t.id, 'staff_role_changed', 2, { role });
    return ok();
  }

  if (op === 'st.kyc') {
    const g = await staffGate(u, 'kyc.read'); if (isOut(g)) return g;
    await purgeDue().catch(() => 0);
    const rows = await db.webKyc.findMany({ orderBy: { createdAt: 'desc' }, take: 500 });
    const emails = Object.fromEntries((await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, email: true } })).map((x) => [x.id, x.email]));
    const showMail = can(g.role, 'kyc.docs') || g.role === 'support';
    return ok({ rows: rows.map((k) => kycRow(k, showMail ? emails[k.userId] : maskEmail(emails[k.userId] ?? ''))), counts: rows.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {} as Record<string, number>), retention: await retention() });
  }

  if (op === 'st.kyc.get') {
    const g = await staffGate(u, 'kyc.read'); if (isOut(g)) return g;
    const k = await db.webKyc.findUnique({ where: { id: str(d.id, 40) } });
    if (!k) return bad('الطلب غير موجود.', 404);
    const docsOk = can(g.role, 'kyc.docs') || (k.status === 'escalated' && can(g.role, 'kyc.escalated'));
    if (k.status === 'new' && can(g.role, 'kyc.decide')) {
      const r = await db.webKyc.updateMany({ where: { id: k.id, status: 'new' }, data: { status: 'review', reviewerId: u.id, updatedAt: new Date() } });
      if (r.count) { k.status = 'review'; await tlog({ id: u.id, email: u.email, role: g.role }, 'kyc.open', k.id); }
    }
    const [docs, owner, others, history] = await Promise.all([
      db.webKycDoc.findMany({ where: { kycId: k.id }, select: { id: true, part: true, mime: true, size: true, w: true, h: true, sharp: true, purgedAt: true, createdAt: true } }),
      db.user.findUnique({ where: { id: k.userId }, select: { email: true, name: true, createdAt: true, status: true } }),
      db.webKyc.findMany({ where: { userId: k.userId, id: { not: k.id } }, orderBy: { createdAt: 'desc' }, take: 10 }),
      db.webTrustLog.findMany({ where: { target: { startsWith: k.id } }, orderBy: { seq: 'asc' }, take: 50 }),
    ]);
    let idNumber: string | null = null, crNumber: string | null = null;
    if (docsOk && d.full === true) {
      try { idNumber = k.idEnc ? openText(k.idEnc) : null; crNumber = k.crEnc ? openText(k.crEnc) : null; } catch { /* مفتاح تغيّر */ }
      await tlog({ id: u.id, email: u.email, role: g.role }, 'kyc.view_number', k.id, { which: idNumber ? 'id' : 'cr' });
    }
    const trust = await levelOf(k.userId, k.slug);
    return ok({
      kyc: { ...kycRow(k, docsOk || g.role === 'support' ? owner?.email : maskEmail(owner?.email ?? '')), nameEn: k.nameEn, dob: docsOk ? k.dob : null, expiry: k.expiry, crExpiry: k.crExpiry, repRole: k.repRole, phoneMask: k.phoneMask, phoneTrial: k.phoneTrial, checks: k.checks, provider: k.provider, idNumber, crNumber, purgeAfter: k.purgeAfter, reviewerId: k.reviewerId },
      owner: owner ? { name: owner.name, since: owner.createdAt, status: owner.status } : null,
      docs: docsOk ? docs.map((x) => ({ ...x, purged: !!x.purgedAt })) : [], docsHidden: !docsOk,
      others: others.map((o) => kycRow(o)), trust: { ...trust, label: LEVEL_AR[trust.level] },
      history: history.map((h) => ({ actor: h.actor, role: h.role, action: h.action, data: h.data, at: h.createdAt })),
      can: { decide: can(g.role, 'kyc.decide') && (k.status !== 'escalated' || can(g.role, 'kyc.escalated')) && (k.status !== 'suspicious' || g.role === 'admin') || (k.status === 'escalated' && can(g.role, 'kyc.escalated')), docs: docsOk, trust: can(g.role, 'trust.change') },
    });
  }

  if (op === 'st.kyc.doc') {
    const g = await staffGate(u, 'kyc.read'); if (isOut(g)) return g;
    const x = await db.webKycDoc.findUnique({ where: { id: str(d.doc, 40) } });
    if (!x) return bad('الملف غير موجود.', 404);
    const k = await db.webKyc.findUnique({ where: { id: x.kycId }, select: { id: true, status: true } });
    if (!k || !(can(g.role, 'kyc.docs') || (k.status === 'escalated' && can(g.role, 'kyc.escalated')))) { await tlog({ id: u.id, email: u.email, role: g.role }, 'kyc.doc_denied', x.kycId, {}, { result: 'denied' }); return bad('ما عندك صلاحية لمشاهدة المستندات.', 403); }
    if (!x.data) return bad('انحذف الملف بعد انتهاء مدة الاحتفاظ.', 410);
    if (!(await rateLimit(`web-doc:${u.id}`, 200, 3600))) return bad('مشاهدات كثيرة. انتظر قليلًا.', 429);
    const dl = d.dl === true;
    await tlog({ id: u.id, email: u.email, role: g.role }, dl ? 'kyc.doc_download' : 'kyc.doc_view', k.id, { part: x.part });
    return ok({ mime: x.mime, b64: openBytes(Buffer.from(x.data)).toString('base64'), part: x.part, by: u.email });
  }

  if (op === 'st.kyc.act') {
    const g = await staffGate(u, 'kyc.read'); if (isOut(g)) return g;
    const k = await db.webKyc.findUnique({ where: { id: str(d.id, 40) } });
    if (!k) return bad('الطلب غير موجود.', 404);
    const a = str(d.a, 12), reason = str(d.reason, 500);
    const mayDecide = (can(g.role, 'kyc.decide') && k.status !== 'escalated' && (k.status !== 'suspicious' || g.role === 'admin')) || (k.status === 'escalated' && can(g.role, 'kyc.escalated'));
    if (!mayDecide) return bad(k.status === 'suspicious' ? 'الطلب المشبوه يقرّره مدير النظام.' : k.status === 'escalated' ? 'الطلب المصعّد يقرّره مسؤول المراجعة أو مدير النظام.' : 'ما عندك صلاحية لقرار التوثيق.', 403);
    if (k.userId === u.id) return bad('ما تقدر تراجع طلب توثيقك أنت.', 403);
    if (!DECIDABLE.includes(k.status)) return bad(`الطلب ${ST_AR[k.status] ?? k.status} وما يقبل قرارًا جديدًا.`);
    const map: Record<string, string> = { approve: 'approved', reject: 'rejected', more: 'more', hold: 'hold', escalate: 'escalated', suspicious: 'suspicious' };
    const to = map[a];
    if (!to) return bad('إجراء غير معروف.');
    if (a !== 'approve' && reason.length < 5) return bad('اكتب السبب بوضوح (5 أحرف على الأقل).');
    if (a === 'approve') {
      const docs = await db.webKycDoc.findMany({ where: { kycId: k.id }, select: { part: true, data: true } });
      if (!docs.length || docs.some((x) => !x.data)) return bad('ما يمكن اعتماد طلب بدون مستنداته.');
      const list = Array.isArray(d.checklist) ? (d.checklist as unknown[]).map(String) : [];
      const need = k.level === 'id' ? ['doc_clear', 'name_match', 'number_match', 'expiry_ok', 'face_match'] : ['doc_clear', 'name_match', 'number_match', 'expiry_ok', 'rep_ok'];
      const miss = need.filter((x) => !list.includes(x));
      if (miss.length) return bad('أكمل قائمة المراجعة كاملة قبل الاعتماد.');
      const viewed = await db.webTrustLog.count({ where: { actorId: u.id, action: 'kyc.doc_view', target: k.id } });
      if (!viewed) return bad('افتح صور المستندات وراجعها قبل الاعتماد.');
    }
    const ret = await retention();
    const final = to === 'approved' || to === 'rejected';
    const r = await db.webKyc.updateMany({ where: { id: k.id, status: k.status }, data: { status: to, reason: a === 'approve' ? null : reason, reviewerId: u.id, decidedAt: final ? new Date() : k.decidedAt, purgeAfter: final ? new Date(Date.now() + (to === 'approved' ? ret.approved : ret.rejected) * 864e5) : null, updatedAt: new Date() } });
    if (!r.count) return bad('تغيّرت حالة الطلب للتو. حدّث الصفحة.', 409);
    if (to === 'approved') {
      await db.webTrust.upsert({ where: { userId_slug: { userId: k.userId, slug: k.slug } }, create: { userId: k.userId, slug: k.slug, idOk: k.level === 'id', bizOk: k.level === 'biz', since: new Date() }, update: { ...(k.level === 'id' ? { idOk: true } : { bizOk: true }), state: 'active', note: null, since: new Date(), updatedAt: new Date() } });
      await setDec(k.userId, k.slug, { ver: 'ok', reason: '', vat: Date.now(), kyc: k.id });
    } else if (to === 'rejected' || to === 'more') {
      const lv = await levelOf(k.userId, k.slug);
      if (!['id', 'biz', 'id_biz'].includes(lv.level)) await setDec(k.userId, k.slug, { ver: 'none', reason, vat: Date.now() });
    }
    await tlog({ id: u.id, email: u.email, role: g.role }, `kyc.${a}`, k.id, { from: k.status, to, reason: reason || undefined, checklist: a === 'approve' ? d.checklist : undefined });
    const owner = await db.user.findUnique({ where: { id: k.userId }, select: { email: true } });
    if (owner && ['approved', 'rejected', 'more'].includes(to)) after(() => sendEmail(owner.email, to === 'approved' ? 'تم توثيق متجرك' : to === 'more' ? 'طلب التوثيق يحتاج استكمال' : 'تم رفض طلب التوثيق', to === 'approved' ? `تم اعتماد توثيق ${k.level === 'id' ? 'الهوية' : 'المنشأة'} لمتجرك في زَبون.` : `السبب: ${reason}\nافتح لوحة متجرك في زَبون لتعديل الطلب.`));
    return ok({ status: to, label: ST_AR[to] });
  }

  if (op === 'st.trust') {
    const g = await staffGate(u, 'trust.change'); if (isOut(g)) return g;
    const uid = str(d.uid, 40), slug = str(d.slug, 60), state = str(d.state, 12), reason = str(d.reason, 300);
    if (!['active', 'suspended', 'revoked'].includes(state)) return bad('حالة غير معروفة.');
    if (reason.length < 5) return bad('اكتب السبب بوضوح.');
    if (state === 'revoked' && g.role !== 'admin' && g.role !== 'verify') return bad('إلغاء التوثيق لمسؤول التوثيق أو مدير النظام.', 403);
    if (uid === u.id) return bad('ما تقدر تغيّر توثيق متجرك أنت.', 403);
    await db.webTrust.upsert({ where: { userId_slug: { userId: uid, slug } }, create: { userId: uid, slug, state, note: reason }, update: { state, note: reason, updatedAt: new Date() } });
    if (state === 'revoked') await db.webKyc.updateMany({ where: { userId: uid, slug, status: 'approved' }, data: { status: 'rejected', reason: `أُلغي التوثيق: ${reason}`, updatedAt: new Date() } });
    const lv = await levelOf(uid, slug);
    await setDec(uid, slug, ['id', 'biz', 'id_biz'].includes(lv.level) ? { ver: 'ok', reason: '' } : { ver: 'none', reason });
    await tlog({ id: u.id, email: u.email, role: g.role }, `trust.${state}`, `${uid} / ${slug}`, { reason });
    return ok({ level: lv.level, label: LEVEL_AR[lv.level] });
  }

  if (op === 'st.sec') {
    const g = await staffGate(u, 'sec.read'); if (isOut(g)) return g;
    const since = new Date(Date.now() - 30 * 864e5);
    const [events, kycFlag, wds, banks, secs] = await Promise.all([
      db.webSecEvent.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: 'desc' }, take: 500 }),
      db.webKyc.findMany({ where: { OR: [{ status: 'suspicious' }, { risk: { gte: 30 } }] }, orderBy: { createdAt: 'desc' }, take: 100 }),
      db.webWithdrawal.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: 'desc' }, take: 200 }),
      db.webBank.findMany({ orderBy: { updatedAt: 'desc' }, take: 200 }),
      db.webSec.findMany({ select: { userId: true, devices: true, totpOn: true } }),
    ]);
    const ids = [...new Set([...events.map((e) => e.userId), ...kycFlag.map((k) => k.userId), ...wds.map((w) => w.userId), ...banks.map((b) => b.userId)].filter(Boolean) as string[])];
    const users = Object.fromEntries((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, name: true, status: true } })).map((x) => [x.id, x]));
    // تقييم المخاطر: إشارات متعددة بأوزان، للمساعدة فقط. ما فيه أي إجراء آلي يعتمد عليه
    const W: Record<string, number> = { login_fail: 2, login_burst: 10, new_device: 6, bank_set: 12, bank_change_wrong_password: 10, pw_change_wrong: 6, kyc_suspicious: 30, withdraw_flagged: 15, '2fa_off': 8, recovery_code_used: 8 };
    const score: Record<string, { score: number; signals: Record<string, number> }> = {};
    for (const e of events) {
      if (!e.userId || !W[e.kind]) continue;
      const x = (score[e.userId] ??= { score: 0, signals: {} });
      x.signals[e.kind] = (x.signals[e.kind] ?? 0) + 1;
    }
    for (const [id, x] of Object.entries(score)) {
      // كل إشارة تحسب حتى حد معيّن، فما يرتفع التقييم بسبب إشارة واحدة متكررة
      x.score = Math.min(100, Object.entries(x.signals).reduce((a, [k, n]) => a + Math.min(n, 3) * W[k], 0));
      const kinds = Object.keys(x.signals).length;
      if (kinds < 2) x.score = Math.min(x.score, 25);
      void id;
    }
    const devCount = Object.fromEntries(secs.map((x) => [x.userId, ((x.devices as unknown[]) ?? []).length]));
    return ok({
      events: events.map((e) => ({ id: e.id, uid: e.userId, email: e.userId ? users[e.userId]?.email ?? null : null, kind: e.kind, level: e.level, ip: e.ip, ua: e.ua, data: e.data, at: e.createdAt, reviewed: !!e.reviewedAt, note: e.note })),
      risky: Object.entries(score).filter(([, x]) => x.score >= 20).sort((a, b) => b[1].score - a[1].score).slice(0, 50).map(([id, x]) => ({ uid: id, email: users[id]?.email ?? null, ...x, devices: devCount[id] ?? 0, twoFa: !!secs.find((s) => s.userId === id)?.totpOn })),
      kyc: kycFlag.map((k) => kycRow(k, users[k.userId]?.email)),
      withdrawals: wds.filter((w) => ((w.flags as string[]) ?? []).length > 1).map((w) => ({ id: w.id, email: users[w.userId]?.email ?? null, amount: w.amount, status: w.status, flags: w.flags, at: w.createdAt })),
      banks: banks.map((b) => ({ uid: b.userId, email: users[b.userId]?.email ?? null, last4: b.last4, bank: b.bank, nameMatch: b.nameMatch, changes: b.changes, holdUntil: b.holdUntil, at: b.updatedAt })),
      can: { review: can(g.role, 'sec.review') },
    });
  }

  if (op === 'st.sec.review') {
    const g = await staffGate(u, 'sec.review'); if (isOut(g)) return g;
    const note = str(d.note, 300);
    if (note.length < 3) return bad('اكتب ملاحظة المراجعة.');
    const r = await db.webSecEvent.updateMany({ where: { id: str(d.id, 40), reviewedAt: null }, data: { reviewedAt: new Date(), reviewedBy: u.id, note } });
    if (!r.count) return bad('الحدث غير موجود أو تمت مراجعته.');
    await tlog({ id: u.id, email: u.email, role: g.role }, 'sec.review', str(d.id, 40), { note });
    return ok();
  }

  if (op === 'st.money') {
    const g = await staffGate(u, 'money.read'); if (isOut(g)) return g;
    const [wds, banks] = await Promise.all([db.webWithdrawal.findMany({ orderBy: { createdAt: 'desc' }, take: 300 }), db.webBank.findMany({ orderBy: { updatedAt: 'desc' }, take: 300 })]);
    const users = Object.fromEntries((await db.user.findMany({ where: { id: { in: [...new Set([...wds.map((w) => w.userId), ...banks.map((b) => b.userId)])] } }, select: { id: true, email: true, name: true } })).map((x) => [x.id, x]));
    const log = await db.webTrustLog.findMany({ where: { money: true }, orderBy: { seq: 'desc' }, take: 100 });
    return ok({
      withdrawals: wds.map((w) => ({ id: w.id, uid: w.userId, email: users[w.userId]?.email ?? null, slug: w.slug, amount: w.amount, last4: w.last4, status: w.status, flags: w.flags, reason: w.reason, reference: w.reference, at: w.createdAt, decidedAt: w.decidedAt, paidAt: w.paidAt })),
      banks: banks.map((b) => ({ uid: b.userId, email: users[b.userId]?.email ?? null, last4: b.last4, bank: b.bank, holder: b.holder, nameMatch: b.nameMatch, ownership: b.ownership, holdUntil: b.holdUntil, changes: b.changes, at: b.updatedAt })),
      log: log.map((l) => ({ seq: Number(l.seq), actor: l.actor, action: l.action, target: l.target, data: l.data, at: l.createdAt })),
      can: { decide: can(g.role, 'money.decide') }, gateway: false,
    });
  }

  if (op === 'st.money.act') {
    const g = await staffGate(u, 'money.decide'); if (isOut(g)) return g;
    const w = await db.webWithdrawal.findUnique({ where: { id: str(d.id, 40) } });
    if (!w) return bad('الطلب غير موجود.', 404);
    if (w.userId === u.id) return bad('ما تقدر تعتمد سحبك أنت.', 403);
    const a = str(d.a, 10), reason = str(d.reason, 300), reference = str(d.reference, 80);
    const flow: Record<string, [string, string]> = { approve: ['review', 'approved'], reject: ['review', 'rejected'], paid: ['approved', 'paid'], cancel: ['approved', 'rejected'] };
    const f = flow[a];
    if (!f) return bad('إجراء غير معروف.');
    if ((a === 'reject' || a === 'cancel') && reason.length < 5) return bad('اكتب سبب الرفض.');
    if (a === 'paid' && reference.length < 4) return bad('اكتب رقم مرجع التحويل البنكي.');
    if (a === 'approve') { const bank = await db.webBank.findUnique({ where: { userId: w.userId } }); if (!bank || bank.last4 !== w.last4) return bad('الحساب البنكي تغيّر بعد الطلب. ارفض الطلب واطلب من البائع طلبًا جديدًا.'); }
    // القفل على الحالة المتوقعة يمنع تنفيذ نفس الطلب مرتين لو ضغط موظفان معًا
    const r = await db.webWithdrawal.updateMany({ where: { id: w.id, status: f[0] }, data: { status: f[1], reason: reason || w.reason, reference: reference || w.reference, decidedBy: u.id, decidedAt: new Date(), ...(a === 'paid' ? { paidAt: new Date() } : {}) } });
    if (!r.count) return bad('تغيّرت حالة الطلب للتو. حدّث الصفحة.', 409);
    await tlog({ id: u.id, email: u.email, role: g.role }, `money.withdraw_${a}`, `${w.id} / ${w.slug}`, { amount: w.amount, reason: reason || undefined, reference: reference || undefined }, { money: true });
    const owner = await db.user.findUnique({ where: { id: w.userId }, select: { email: true } });
    if (owner) after(() => sendEmail(owner.email, a === 'paid' ? 'تم تحويل أرباحك' : a === 'approve' ? 'اعتُمد طلب السحب' : 'رُفض طلب السحب', a === 'paid' ? `حوّلنا ${(w.amount / 100).toFixed(2)} ريال لحسابك المنتهي بـ ${w.last4}. رقم المرجع: ${reference}` : a === 'approve' ? `اعتُمد طلب سحب ${(w.amount / 100).toFixed(2)} ريال وجاري التحويل.` : `السبب: ${reason}`));
    return ok({ status: f[1] });
  }

  if (op === 'st.log' || op === 'st.log.verify') {
    const g = await staffGate(u, 'log.read'); if (isOut(g)) return g;
    if (op === 'st.log.verify') { const v = await verifyChain(); await tlog({ id: u.id, email: u.email, role: g.role }, 'log.verify', null, v, { result: v.ok ? 'ok' : 'broken' }); return ok(v); }
    const before = Number(d.before) || 0, q = str(d.q, 60);
    const rows = await db.webTrustLog.findMany({ where: { ...(before ? { seq: { lt: BigInt(before) } } : {}), ...(q ? { OR: [{ action: { contains: q } }, { actor: { contains: q } }, { target: { contains: q } }] } : {}) }, orderBy: { seq: 'desc' }, take: 100 });
    return ok({ rows: rows.map((l) => ({ seq: Number(l.seq), actor: l.actor, role: l.role, action: l.action, target: l.target, result: l.result, money: l.money, ip: l.ip, data: l.data, at: l.createdAt, hash: l.hash.slice(0, 12) })) });
  }

  if (op === 'st.cfg') {
    const g = await staffGate(u, 'cfg.manage'); if (isOut(g)) return g;
    const approved = Number(d.approved), rejected = Number(d.rejected);
    if (!(approved >= 30 && approved <= 3650 && rejected >= 7 && rejected <= 3650)) return bad('المدة بين 30 و3650 يوم للمقبول، و7 و3650 للمرفوض.');
    await db.setting.upsert({ where: { key: 'web:kycret' }, create: { key: 'web:kycret', value: { approved, rejected } }, update: { value: { approved, rejected } } });
    await tlog({ id: u.id, email: u.email, role: g.role }, 'cfg.retention', null, { approved, rejected });
    return ok();
  }

  return bad('غير موجود', 404);
}

/** قرار الإدارة القديم على المتجر (web:dec) يبقى بوابة البيع الحالية، ويتحدّث من مركز التحقق فقط */
async function setDec(uid: string, slug: string, v: Record<string, unknown>) {
  const key = `web:dec:${uid}`;
  const r = await db.setting.findUnique({ where: { key } });
  const dec = ((r?.value as Record<string, Record<string, unknown>>) ?? {});
  dec[slug] = { ...(dec[slug] ?? {}), ...v };
  await db.setting.upsert({ where: { key }, create: { key, value: dec as object }, update: { value: dec as object } });
}
