'use server';
import { needsPhone } from '@/lib/sms';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { action, bool, email, fail, id, int, text } from '@/lib/form';
import { cartKey, clientIp, getUser, rateLimit, requireUser, visitorId, visitSource } from '@/lib/auth';
import { cartProducts, checkout, LIVE, payGroups, processWebhook, quote, repeatable } from '@/lib/orders';
import { hmac, randomToken, signToken } from '@/lib/crypto';
import { notify, notifyStaff } from '@/lib/notify';
import { ownReadyFile } from '@/lib/storage';
import { sar } from '@/lib/format';
import { recount } from '@/lib/reviews';
import { env } from '@/lib/env';
import { stockOf } from '@/lib/codes';
import { decrypt } from '@/lib/crypto';

export async function cartAdd(productId: string): Promise<{ count: number; state: 'added' | 'owned' | 'own' | 'gone' | 'stock' }> {
  const key = await cartKey(), u = await getUser();
  const p = await db.product.findFirst({ where: { AND: [LIVE, { id: productId }] }, include: { store: true } });
  const count = () => db.cartItem.count({ where: { cartKey: key } });
  if (!p) return { count: await count(), state: 'gone' };
  if (u && p.store.ownerId === u.id) return { count: await count(), state: 'own' };
  if (p.delivery === 'CODE' && !(await stockOf(p.id))) return { count: await count(), state: 'stock' };
  if (u && !repeatable(p) && (await db.entitlement.findFirst({ where: { userId: u.id, productId, revokedAt: null } }))) return { count: await count(), state: 'owned' };
  if ((await count()) < 50) await db.cartItem.upsert({ where: { cartKey_productId: { cartKey: key, productId } }, create: { cartKey: key, productId }, update: {} });
  revalidatePath('/cart');
  return { count: await count(), state: 'added' };
}
export async function buyNow(productId: string) {
  const r = await cartAdd(productId);
  redirect(r.state === 'owned' ? '/account/library' : '/cart');
}
export const cartRemove = action(async (fd) => {
  await db.cartItem.deleteMany({ where: { cartKey: await cartKey(), productId: id(fd) } });
  revalidatePath('/', 'layout');
});
export async function toggleFavorite(productId: string): Promise<boolean | 'login'> {
  const u = await getUser();
  if (!u) return 'login';
  const had = await db.favorite.deleteMany({ where: { userId: u.id, productId } });
  if (!had.count) await db.favorite.create({ data: { userId: u.id, productId } });
  revalidatePath('/account/favorites');
  return !had.count;
}
export async function toggleFollow(storeId: string): Promise<boolean | 'login'> {
  const u = await getUser();
  if (!u) return 'login';
  const had = await db.follow.deleteMany({ where: { userId: u.id, storeId } });
  if (!had.count) await db.follow.create({ data: { userId: u.id, storeId } });
  return !had.count;
}

const COUPON_MSG: Record<string, [string, string]> = {
  missing: ['هذا الكوبون غير موجود', 'That coupon does not exist'], inactive: ['هذا الكوبون غير فعّال الآن', 'That coupon is not active'],
  min: ['لم تبلغ السلة الحد الأدنى لهذا الكوبون', 'Your cart is below this coupon minimum'], used: ['سبق أن استخدمت هذا الكوبون', 'You already used this coupon'],
  limit: ['نفدت مرات استخدام هذا الكوبون', 'This coupon has been fully used'], products: ['لا يشمل هذا الكوبون منتجات سلتك', 'This coupon does not cover your cart'],
};
export const applyCoupon = action(async (fd) => {
  if (!(await rateLimit(`coupon:${await clientIp()}`, 30, 600))) fail('محاولات كثيرة. انتظر قليلًا.', 'Too many attempts. Wait a moment.');
  const code = text(fd, 'code', { min: 2, max: 40, ar: 'الكوبون', en: 'Coupon' }).toUpperCase();
  const u = await getUser(), all = await Promise.all(payGroups(await cartProducts(await cartKey())).map((g) => quote(g.products, code, u?.id ?? null)));
  if (!all.length) fail('سلتك فارغة', 'Your cart is empty');
  const q = all.find((x) => !x.couponError) ?? all[0];
  if (q.couponError) { const [ar, en] = COUPON_MSG[q.couponError]; fail(q.couponMin ? `${ar} (${sar(q.couponMin, 'ar')})` : ar, q.couponMin ? `${en} (${sar(q.couponMin, 'en')})` : en, 'code'); }
  redirect(`/cart?coupon=${encodeURIComponent(code)}`);
});

export const placeOrder = action(async (fd, t) => {
  const u = await requireUser('/cart');
  if (needsPhone(u)) redirect('/account/phone?next=/cart');
  if (!(await rateLimit(`order:${u.id}`, 20, 3600))) fail('طلبات كثيرة خلال وقت قصير.', 'Too many orders in a short time.');
  if (!bool(fd, 'consent')) fail('وافق على بدء توفير المحتوى الرقمي فورًا لإتمام الشراء', 'Agree to immediate digital delivery to complete the purchase', 'consent');
  const key = id(fd, 'key');
  if (!/^[\w-]{20,60}$/.test(key)) fail('حدّث الصفحة ثم أعد المحاولة', 'Refresh the page and try again');
  const r = await checkout(u, await cartKey(), id(fd, 'coupon') || null, key, t('أوافق على توفير المحتوى الرقمي فور الدفع، وأعلم أن حق فسخ العقد يسقط بعد ذلك ما لم يكن المنتج معيبًا أو مخالفًا لوصفه.', 'I agree to delivery of the digital content right after payment, and I understand the right to withdraw ends then unless the product is defective or not as described.'), await visitSource(), id(fd, 'payee'));
  if ('error' in r) {
    if (r.error === 'stock') fail(`نفد مخزون «${r.title}». احذفه من السلة ثم أكمل.`, `"${r.title}" is out of stock. Remove it to continue.`);
    const m: Record<string, [string, string]> = {
      empty: ['سلتك فارغة', 'Your cart is empty'], changed: ['تغيّرت طريقة الدفع لهذا المتجر. حدّث الصفحة ثم أعد المحاولة.', 'This store changed how it takes payment. Refresh and try again.'], own: ['لا يمكنك شراء منتجات متجرك', 'You cannot buy from your own store'], owned: ['أحد منتجات السلة موجود في مكتبتك. احذفه من السلة ثم أكمل.', 'One of these is already in your library. Remove it to continue.'],
      demo: ['في السلة منتج تجريبي غير معروض للبيع. احذفه ثم أكمل.', 'Your cart has a sample product that is not for sale. Remove it to continue.'],
      coupon: ['لم يعد الكوبون صالحًا لهذه السلة', 'The coupon no longer applies to this cart'], gateway: ['بوابة الدفع لا تستجيب الآن. لم يُسحب أي مبلغ.', 'The payment gateway is not responding. You were not charged.'],
    };
    const x = m[r.error] ?? ['تعذّر إنشاء الطلب', 'Could not create the order'];
    fail(x[0], x[1]);
  }
  redirect((r as { redirect: string }).redirect);
});

/** زر في صفحة بوابة الاختبار: يسجل النتيجة ثم يرسل إشعارًا موقّعًا كما يفعل المزود الحقيقي */
export const sandboxPay = action(async (fd) => {
  if (env.paymentProvider !== 'sandbox') fail('بوابة الاختبار غير مفعّلة', 'The sandbox is off');
  const u = await requireUser();
  const pay = await db.payment.findUnique({ where: { id: id(fd) }, include: { order: true } });
  const mine = pay && (pay.order ? pay.order.userId === u.id : pay.storeId === u.store?.id);
  if (!mine || pay.provider !== 'sandbox') fail('عملية غير معروفة', 'Unknown payment');
  const outcome = id(fd, 'outcome') === 'paid' ? 'paid' : 'failed';
  const ref = pay!.providerRef!;
  const payload = { outcome, method: id(fd, 'method') || 'mada' };
  await db.paymentEvent.upsert({ where: { provider_eventId: { provider: 'sandbox-ledger', eventId: ref } }, create: { provider: 'sandbox-ledger', eventId: ref, type: 'outcome', payload, result: 'stored' }, update: pay!.status === 'PAID' ? {} : { payload } });
  const raw = JSON.stringify({ id: `evt_${randomToken(8)}`, type: `payment_${outcome}`, ref });
  const r = await processWebhook('sandbox', raw, new Headers({ 'x-sandbox-signature': hmac('sandbox-webhook', raw) }));
  if (r.status !== 200) fail('لم يُقبل الإشعار', 'Webhook rejected');
  redirect(pay!.orderId ? `/checkout/result/${pay!.orderId}` : `/seller/plan?payment=${pay!.id}`);
});

export const download = action(async (fd) => {
  const u = await requireUser('/account/library');
  const ent = await db.entitlement.findFirst({ where: { id: id(fd), userId: u.id, revokedAt: null, orderItem: { order: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } } }, include: { product: true } });
  if (!ent) fail('لا تملك حق تحميل هذا الملف', 'You do not have access to this file');
  const f = await db.productFile.findFirst({ where: { id: id(fd, 'file'), productId: ent!.productId, approved: true, file: { status: 'READY' }, ...(ent!.product.includeUpdates ? { archived: false } : { createdAt: { lte: ent!.createdAt } }) } });
  if (!f) fail('الملف غير متاح', 'File not available');
  const limit = ent!.product.downloadLimit;
  const up = await db.entitlement.updateMany({ where: { id: ent!.id, ...(limit ? { downloads: { lt: limit } } : {}) }, data: { downloads: { increment: 1 } } });
  if (!up.count) fail(`بلغت الحد الأقصى للتحميل (${limit}). تواصل مع الدعم إن احتجت نسخة أخرى.`, `You reached the download limit (${limit}). Contact support if you need another copy.`);
  await db.downloadLog.create({ data: { entitlementId: ent!.id, userId: u.id, fileId: f!.fileId, ip: await clientIp() } });
  return { go: `/api/download/${signToken('download', { f: f!.fileId, u: u.id, e: ent!.id }, 300)}` };
});

/** لا يُرسل الكود إلى المتصفح إلا عند طلب إظهاره، وتُسجَّل أول مرة */
export async function revealCode(codeId: string): Promise<string | null> {
  const u = await getUser();
  if (!u || !(await rateLimit(`reveal:${u.id}`, 120, 3600))) return null;
  const c = await db.productCode.findFirst({ where: { id: codeId, userId: u.id, revokedAt: null, orderItem: { refundedAt: null } } });
  if (!c) return null;
  if (!c.revealedAt) {
    await db.productCode.update({ where: { id: c.id }, data: { revealedAt: new Date() } });
    const ent = await db.entitlement.findFirst({ where: { userId: u.id, orderItemId: c.orderItemId! } });
    if (ent) { await db.entitlement.update({ where: { id: ent.id }, data: { downloads: { increment: 1 } } }); await db.downloadLog.create({ data: { entitlementId: ent.id, userId: u.id, fileId: `code:${c.id}`, ip: await clientIp() } }); }
  }
  return decrypt(c.valueEncrypted);
}

export const saveReview = action(async (fd, t) => {
  const u = await requireUser();
  const productId = id(fd);
  const ent = await db.entitlement.findFirst({ where: { userId: u.id, productId, revokedAt: null }, include: { product: { include: { store: true } } } });
  if (!ent) fail('التقييم متاح لمن اشترى المنتج فقط', 'Only buyers can review this product');
  const rating = int(fd, 'rating', 1, 5, 'التقييم', 'Rating');
  const body = text(fd, 'body', { max: 1500, ar: 'المراجعة', en: 'Review' });
  const imageIds: string[] = [];
  for (const f of id(fd, 'images').split(',').filter(Boolean).slice(0, 4)) if (await ownReadyFile(f, u.id, 'REVIEW_IMAGE')) imageIds.push(f);
  const had = await db.review.findUnique({ where: { userId_productId: { userId: u.id, productId } } });
  await db.review.upsert({ where: { userId_productId: { userId: u.id, productId } }, create: { userId: u.id, productId, rating, body, imageIds }, update: { rating, body, ...(imageIds.length ? { imageIds } : {}) } });
  await recount(productId);
  if (!had) await notify(ent!.product.store.ownerId, { type: 'review', ar: `تقييم جديد (${rating}/5) على «${ent!.product.title}»`, en: `New ${rating}/5 review on "${ent!.product.title}"`, href: `/product/${ent!.product.slug}` });
  revalidatePath(`/product/${ent!.product.slug}`); revalidatePath('/account/library');
  return { ok: t('نُشر تقييمك. شكرًا لك.', 'Your review is live. Thank you.') };
});
export const reportReview = action(async (fd, t) => {
  const u = await requireUser();
  await db.reviewReport.upsert({ where: { reviewId_userId: { reviewId: id(fd), userId: u.id } }, create: { reviewId: id(fd), userId: u.id, reason: text(fd, 'reason', { min: 3, max: 300, ar: 'السبب', en: 'Reason' }) }, update: {} });
  await notifyStaff(['MODERATOR'], { type: 'report', ar: 'بلاغ جديد على مراجعة', en: 'New review report', href: '/admin/reports' });
  return { ok: t('وصل بلاغك إلى الإدارة', 'Your report reached our team') };
});
export const reportProduct = action(async (fd, t) => {
  if (!(await rateLimit(`report:${await clientIp()}`, 6, 3600))) fail('بلاغات كثيرة. حاول لاحقًا.', 'Too many reports. Try later.');
  const raw = id(fd, 'product').trim();
  const slug = decodeURIComponent(raw.split('/product/').pop()!.split(/[?#]/)[0]);
  const p = await db.product.findUnique({ where: { slug } });
  if (!p) fail('لم نجد منتجًا بهذا الرابط', 'No product matches that link', 'product');
  await db.productReport.create({ data: { productId: p!.id, email: email(fd), reason: text(fd, 'reason', { min: 2, max: 60, ar: 'السبب', en: 'Reason' }), details: text(fd, 'details', { min: 10, max: 3000, ar: 'التفاصيل', en: 'Details' }) } });
  await notifyStaff(['MODERATOR'], { type: 'report', ar: `بلاغ على منتج: ${p!.title}`, en: `Product reported: ${p!.title}`, href: '/admin/reports' });
  return { ok: t('وصل بلاغك. سنراجعه ونراسلك على بريدك.', 'Report received. We will review it and email you.') };
});

export const openTicket = action(async (fd, t) => {
  const u = await getUser();
  if (!(await rateLimit(`ticket:${u?.id ?? (await clientIp())}`, 6, 3600))) fail('رسائل كثيرة. حاول لاحقًا.', 'Too many messages. Try later.');
  const orderId = id(fd, 'orderId') || null;
  if (orderId && !(u && (await db.order.findFirst({ where: { id: orderId, userId: u.id } })))) fail('طلب غير معروف', 'Unknown order', 'orderId');
  const kind = orderId ? 'DISPUTE' : u ? 'SUPPORT' : 'CONTACT';
  const k = await db.ticket.create({ data: { kind, userId: u?.id, email: u?.email ?? email(fd), orderId, subject: text(fd, 'subject', { min: 3, max: 120, ar: 'الموضوع', en: 'Subject' }), messages: { create: { body: text(fd, 'body', { min: 10, max: 4000, ar: 'الرسالة', en: 'Message' }) } } } });
  await notifyStaff(['SUPPORT', ...(orderId ? ['FINANCE' as const] : [])], { type: 'ticket', ar: orderId ? `نزاع جديد رقم ${k.number}` : `تذكرة جديدة رقم ${k.number}`, en: `New ticket #${k.number}`, href: `/admin/tickets/${k.id}` });
  if (u) redirect(`/account/tickets/${k.id}`);
  return { ok: t(`وصلت رسالتك برقم ${k.number}. سنرد على بريدك.`, `Message received, reference ${k.number}. We will reply by email.`) };
});
export const replyTicket = action(async (fd) => {
  const u = await requireUser();
  const k = await db.ticket.findFirst({ where: { id: id(fd), userId: u.id } });
  if (!k) fail('تذكرة غير موجودة', 'Ticket not found');
  await db.ticketMessage.create({ data: { ticketId: k!.id, body: text(fd, 'body', { min: 2, max: 4000, ar: 'الرد', en: 'Reply' }) } });
  await db.ticket.update({ where: { id: k!.id }, data: { status: 'OPEN' } });
  revalidatePath(`/account/tickets/${k!.id}`);
});
export const subscribe = action(async (fd, t) => {
  if (!(await rateLimit(`news:${await clientIp()}`, 5, 3600))) fail('حاول لاحقًا', 'Try later');
  const mail = email(fd);
  if (!bool(fd, 'consent')) fail('وافق على استلام الرسائل التسويقية أولًا', 'Agree to receive marketing email first', 'consent');
  await db.newsletterSubscriber.upsert({ where: { email: mail }, create: { email: mail, token: randomToken() }, update: { unsubscribedAt: null, consentAt: new Date() } });
  return { ok: t('اشتركت في النشرة. تستطيع إلغاءها من أي رسالة.', 'You are subscribed. Unsubscribe from any email.') };
});
export async function markNotificationsRead() {
  const u = await requireUser();
  await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath('/', 'layout');
}
export async function clearSearches() {
  await db.searchLog.deleteMany({ where: { visitor: await visitorId() } });
}
