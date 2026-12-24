import { after } from 'next/server';
import { db } from '@/lib/db';
import { emailReady } from '@/lib/env';
import { clientIp, rateLimit } from '@/lib/auth';
import { hashPassword, randomToken, sha256, verifyPassword } from '@/lib/crypto';
import { sendEmail } from '@/lib/notify';

/** واجهة حسابات لموقع زَبون الجديد (zaboon-web): إنشاء حساب، دخول، رابط استعادة، تعيين كلمة مرور. */
export const dynamic = 'force-dynamic';

const WEB = (process.env.WEB_APP_URL || 'https://zaboon-web.onrender.com').replace(/\/$/, '');
const ORIGINS = new Set([WEB, ...(process.env.WEB_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)]);

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  const h: Record<string, string> = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
  if (ORIGINS.has(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
const reply = (req: Request, body: object, status = 200) => Response.json(body, { status, headers: cors(req) });
const DUMMY = hashPassword('not-a-real-password');
const mailOf = (v: unknown) => { const s = String(v ?? '').trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(s) && s.length <= 254 ? s : ''; };
const pwOf = (v: unknown) => { const p = String(v ?? ''); return p.length >= 6 && p.length <= 200 ? p : ''; };

export async function OPTIONS(req: Request) { return new Response(null, { status: 204, headers: cors(req) }); }

export async function POST(req: Request, ctx: { params: Promise<{ op: string }> }) {
  const { op } = await ctx.params;
  let d: Record<string, unknown> = {};
  try { d = JSON.parse(await req.text()); } catch { return reply(req, { error: 'طلب غير صالح.' }, 400); }
  const ip = await clientIp();
  const many = () => reply(req, { error: 'محاولات كثيرة. انتظر ربع ساعة ثم أعد المحاولة.' }, 429);

  if (op === 'signup') {
    const email = mailOf(d.email), pw = pwOf(d.password);
    if (!email) return reply(req, { error: 'اكتب بريدًا صحيحًا.' }, 400);
    if (!pw) return reply(req, { error: 'كلمة المرور 6 خانات على الأقل.' }, 400);
    if (!(await rateLimit(`web-reg:${ip}`, 10, 3600))) return many();
    if (await db.user.findUnique({ where: { email } })) return reply(req, { error: 'هذا البريد مسجّل. سجّل الدخول بدلًا من ذلك.' }, 409);
    const name = email.split('@')[0].slice(0, 60) || 'صاحب المتجر';
    await db.user.create({ data: { name, email, passwordHash: await hashPassword(pw), referralCode: randomToken(6).replace(/[-_]/g, 'x').toUpperCase() } });
    return reply(req, { ok: true, email });
  }

  if (op === 'login') {
    const email = mailOf(d.email);
    if (!email) return reply(req, { error: 'اكتب بريدًا صحيحًا.' }, 400);
    if (!(await rateLimit(`login:${email}`, 8, 900)) || !(await rateLimit(`login-ip:${ip}`, 40, 900))) return many();
    const u = await db.user.findUnique({ where: { email } });
    const ok = await verifyPassword(String(d.password ?? ''), u?.passwordHash ?? (await DUMMY));
    if (!u || !ok) return reply(req, { error: 'البريد أو كلمة المرور غير صحيحة.' }, 401);
    if (u.status !== 'ACTIVE') return reply(req, { error: 'هذا الحساب موقوف. تواصل مع الدعم.' }, 403);
    await db.rateLimit.deleteMany({ where: { key: `login:${email}` } });
    return reply(req, { ok: true, email, name: u.name });
  }

  if (op === 'forgot') {
    const email = mailOf(d.email);
    if (!email) return reply(req, { error: 'اكتب بريدًا صحيحًا.' }, 400);
    if (!emailReady()) return reply(req, { error: 'خدمة البريد غير مفعّلة الآن. حاول لاحقًا.' }, 503);
    if (!(await rateLimit(`forgot:${ip}`, 5, 3600))) return many();
    const u = await db.user.findUnique({ where: { email }, select: { id: true, status: true } });
    if (u && u.status === 'ACTIVE') {
      const token = randomToken();
      await db.authToken.deleteMany({ where: { userId: u.id, purpose: 'RESET', usedAt: null } });
      await db.authToken.create({ data: { userId: u.id, purpose: 'RESET', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600e3) } });
      // بعد الرد، حتى لا يكشف زمن الاستجابة هل البريد مسجّل
      after(() => sendEmail(email, 'استعادة كلمة المرور', 'اضغط الزر لتعيين كلمة مرور جديدة. الرابط صالح ساعة واحدة. تجاهل الرسالة إن لم تطلبها.', { href: `${WEB}/#reset-${token}`, label: 'تعيين كلمة مرور' }));
    }
    return reply(req, { ok: true });
  }

  if (op === 'reset') {
    const pw = pwOf(d.password), token = String(d.token ?? '');
    if (!pw) return reply(req, { error: 'كلمة المرور 6 خانات على الأقل.' }, 400);
    if (!/^[\w-]{20,100}$/.test(token)) return reply(req, { error: 'الرابط غير صحيح. اطلب رابطًا جديدًا.' }, 400);
    if (!(await rateLimit(`web-reset:${ip}`, 20, 3600))) return many();
    const tok = await db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!tok || tok.purpose !== 'RESET' || tok.usedAt || tok.expiresAt < new Date()) return reply(req, { error: 'انتهت صلاحية الرابط. اطلب رابطًا جديدًا.' }, 400);
    const used = await db.authToken.updateMany({ where: { id: tok.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!used.count) return reply(req, { error: 'استُخدم هذا الرابط من قبل.' }, 400);
    const u = await db.user.update({ where: { id: tok.userId }, data: { passwordHash: await hashPassword(pw) }, select: { email: true } });
    await db.rateLimit.deleteMany({ where: { key: `login:${u.email}` } });
    await db.session.deleteMany({ where: { userId: tok.userId } });
    return reply(req, { ok: true, email: u.email });
  }

  return reply(req, { error: 'غير موجود' }, 404);
}
