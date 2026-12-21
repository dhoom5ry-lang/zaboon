'use server';
import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { rateLimit, requireUser } from '@/lib/auth';
import { action, fail, text } from '@/lib/form';
import { hmac, safeEqual } from '@/lib/crypto';
import { env, smsReady } from '@/lib/env';
import { saPhone, sendSms } from '@/lib/sms';

const safeNext = (v: string) => (/^\/(?!\/)[\w\-/?=&.%]*$/.test(v) ? v : '/cart');

/** الخطوة الأولى: يكتب رقمه، نرسل له رمز من 6 أرقام (أو نحفظ الرقم مباشرة إذا الرسائل غير مفعّلة) */
export const sendPhoneCode = action(async (fd, t) => {
  const u = await requireUser('/account/phone');
  const phone = saPhone(text(fd, 'phone', { min: 9, max: 16, ar: 'رقم الجوال', en: 'Mobile number' })) ?? fail('اكتب رقم جوال سعودي يبدأ بـ 5', 'Enter a Saudi mobile number starting with 5', 'phone');
  const next = safeNext(text(fd, 'next', { max: 200, ar: 'next', en: 'next' }) || '/cart');
  const taken = await db.user.findFirst({ where: { phone: `+${phone}`, phoneVerifiedAt: { not: null }, id: { not: u.id } }, select: { id: true } });
  if (taken) fail('هذا الرقم مسجّل في حساب ثاني', 'This number belongs to another account', 'phone');
  if (!smsReady()) {
    await db.user.update({ where: { id: u.id }, data: { phone: `+${phone}`, phoneVerifiedAt: null } });
    redirect(next);
  }
  if (!(await rateLimit(`sms:u:${u.id}`, 5, 3600)) || !(await rateLimit(`sms:p:${phone}`, 5, 3600))) fail('طلبت رموز كثيرة. جرّب بعد ساعة.', 'Too many codes requested. Try again in an hour.');
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  await db.authToken.deleteMany({ where: { userId: u.id, purpose: { startsWith: 'PHONE:' }, usedAt: null } });
  await db.authToken.create({ data: { userId: u.id, purpose: `PHONE:${phone}`, tokenHash: hmac('phone', `${u.id}:${phone}:${code}`), expiresAt: new Date(Date.now() + 10 * 60e3) } });
  if (!(await sendSms(phone, t(`رمز التحقق في زَبون: ${code}\nلا تعطيه لأحد.`, `Your ZABOON code: ${code}\nDo not share it.`)))) fail('ما قدرنا نرسل الرسالة الحين. جرّب بعد شوي.', 'We could not send the text right now. Try again shortly.');
  redirect(`/account/phone?step=code&p=${phone.slice(3)}&next=${encodeURIComponent(next)}${env.sms.provider === 'log' ? `&dev=${code}` : ''}`);
});

/** الخطوة الثانية: يكتب الرمز، ونثبّت رقمه ونرجعه لسلته */
export const verifyPhoneCode = action(async (fd) => {
  const u = await requireUser('/account/phone');
  const phone = saPhone(text(fd, 'phone', { max: 16, ar: 'الجوال', en: 'Phone' })) ?? fail('ابدأ من جديد واكتب رقمك', 'Start again and enter your number');
  const code = text(fd, 'code', { max: 10, ar: 'الرمز', en: 'Code' }).replace(/[^\d]/g, '');
  if (code.length !== 6) fail('الرمز 6 أرقام', 'The code is 6 digits', 'code');
  if (!(await rateLimit(`smsv:${u.id}`, 8, 900))) fail('محاولات كثيرة. اطلب رمز جديد بعد شوي.', 'Too many tries. Request a new code shortly.', 'code');
  const tok = await db.authToken.findFirst({ where: { userId: u.id, purpose: `PHONE:${phone}`, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { expiresAt: 'desc' } });
  if (!tok || !safeEqual(tok.tokenHash, hmac('phone', `${u.id}:${phone}:${code}`))) fail('الرمز غير صحيح أو انتهى', 'Wrong or expired code', 'code');
  await db.$transaction([db.authToken.update({ where: { id: tok!.id }, data: { usedAt: new Date() } }), db.user.update({ where: { id: u.id }, data: { phone: `+${phone}`, phoneVerifiedAt: new Date() } })]);
  redirect(safeNext(text(fd, 'next', { max: 200, ar: 'next', en: 'next' }) || '/cart'));
});
