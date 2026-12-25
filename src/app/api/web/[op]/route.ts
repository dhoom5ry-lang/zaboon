import { after } from 'next/server';
import { db } from '@/lib/db';
import { emailReady } from '@/lib/env';
import { audit, clientIp, rateLimit } from '@/lib/auth';
import { hashPassword, randomToken, sha256, verifyPassword } from '@/lib/crypto';
import { sendEmail } from '@/lib/notify';
import { PW_MIN, checkSecond, issueSession, levelOf, mfaToken, needs2fa, noteDevice, publicTrust, readMfa, webOp } from '@/lib/web/ops';
import { permsOf, ROLE_AR, secEvent, staffRole, tlog } from '@/lib/web/trust';
import { cleanSite, legalOp, recordConsent, reportSet, reportsList, siteOf } from '@/lib/web/legal';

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
const pwOf = (v: unknown) => { const p = String(v ?? ''); return p.length >= PW_MIN && p.length <= 200 ? p : ''; };

const TTL = 30 * 864e5;
/** جلسة لموقع زَبون الجديد: الرمز يُحفظ مجزّأً فقط، ويُرسل للمتصفح مرة واحدة */
async function issue(req: Request, userId: string) {
  const tk = randomToken();
  await db.session.create({ data: { userId, tokenHash: sha256(tk), userAgent: req.headers.get('user-agent')?.slice(0, 250), ip: await clientIp(), expiresAt: new Date(Date.now() + TTL) } });
  return tk;
}
async function who(d: Record<string, unknown>) {
  const tk = String(d.tk ?? '');
  if (!/^[\w-]{20,100}$/.test(tk)) return null;
  const s = await db.session.findUnique({ where: { tokenHash: sha256(tk) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || s.user.status !== 'ACTIVE') return null;
  if (Date.now() - s.lastSeenAt.getTime() > 10 * 60e3) await db.session.updateMany({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return s.user;
}
type Cfg = { note: string; closed: boolean; support: string };
const CFG0: Cfg = { note: '', closed: false, support: '' };
async function getJ<T>(key: string, def: T): Promise<T> { const r = await db.setting.findUnique({ where: { key } }); return (r?.value as T) ?? def; }
const putJ = (key: string, value: object) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
const cfgOf = async () => ({ ...CFG0, ...(await getJ<Partial<Cfg>>('web:cfg', {})) });
const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
/** قرار الإدارة على متجر: التوثيق يُعتمد من هنا فقط، لا من بيانات المتصفح */
async function storeState(slug: string) {
  const rows = await db.setting.findMany({ where: { key: { startsWith: 'web:dec:' } } });
  for (const r of rows) {
    const x = (r.value as Record<string, { ver?: string; blocked?: boolean }>)[slug];
    if (x) return { verified: x.ver === 'ok', blocked: !!x.blocked };
  }
  return { verified: false, blocked: false };
}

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
    if (!pw) return reply(req, { error: `كلمة المرور ${PW_MIN} خانات على الأقل.` }, 400);
    if ((await cfgOf()).closed) return reply(req, { error: 'التسجيل الجديد متوقف مؤقتًا. حاول لاحقًا.' }, 403);
    if (!(await rateLimit(`web-reg:${ip}`, 10, 3600))) return many();
    // الموافقة على الشروط وسياسة الخصوصية شرط لإنشاء الحساب، وموافقة التسويق اختيارية ومنفصلة
    if (!(d.consent && typeof d.consent === 'object' && (d.consent as Record<string, unknown>).ok === true)) return reply(req, { error: 'وافق على الشروط وسياسة الخصوصية لإنشاء الحساب.' }, 400);
    if (await db.user.findUnique({ where: { email } })) return reply(req, { error: 'هذا البريد مسجّل. سجّل الدخول بدلًا من ذلك.' }, 409);
    const name = email.split('@')[0].slice(0, 60) || 'صاحب المتجر';
    const nu = await db.user.create({ data: { name, email, passwordHash: await hashPassword(pw), referralCode: randomToken(6).replace(/[-_]/g, 'x').toUpperCase() } });
    await noteDevice(req, nu, d.dev);
    const cs = await recordConsent(nu.id, d);
    await tlog({ id: nu.id, email }, 'account.signup', email, { consent: cs.v, mk: cs.mk });
    return reply(req, { ok: true, email, name, role: nu.role, tk: await issue(req, nu.id) });
  }

  if (op === 'login') {
    const email = mailOf(d.email);
    if (!email) return reply(req, { error: 'اكتب بريدًا صحيحًا.' }, 400);
    if (!(await rateLimit(`login:${email}`, 8, 900)) || !(await rateLimit(`login-ip:${ip}`, 40, 900))) {
      const t = await db.user.findUnique({ where: { email }, select: { id: true } });
      if (t && (await rateLimit(`web-burst-ev:${t.id}`, 1, 900))) await secEvent(t.id, 'login_burst', 2, {}, req);
      return many();
    }
    const u = await db.user.findUnique({ where: { email } });
    const ok = await verifyPassword(String(d.password ?? ''), u?.passwordHash ?? (await DUMMY));
    if (!u || !ok) { if (u) await secEvent(u.id, 'login_fail', 1, {}, req); return reply(req, { error: 'البريد أو كلمة المرور غير صحيحة.' }, 401); }
    if (u.status !== 'ACTIVE') return reply(req, { error: 'هذا الحساب موقوف. تواصل مع الدعم.' }, 403);
    await db.rateLimit.deleteMany({ where: { key: `login:${email}` } });
    if (await needs2fa(u.id)) return reply(req, { ok: true, need2fa: true, mfa: mfaToken(u.id, String(d.dev ?? '').slice(0, 80)) });
    await noteDevice(req, u, d.dev);
    return reply(req, { ok: true, email, name: u.name, role: u.role, tk: await issue(req, u.id) });
  }

  if (op === 'login2') {
    const m = readMfa(String(d.mfa ?? ''));
    if (!m) return reply(req, { error: 'انتهت مهلة الدخول. سجّل الدخول من جديد.' }, 401);
    const u = await db.user.findUnique({ where: { id: m.u } });
    if (!u || u.status !== 'ACTIVE') return reply(req, { error: 'هذا الحساب موقوف. تواصل مع الدعم.' }, 403);
    if (!(await checkSecond(u, d.code))) { await secEvent(u.id, 'login_2fa_fail', 2, {}, req); return reply(req, { error: 'رمز التحقق غير صحيح.' }, 401); }
    await noteDevice(req, u, m.d || d.dev);
    return reply(req, { ok: true, email: u.email, name: u.name, role: u.role, tk: await issueSession(req, u.id) });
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
    if (!pw) return reply(req, { error: `كلمة المرور ${PW_MIN} خانات على الأقل.` }, 400);
    if (!/^[\w-]{20,100}$/.test(token)) return reply(req, { error: 'الرابط غير صحيح. اطلب رابطًا جديدًا.' }, 400);
    if (!(await rateLimit(`web-reset:${ip}`, 20, 3600))) return many();
    const tok = await db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!tok || tok.purpose !== 'RESET' || tok.usedAt || tok.expiresAt < new Date()) return reply(req, { error: 'انتهت صلاحية الرابط. اطلب رابطًا جديدًا.' }, 400);
    const used = await db.authToken.updateMany({ where: { id: tok.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!used.count) return reply(req, { error: 'استُخدم هذا الرابط من قبل.' }, 400);
    const u = await db.user.update({ where: { id: tok.userId }, data: { passwordHash: await hashPassword(pw) }, select: { email: true } });
    await db.rateLimit.deleteMany({ where: { key: `login:${u.email}` } });
    await db.session.deleteMany({ where: { userId: tok.userId } });
    await secEvent(tok.userId, 'pw_reset', 2, {}, req);
    await tlog({ id: tok.userId, email: u.email }, 'account.password_reset', u.email);
    after(() => sendEmail(u.email, 'تغيّرت كلمة المرور', 'تم تعيين كلمة مرور جديدة لحسابك في زَبون عبر رابط الاستعادة، وخرجنا من كل الأجهزة. إن لم تكن أنت، تواصل مع الدعم فورًا.'));
    return reply(req, { ok: true, email: u.email });
  }

  if (op === 'pub') {
    // حالة المتجر للعامة وللدفع: البيع مسموح فقط لمتجر وثّقته إدارة زَبون وما هو موقوف
    const slug = str(d.slug, 60);
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return reply(req, { error: 'طلب غير صالح.' }, 400);
    if (!(await rateLimit(`web-pub:${ip}`, 300, 3600))) return many();
    const st = await storeState(slug);
    const trust = await publicTrust(slug).catch(() => null);
    const off = trust?.level === 'suspended' || trust?.level === 'revoked';
    return reply(req, { ok: true, ...st, verified: st.verified && !off, trust, sell: st.verified && !st.blocked && !off });
  }

  if (op === 'me' || op === 'sync') {
    const u = await who(d);
    if (!u) return reply(req, { error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.', out: true }, 401);
    if (op === 'sync') {
      if (!(await rateLimit(`web-sync:${u.id}`, 240, 3600))) return many();
      const stores = Array.isArray(d.stores) ? d.stores.slice(0, 20) : [];
      const j = JSON.stringify(stores);
      if (j.length > 600_000) return reply(req, { error: 'بيانات كبيرة.' }, 413);
      await putJ(`web:u:${u.id}`, { email: u.email, name: u.name, at: Date.now(), stores });
    }
    const sr = await staffRole(u);
    const site = await siteOf(), cs = await getJ<{ v?: string; at?: number; mk?: boolean } | null>(`web:consent:${u.id}`, null);
    return reply(req, { ok: true, email: u.email, name: u.name, role: u.role, staff: sr, staffLabel: sr ? ROLE_AR[sr] : null, perms: permsOf(sr), cfg: await cfgOf(), dec: await getJ(`web:dec:${u.id}`, {}), legal: { v: site.v, eff: site.eff }, consent: cs ? { v: cs.v, at: cs.at, mk: !!cs.mk } : null });
  }

  if (op === 'admin' || op === 'act') {
    const u = await who(d);
    if (!u) return reply(req, { error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.', out: true }, 401);
    if (u.role !== 'ADMIN') return reply(req, { error: 'هذه الصفحة لصاحب المنصة فقط.' }, 403);
    if (op === 'admin') {
      const [users, snaps, decs, mail, sess] = await Promise.all([
        db.user.findMany({ where: { isDemo: false }, orderBy: { createdAt: 'desc' }, take: 2000, select: { id: true, email: true, name: true, role: true, status: true, createdAt: true, emailVerifiedAt: true } }),
        db.setting.findMany({ where: { key: { startsWith: 'web:u:' } } }),
        db.setting.findMany({ where: { key: { startsWith: 'web:dec:' } } }),
        db.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        db.session.groupBy({ by: ['userId'], _max: { lastSeenAt: true } }),
      ]);
      const seen = Object.fromEntries(sess.map((x) => [x.userId, x._max.lastSeenAt]));
      const logs = await db.auditLog.findMany({ where: { action: { startsWith: 'web.' } }, orderBy: { createdAt: 'desc' }, take: 60 });
      return reply(req, {
        ok: true, me: u.id, cfg: await cfgOf(), legal: await siteOf(), reports: await reportsList(),
        users: users.map((x) => ({ ...x, seen: seen[x.id] ?? null })),
        snaps: Object.fromEntries(snaps.map((x) => [x.key.slice(6), x.value])),
        dec: Object.fromEntries(decs.map((x) => [x.key.slice(8), x.value])),
        mail: mail.map((m) => ({ to: m.to, subject: m.subject, status: m.status, error: m.error, at: m.createdAt })),
        logs: logs.map((l) => ({ actor: l.actor, action: l.action, target: l.target, data: l.data, at: l.createdAt })),
      });
    }
    if (!(await rateLimit(`web-act:${u.id}`, 300, 3600))) return many();
    const a = String(d.a ?? '');
    const actor = { id: u.id, email: u.email };
    if (a === 'user') {
      const id = str(d.id, 40), status = d.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE';
      if (id === u.id) return reply(req, { error: 'ما تقدر توقف حسابك أنت.' }, 400);
      const t = await db.user.findUnique({ where: { id }, select: { id: true, email: true, role: true } });
      if (!t) return reply(req, { error: 'الحساب غير موجود.' }, 404);
      if (t.role === 'ADMIN') return reply(req, { error: 'ما يمكن إيقاف حساب مدير من هنا.' }, 400);
      await db.user.update({ where: { id }, data: { status } });
      if (status === 'DISABLED') await db.session.deleteMany({ where: { userId: id } });
      await audit(actor, status === 'DISABLED' ? 'web.user.disable' : 'web.user.enable', t.email);
      return reply(req, { ok: true });
    }
    if (a === 'store' || a === 'ver') {
      const uid = str(d.uid, 40), slug = str(d.slug, 60);
      if (!uid || !/^[a-z0-9-]{1,60}$/.test(slug)) return reply(req, { error: 'طلب غير صالح.' }, 400);
      const owner = await db.user.findUnique({ where: { id: uid }, select: { email: true } });
      if (!owner) return reply(req, { error: 'صاحب المتجر غير موجود.' }, 404);
      const dec = await getJ<Record<string, Record<string, unknown>>>(`web:dec:${uid}`, {});
      const cur = dec[slug] ?? {};
      if (a === 'store') { cur.blocked = !!d.blocked; cur.note = str(d.note, 300); }
      else {
        // الاعتماد صار من «مركز التحقق والتوثيق» فقط: لازم طلب توثيق بمستندات مقبول من مراجع مخوّل
        if (d.st === 'ok' && !['id', 'biz', 'id_biz'].includes((await levelOf(uid, slug)).level)) return reply(req, { error: 'الاعتماد يتم من «مركز التحقق والتوثيق» بعد مراجعة المستندات.' }, 409);
        cur.ver = d.st === 'ok' ? 'ok' : 'none'; cur.reason = cur.ver === 'ok' ? '' : str(d.reason, 300); cur.vat = Date.now();
      }
      dec[slug] = cur;
      await putJ(`web:dec:${uid}`, dec);
      await audit(actor, a === 'store' ? (cur.blocked ? 'web.store.block' : 'web.store.unblock') : (cur.ver === 'ok' ? 'web.ver.approve' : 'web.ver.reject'), `${owner.email} / ${slug}`, { note: cur.note ?? cur.reason ?? '' });
      return reply(req, { ok: true, dec: cur });
    }
    if (a === 'legal') {
      // بيانات المنصة النظامية وإصدار الشروط (تظهر للعامة في صفحة «بيانات المنصة» وأسفل الموقع)
      const prev = await siteOf();
      const site = cleanSite((d.legal ?? {}) as Record<string, unknown>, prev);
      await putJ('web:legal', site);
      await audit(actor, 'web.legal', 'settings', site);
      return reply(req, { ok: true, legal: site });
    }
    if (a === 'rep') {
      const r = await reportSet(str(d.id, 40), str(d.st, 10), str(d.note, 300));
      if (!r) return reply(req, { error: 'البلاغ غير موجود.' }, 404);
      await audit(actor, 'web.report', String(r.slug ?? ''), { st: r.st, note: r.anote });
      return reply(req, { ok: true, rep: r });
    }
    if (a === 'cfg') {
      const c = (d.cfg ?? {}) as Record<string, unknown>;
      const cfg: Cfg = { note: str(c.note, 300), closed: !!c.closed, support: mailOf(c.support) };
      await putJ('web:cfg', cfg);
      await audit(actor, 'web.cfg', 'settings', cfg);
      return reply(req, { ok: true, cfg });
    }
    return reply(req, { error: 'غير موجود' }, 404);
  }

  const lo = await legalOp(op, d, req);
  if (lo) return reply(req, lo.body, lo.status ?? 200);
  const out = await webOp(op, d, req);
  if (out) return reply(req, out.body, out.status ?? 200);
  return reply(req, { error: 'غير موجود' }, 404);
}
