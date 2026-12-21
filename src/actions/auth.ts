'use server';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { emailReady } from '@/lib/env';
import { action, bool, email, checkAll, fail, id, safePath, text } from '@/lib/form';
import { clientIp, createSession, destroySession, getSession, rateLimit, requireUser, resetLink, visitorId } from '@/lib/auth';
import { hashPassword, randomToken, sha256, verifyPassword } from '@/lib/crypto';
import { sendEmail } from '@/lib/notify';

const tooMany = () => fail('محاولات كثيرة. انتظر ربع ساعة ثم أعد المحاولة.', 'Too many attempts. Wait 15 minutes and try again.');
const DUMMY = hashPassword('not-a-real-password');

async function mergeCart(userId: string) {
  const v = `v:${await visitorId()}`, u = `u:${userId}`;
  const items = await db.cartItem.findMany({ where: { cartKey: v } });
  if (!items.length) return;
  await db.cartItem.createMany({ data: items.map((i) => ({ cartKey: u, productId: i.productId })), skipDuplicates: true });
  await db.cartItem.deleteMany({ where: { cartKey: v } });
}
function newPassword(fd: FormData, k = 'password') {
  const p = String(fd.get(k) ?? '');
  if (p.length < 10 || p.length > 200) fail('كلمة المرور: 10 أحرف على الأقل', 'Password: use at least 10 characters', k);
  if (/^(.)\1+$/.test(p) || /^(0?123456789|password|qwertyuiop)/i.test(p)) fail('كلمة المرور سهلة التخمين. اختر غيرها.', 'That password is too easy to guess. Pick another.', k);
  return p;
}

export const register = action(async (fd) => {
  if (!(await rateLimit(`reg:${await clientIp()}`, 10, 3600))) tooMany();
  const readName = () => text(fd, 'name', { min: 2, max: 60, ar: 'الاسم', en: 'Name' });
  checkAll(readName, () => email(fd), () => newPassword(fd), () => bool(fd, 'terms') || fail('وافق على الشروط والأحكام للمتابعة', 'Accept the terms to continue', 'terms'));
  const name = readName(), mail = email(fd), pw = newPassword(fd);
  if (await db.user.findUnique({ where: { email: mail } })) fail('هذا البريد مسجّل. سجّل الدخول بدلًا من ذلك.', 'This email is already registered. Sign in instead.', 'email');
  const ref = (await cookies()).get('zb_ref')?.value;
  const by = ref ? await db.user.findUnique({ where: { referralCode: ref }, select: { id: true } }) : null;
  const u = await db.user.create({ data: { name, email: mail, passwordHash: await hashPassword(pw), marketingOptIn: bool(fd, 'marketing'), referralCode: randomToken(6).replace(/[-_]/g, 'x').toUpperCase(), referredById: by?.id } });
  await createSession(u.id); await mergeCart(u.id);
  const token = randomToken();
  await db.authToken.create({ data: { userId: u.id, purpose: 'VERIFY', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3 * 864e5) } });
  await sendEmail(mail, 'أكّد بريدك في زَبون', `أهلًا ${name}، أكّد بريدك لتصلك تحديثات طلباتك.`, { href: `/verify?token=${token}`, label: 'تأكيد البريد' });
  const store = text(fd, 'store', { max: 50, ar: 'اسم المتجر', en: 'Store name' });
  redirect(store ? `/seller/apply?store=${encodeURIComponent(store)}` : safePath(fd.get('next'), '/market'));
});

export const login = action(async (fd) => {
  const mail = email(fd), ip = await clientIp();
  if (!(await rateLimit(`login:${mail}`, 8, 900)) || !(await rateLimit(`login-ip:${ip}`, 40, 900))) tooMany();
  const u = await db.user.findUnique({ where: { email: mail } });
  const ok = await verifyPassword(String(fd.get('password') ?? ''), u?.passwordHash ?? (await DUMMY));
  if (!u || !ok) fail('البريد أو كلمة المرور غير صحيحة', 'Wrong email or password', 'password');
  if (u!.status !== 'ACTIVE') fail('هذا الحساب موقوف. تواصل مع الدعم.', 'This account is disabled. Contact support.');
  await db.rateLimit.deleteMany({ where: { key: `login:${mail}` } });
  await createSession(u!.id); await mergeCart(u!.id);
  const store = text(fd, 'store', { max: 50, ar: 'اسم المتجر', en: 'Store name' });
  if (store) redirect(`/seller/apply?store=${encodeURIComponent(store)}`);
  redirect(safePath(fd.get('next'), u!.role === 'USER' ? '/market' : '/admin'));
});
export async function logout() { await destroySession(); redirect('/'); }

export const forgot = action(async (fd, t) => {
  const mail = email(fd);
  if (!emailReady()) fail('خدمة البريد غير مفعّلة بعد، لذا لا يمكن إرسال رابط الاستعادة. تواصل مع الدعم.', 'Email is not set up yet, so a reset link cannot be sent. Contact support.');
  if (!(await rateLimit(`forgot:${await clientIp()}`, 5, 3600))) tooMany();
  const u = await db.user.findUnique({ where: { email: mail } });
  if (u) {
    const href = await resetLink(u.id);
    // بعد الرد، حتى لا يكشف زمن الاستجابة هل البريد مسجّل
    after(() => sendEmail(mail, 'استعادة كلمة المرور', 'اضغط الزر لتعيين كلمة مرور جديدة. الرابط صالح ساعة واحدة. تجاهل الرسالة إن لم تطلبها.', { href, label: 'تعيين كلمة مرور' }));
  }
  return { ok: t('إن كان البريد مسجّلًا فستصلك رسالة خلال دقائق.', 'If that email is registered, a message is on its way.') };
});
export const reset = action(async (fd) => {
  const pw = newPassword(fd);
  const tok = await db.authToken.findUnique({ where: { tokenHash: sha256(id(fd, 'token')) } });
  if (!tok || tok.purpose !== 'RESET' || tok.usedAt || tok.expiresAt < new Date()) fail('انتهت صلاحية الرابط. اطلب رابطًا جديدًا.', 'This link has expired. Request a new one.');
  const used = await db.authToken.updateMany({ where: { id: tok!.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!used.count) fail('استُخدم هذا الرابط من قبل.', 'This link was already used.');
  const u = await db.user.update({ where: { id: tok!.userId }, data: { passwordHash: await hashPassword(pw) }, select: { email: true } });
  await db.rateLimit.deleteMany({ where: { key: `login:${u.email}` } });
  await db.session.deleteMany({ where: { userId: tok!.userId } });
  redirect('/login?reset=1');
});

export const saveProfile = action(async (fd, t) => {
  const u = await requireUser();
  const phone = text(fd, 'phone', { max: 20, ar: 'الجوال', en: 'Phone' });
  if (phone && !/^\+?[\d\s-]{8,20}$/.test(phone)) fail('رقم الجوال غير صحيح', 'Invalid phone number', 'phone');
  await db.user.update({ where: { id: u.id }, data: { name: text(fd, 'name', { min: 2, max: 60, ar: 'الاسم', en: 'Name' }), phone: phone || null, ...((phone || null) !== u.phone ? { phoneVerifiedAt: null } : {}), marketingOptIn: bool(fd, 'marketing') } });
  revalidatePath('/account');
  return { ok: t('حُفظت بياناتك', 'Profile saved') };
});
export const changePassword = action(async (fd, t) => {
  const s = (await getSession())!; if (!s) redirect('/login');
  if (!(await rateLimit(`pw:${s.userId}`, 8, 900))) tooMany();
  if (!(await verifyPassword(String(fd.get('current') ?? ''), s.user.passwordHash))) fail('كلمة المرور الحالية غير صحيحة', 'Current password is wrong', 'current');
  await db.user.update({ where: { id: s.userId }, data: { passwordHash: await hashPassword(newPassword(fd)) } });
  await db.session.deleteMany({ where: { userId: s.userId, id: { not: s.id } } });
  return { ok: t('تغيّرت كلمة المرور وسُجّل الخروج من الأجهزة الأخرى', 'Password changed. Other devices were signed out') };
});
export const revokeSession = action(async (fd, t) => {
  const u = await requireUser();
  await db.session.deleteMany({ where: { id: id(fd), userId: u.id } });
  revalidatePath('/account');
  return { ok: t('سُجّل الخروج من الجهاز', 'Device signed out') };
});
export async function setLocale(l: string) {
  (await cookies()).set('zb_lang', l === 'en' ? 'en' : 'ar', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}
