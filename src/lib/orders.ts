import 'server-only';
import crypto from 'node:crypto';
import { db, type Tx } from './db';
import { env } from './env';
import { gateway, gatewayFor, gateways, ownGateway, storeGateway } from './payments';
import { currentPrice, sar } from './format';
import { getSettings } from './settings';
import { notify, notifyStaff } from './notify';
import { bankOfIban } from './banks';
import { decrypt } from './crypto';
import { recordError } from './monitor';
import { assignCode, releaseCodes, reserveCode, stockOf } from './codes';
import { PrismaClientKnownRequestError } from '@/generated/prisma/internal/prismaNamespace';
import type { Coupon, Prisma, User } from '@/generated/prisma/client';

const LIVE: Prisma.ProductWhereInput = { status: 'APPROVED', store: { status: 'APPROVED' } };
export type CouponError = 'missing' | 'inactive' | 'min' | 'used' | 'limit' | 'products';

export const commissionFor = (store: { planExpiresAt: Date | null; plan: { commissionBps: number | null } | null }, base: number) =>
  store.plan?.commissionBps != null && (!store.planExpiresAt || store.planExpiresAt > new Date()) ? store.plan.commissionBps : base;

export async function cartProducts(key: string) {
  const rows = await db.cartItem.findMany({
    where: { cartKey: key, product: LIVE }, orderBy: { createdAt: 'asc' },
    include: { product: { include: { store: { include: { plan: true } }, category: true, images: { orderBy: { position: 'asc' }, take: 1 } } } },
  });
  return rows.map((r) => r.product);
}
/** صاحب الحساب الذي يستقبل ثمن المنتج: البائع نفسه إن ربط بوابته، وإلا المنصة */
export const payeeOf = (p: CartProduct) => (ownGateway(p.store) ? p.storeId : 'platform');
/** كل حساب مستقبِل يُدفع له وحده، لأن العملية الواحدة لا تدخل حسابين */
export function payGroups(ps: CartProduct[]) {
  const m = new Map<string, CartProduct[]>();
  for (const p of ps) m.set(payeeOf(p), [...(m.get(payeeOf(p)) ?? []), p]);
  return [...m].map(([payee, products]) => ({ payee, products }));
}
class OutOfStock extends Error { constructor(public title: string) { super('out of stock'); } }
/** الأكواد المدفوعة تُشترى أكثر من مرة، وكل مرة كود جديد */
export const repeatable = (p: { delivery: string; price: number }) => p.delivery === 'CODE' && p.price > 0;
type CartProduct = Awaited<ReturnType<typeof cartProducts>>[number];

async function checkCoupon(code: string, userId: string | null, lines: { p: CartProduct; price: number }[]): Promise<{ coupon: Coupon; eligible: Set<string> } | { error: CouponError; min?: number }> {
  const c = await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  const now = new Date();
  if (!c) return { error: 'missing' };
  if (!c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt <= now) || (c.userId && c.userId !== userId)) return { error: 'inactive' };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { error: 'limit' };
  if (c.oncePerUser && userId && (await db.couponRedemption.count({ where: { couponId: c.id, userId } }))) return { error: 'used' };
  const ok = lines.filter((l) => (!c.storeId || l.p.storeId === c.storeId) && (!c.productIds.length || c.productIds.includes(l.p.id)));
  if (!ok.length) return { error: 'products' };
  if (ok.reduce((a, l) => a + l.price, 0) < c.minSubtotal) return { error: 'min', min: c.minSubtotal };
  return { coupon: c, eligible: new Set(ok.map((l) => l.p.id)) };
}

/** التسعير الكامل للسلة. كل الأرقام من قاعدة البيانات، لا من المتصفح. */
export async function quote(products: CartProduct[], couponCode: string | null, userId: string | null) {
  const s = await getSettings();
  const base = products.map((p) => ({ p, price: currentPrice(p).price }));
  const subtotal = base.reduce((a, l) => a + l.price, 0);
  let coupon: Coupon | null = null, eligible = new Set<string>(), error: CouponError | null = null, min: number | undefined;
  if (couponCode) {
    const r = await checkCoupon(couponCode, userId, base);
    if ('error' in r) { error = r.error; min = r.min; } else { coupon = r.coupon; eligible = r.eligible; }
  }
  const eligibleSum = base.filter((l) => eligible.has(l.p.id)).reduce((a, l) => a + l.price, 0);
  const discount = coupon ? Math.min(eligibleSum, coupon.type === 'PERCENT' ? Math.floor((eligibleSum * coupon.value) / 100) : coupon.value) : 0;
  let left = discount, sumLeft = eligibleSum;
  const lines = base.map((l) => {
    let d = 0;
    if (eligible.has(l.p.id) && sumLeft > 0) { d = Math.round((left * l.price) / sumLeft); left -= d; sumLeft -= l.price; }
    const paid = l.price - d;
    const commissionBps = commissionFor(l.p.store, s.commissionBps);
    // كوبون المنصة تتحمله المنصة، وكوبون البائع يتحمله البائع.
    const sellerBase = coupon && !coupon.storeId ? l.price : paid;
    const sellerNet = sellerBase - Math.round((sellerBase * commissionBps) / 10000);
    return { product: l.p, price: l.price, discount: d, paid, commissionBps, sellerNet, commission: paid - sellerNet };
  });
  const total = subtotal - discount;
  const vatAmount = s.vatEnabled ? Math.round((total * s.vatBps) / (10000 + s.vatBps)) : 0;
  return { lines, subtotal, discount, total, vatBps: s.vatEnabled ? s.vatBps : 0, vatAmount, coupon, couponError: error, couponMin: min };
}

const orderNumber = () => {
  const d = new Date(Date.now() + 3 * 3600e3).toISOString().slice(2, 10).replace(/-/g, '');
  return `ZB-${d}-${crypto.randomInt(36 ** 5).toString(36).toUpperCase().padStart(5, '0')}`;
};

export async function checkout(user: User, key: string, couponCode: string | null, idempotencyKey: string, consentText: string, source = 'direct', payee = ''): Promise<{ redirect: string } | { error: string; title?: string }> {
  const again = await db.order.findUnique({ where: { idempotencyKey }, include: { payments: true } });
  if (again) return again.userId !== user.id ? { error: 'invalid' } : { redirect: again.status === 'PENDING' ? again.payments[0]?.url ?? `/checkout/result/${again.id}` : `/checkout/result/${again.id}` };

  const groups = payGroups(await cartProducts(key)), group = payee ? groups.find((g) => g.payee === payee) : groups[0];
  if (!group) return { error: groups.length ? 'changed' : 'empty' };
  const products = group.products, own = group.payee === 'platform' ? null : products[0].store;
  if (products.some((p) => p.store.ownerId === user.id)) return { error: 'own' };
  const owned = await db.entitlement.findFirst({ where: { userId: user.id, revokedAt: null, productId: { in: products.filter((p) => !repeatable(p)).map((p) => p.id) } }, include: { product: true } });
  if (owned) return { error: 'owned' };
  // لا تُباع منتجات العرض بأموال حقيقية أبدًا
  const gw = own ? storeGateway(own) : gateway(), real = own ? own.payLive : gw.name !== 'sandbox';
  if (real && products.some((p) => p.isDemo)) return { error: 'demo' };
  const q = await quote(products, couponCode, user.id);
  if (couponCode && q.couponError) return { error: 'coupon' };

  let order;
  try {
    order = await db.$transaction(async (tx) => {
      const made = await tx.order.create({
      data: {
        number: orderNumber(), userId: user.id, idempotencyKey, subtotal: q.subtotal, discount: q.discount, total: q.total, vatBps: q.vatBps, vatAmount: q.vatAmount,
        couponId: q.coupon?.id, couponCode: q.coupon?.code, consentAt: new Date(), consentText, source, isDemo: !real, direct: !!own && q.total > 0,
        items: { create: q.lines.map((l) => ({ productId: l.product.id, storeId: l.product.storeId, title: l.product.title, license: l.product.license, price: l.price, discount: l.discount, paid: l.paid, commissionBps: l.commissionBps, commission: l.commission, sellerNet: l.sellerNet })) },
        payments: { create: { provider: q.total === 0 ? 'free' : gw.name, amount: q.total, payeeStoreId: q.total === 0 ? null : own?.id } },
      },
      include: { payments: true },
      });
      for (const p of products) if (p.delivery === 'CODE' && !(await reserveCode(tx, p.id, made.id))) throw new OutOfStock(p.title);
      return made;
    });
  } catch (e) {
    if (e instanceof OutOfStock) return { error: 'stock', title: e.title };
    if (e instanceof PrismaClientKnownRequestError && e.code === 'P2002') return checkout(user, key, couponCode, idempotencyKey, consentText, source, payee);
    throw e;
  }
  const pay = order.payments[0];
  if (q.total === 0) {
    await settlePayment(pay.id, { method: 'free' });
    return { redirect: `/checkout/result/${order.id}` };
  }
  try {
    const r = await gw.create({ id: pay.id, amount: q.total, description: `ZABOON ${order.number}`, returnUrl: `${env.appUrl}/checkout/result/${order.id}`, backUrl: `${env.appUrl}/cart` });
    await db.payment.update({ where: { id: pay.id }, data: { providerRef: r.ref, url: r.url } });
    return { redirect: r.url };
  } catch (e) {
    console.error('payment create failed', (e as Error).message); await recordError(e, '/checkout');
    await db.payment.update({ where: { id: pay.id }, data: { status: 'FAILED', failureReason: 'gateway unavailable' } });
    await db.order.update({ where: { id: order.id }, data: { status: 'FAILED' } });
    await releaseCodes(order.id);
    return { error: 'gateway' };
  }
}

export async function payForPlan(user: User, storeId: string, planId: string) {
  const plan = await db.plan.findFirstOrThrow({ where: { id: planId, active: true, price: { gt: 0 } } });
  const gw = gateway();
  const pay = await db.payment.create({ data: { purpose: 'PLAN', storeId, planId, provider: gw.name, amount: plan.price } });
  const r = await gw.create({ id: pay.id, amount: plan.price, description: `ZABOON plan ${plan.nameEn}`, returnUrl: `${env.appUrl}/seller/plan?payment=${pay.id}`, backUrl: `${env.appUrl}/seller/plan` });
  await db.payment.update({ where: { id: pay.id }, data: { providerRef: r.ref, url: r.url } });
  return r.url;
}

/** يسأل المزود عن الحالة ثم يطبّقها. آمن عند التكرار: أول من ينقل الحالة إلى «مدفوع» هو وحده من ينفّذ الطلب. */
export async function syncPayment(providerRef: string): Promise<string> {
  const pay = await db.payment.findUnique({ where: { providerRef } });
  if (!pay) return 'unknown payment';
  const r = await (await gatewayFor(pay)).fetch(providerRef);
  if (r.status === 'PENDING') return 'pending';
  if (r.status === 'FAILED') {
    const u = await db.payment.updateMany({ where: { id: pay.id, status: 'INITIATED' }, data: { status: 'FAILED', failureReason: r.reason } });
    if (u.count && pay.orderId) { await db.order.updateMany({ where: { id: pay.orderId, status: 'PENDING' }, data: { status: 'FAILED' } }); await releaseCodes(pay.orderId); }
    return 'failed';
  }
  if (r.amount !== pay.amount || r.currency !== pay.currency) {
    await notifyStaff(['FINANCE'], { type: 'finance', ar: `مبلغ دفع غير مطابق: ${providerRef}`, en: `Payment amount mismatch: ${providerRef}`, href: '/admin/orders' });
    return 'amount mismatch';
  }
  return settlePayment(pay.id, { method: r.method, payId: r.payId });
}

async function settlePayment(paymentId: string, info: { method?: string; payId?: string }): Promise<string> {
  const s = await getSettings();
  const now = new Date();
  const done = await db.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({ where: { id: paymentId, status: { in: ['INITIATED', 'FAILED'] } }, data: { status: 'PAID', paidAt: now, method: info.method, providerPayId: info.payId, failureReason: null } });
    if (!claimed.count) return null;
    const pay = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (pay.purpose === 'PLAN') {
      const store = await tx.store.findUniqueOrThrow({ where: { id: pay.storeId! } });
      const from = store.planId === pay.planId && store.planExpiresAt && store.planExpiresAt > now ? store.planExpiresAt : now;
      await tx.store.update({ where: { id: store.id }, data: { planId: pay.planId, planExpiresAt: new Date(from.getTime() + 30 * 864e5) } });
      return { plan: store.ownerId };
    }
    return { order: await fulfil(tx, pay.orderId!, now, s.payoutHoldDays) };
  }, { timeout: 20_000 });
  if (!done) return 'already processed';
  if ('plan' in done) {
    await notify(done.plan!, { type: 'plan', ar: 'تم تفعيل باقة متجرك', en: 'Your store plan is active', href: '/seller/plan' });
    return 'plan activated';
  }
  await afterPaid(done.order!, s.referralReward).catch((e) => { console.error('post-payment notices failed', e); return recordError(e, '/checkout/notices'); });
  return 'paid';
}

async function fulfil(tx: Tx, orderId: string, now: Date, holdDays: number) {
  const order = await tx.order.update({ where: { id: orderId }, data: { status: 'PAID', paidAt: now }, include: { items: { include: { product: { include: { bundleItems: true } }, store: true } }, user: true } });
  for (const it of order.items) {
    const ids = [it.productId, ...it.product.bundleItems.map((b) => b.productId)];
    await tx.entitlement.createMany({ data: ids.map((productId) => ({ userId: order.userId, productId, orderItemId: it.id })), skipDuplicates: true });
    // الدفع المباشر: المبلغ عند البائع أصلًا، فلا يُسجَّل إلا ما عليه (أو ما له) من العمولة
    if (order.direct) { if (it.commission && !order.isDemo) await tx.ledgerEntry.create({ data: { storeId: it.storeId, type: 'ADJUSTMENT', amount: -it.commission, availableAt: now, orderItemId: it.id, note: `عمولة زَبون: ${it.title}` } }); }
    else if (it.sellerNet > 0) await tx.ledgerEntry.create({ data: { storeId: it.storeId, type: 'SALE', amount: it.sellerNet, availableAt: new Date(now.getTime() + holdDays * 864e5), orderItemId: it.id, note: it.title } });
    if (it.product.delivery === 'CODE') await assignCode(tx, it, order.userId);
    await tx.product.update({ where: { id: it.productId }, data: { salesCount: { increment: 1 } } });
  }
  if (order.couponId) {
    await tx.couponRedemption.create({ data: { couponId: order.couponId, userId: order.userId, orderId: order.id, amount: order.discount } });
    await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { increment: 1 } } });
  }
  await tx.cartItem.deleteMany({ where: { cartKey: `u:${order.userId}`, productId: { in: order.items.map((i) => i.productId) } } });
  return order;
}

async function afterPaid(order: Awaited<ReturnType<typeof fulfil>>, reward: number) {
  // دفع مكرر من نافذتين: يُنبَّه قسم المالية ليردّ المبلغ
  const once = order.items.filter((i) => !repeatable({ delivery: i.product.delivery, price: i.price })).map((i) => i.productId);
  const twice = await db.entitlement.findFirst({ where: { userId: order.userId, revokedAt: null, productId: { in: once }, orderItem: { orderId: { not: order.id }, productId: { in: once } } } });
  if (twice && order.total > 0) await notifyStaff(['FINANCE'], { type: 'finance', ar: `شراء مكرر للمنتج نفسه في الطلب ${order.number}. راجع الاسترداد.`, en: `Duplicate purchase in order ${order.number}. Review for refund.`, href: `/admin/orders?q=${order.number}` });
  await notify(order.userId, { type: 'order', ar: `اكتمل طلبك ${order.number}، وملفاتك جاهزة للتحميل`, en: `Order ${order.number} is complete. Your files are ready`, href: '/account/library', email: true });
  for (const it of order.items) await notify(it.store.ownerId, { type: 'sale', ar: `عملية بيع جديدة: ${it.title} (${sar(it.sellerNet, 'ar')})`, en: `New sale: ${it.title} (${sar(it.sellerNet, 'en')})`, href: '/seller/orders', email: true });
  for (const it of order.items.filter((i) => i.product.delivery === 'CODE')) {
    const left = await stockOf(it.productId);
    if (!(await db.productCode.count({ where: { orderItemId: it.id } }))) {
      await notify(it.store.ownerId, { type: 'product', ar: `زبون دفع وينتظر كود «${it.title}». أضف أكوادًا ليصله فورًا`, en: `A buyer is waiting for a "${it.title}" code. Add codes to deliver it`, href: `/seller/products/${it.productId}`, email: true });
      await notifyStaff(['SUPPORT'], { type: 'product', ar: `طلب ${order.number} ينتظر كودًا`, en: `Order ${order.number} is waiting for a code`, href: `/admin/orders?q=${order.number}` });
    } else if (left === 5 || left === 0) await notify(it.store.ownerId, { type: 'product', ar: left ? `بقي 5 أكواد فقط من «${it.title}»` : `نفدت أكواد «${it.title}»`, en: left ? `Only 5 codes left for "${it.title}"` : `"${it.title}" is out of codes`, href: `/seller/products/${it.productId}`, email: true });
  }
  if (order.total >= 100000) await notifyStaff(['FINANCE'], { type: 'finance', ar: `طلب بقيمة مرتفعة ${order.number}: ${sar(order.total, 'ar')}`, en: `High value order ${order.number}: ${sar(order.total, 'en')}`, href: '/admin/orders' });
  // مكافأة الإحالة: كوبون لمن دعا، عند أول عملية مدفوعة فقط
  if (order.user.referredById && order.total > 0 && reward > 0) {
    const paid = await db.order.count({ where: { userId: order.userId, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, total: { gt: 0 } } });
    if (paid === 1) {
      const code = `REF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      await db.coupon.create({ data: { code, userId: order.user.referredById, type: 'FIXED', value: reward, minSubtotal: reward * 2, maxUses: 1, campaign: 'referral', endsAt: new Date(Date.now() + 90 * 864e5) } });
      await notify(order.user.referredById, { type: 'reward', ar: `صديقك اشترى لأول مرة. كوبونك ${code} بقيمة ${sar(reward, 'ar')}`, en: `Your friend made a first purchase. Your coupon: ${code} worth ${sar(reward, 'en')}`, href: '/account' });
    }
  }
}

export async function processWebhook(provider: string, raw: string, headers: Headers): Promise<{ status: number; result: string }> {
  const gw = gateways[provider];
  // بوابات البائعين من ميسر تعمل حتى إن كانت بوابة المنصة تجريبية
  if (!gw || (provider !== env.paymentProvider && provider !== 'moyasar')) return { status: 404, result: 'unknown provider' };
  const ev = await gw.verifyWebhook(raw, headers);
  if (!ev) return { status: 401, result: 'invalid signature' };
  // createMany بدل upsert: إشعاران متزامنان بالهوية نفسها لا يسببان خطأ
  await db.paymentEvent.createMany({ data: { provider, eventId: ev.eventId, type: ev.type, payload: ev.payload as Prisma.InputJsonValue }, skipDuplicates: true });
  const row = await db.paymentEvent.findUniqueOrThrow({ where: { provider_eventId: { provider, eventId: ev.eventId } } });
  // ما لم ينتهِ بنجاح يُفحص من جديد عند كل إشعار، لأن إشعارًا كاذبًا أو مبكرًا بالهوية نفسها لا يجوز أن يحجب الدفع الصحيح
  if (['paid', 'already processed', 'plan activated', 'ignored'].includes(row.result ?? '')) return { status: 200, result: 'duplicate' };
  const result = ev.ref ? await syncPayment(ev.ref) : 'ignored';
  await db.paymentEvent.update({ where: { id: row.id }, data: { result } });
  return { status: 200, result };
}

/** استرداد عنصر واحد: يحجز العنصر، يطلب من البوابة، ثم يعكس القيد ويسحب حق التحميل. */
export async function refundItem(itemId: string, reason: string) {
  const claim = await db.orderItem.updateMany({ where: { id: itemId, refundedAt: null, order: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } }, data: { refundedAt: new Date() } });
  if (!claim.count) return { error: 'not refundable' };
  const it = await db.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: { include: { payments: { where: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } } } }, store: true, ledger: { where: { type: { in: ['SALE', 'ADJUSTMENT'] } } } } });
  const pay = it.order.payments[0];
  if (it.paid > 0) {
    try { await (await gatewayFor(pay)).refund({ payId: pay.providerPayId!, amount: it.paid }); } catch (e) {
      await db.orderItem.update({ where: { id: itemId }, data: { refundedAt: null } });
      return { error: (e as Error).message };
    }
  }
  await db.$transaction(async (tx) => {
    const o = await tx.order.update({ where: { id: it.orderId }, data: { refunded: { increment: it.paid } }, include: { items: true } });
    const all = o.items.every((x) => x.refundedAt);
    await tx.order.update({ where: { id: o.id }, data: { status: all ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    if (pay) await tx.payment.update({ where: { id: pay.id }, data: { refunded: { increment: it.paid }, status: all ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    await tx.entitlement.updateMany({ where: { orderItemId: it.id }, data: { revokedAt: new Date() } });
    await tx.productCode.updateMany({ where: { orderItemId: it.id }, data: { revokedAt: new Date() } }); // لا يعود للمخزون لأن المشتري ربما رآه
    if (it.order.direct) { if (it.ledger[0]) await tx.ledgerEntry.create({ data: { storeId: it.storeId, type: 'REFUND', amount: -it.ledger[0].amount, availableAt: new Date(), orderItemId: it.id, note: reason } }); }
    else if (it.sellerNet > 0) await tx.ledgerEntry.create({ data: { storeId: it.storeId, type: 'REFUND', amount: -it.sellerNet, availableAt: it.ledger[0]?.availableAt ?? new Date(), orderItemId: it.id, note: reason } });
    await tx.product.update({ where: { id: it.productId }, data: { salesCount: { decrement: 1 } } });
  });
  await notify(it.order.userId, { type: 'refund', ar: `تم استرداد ${sar(it.paid, 'ar')} عن «${it.title}»`, en: `${sar(it.paid, 'en')} refunded for "${it.title}"`, href: `/account/orders/${it.orderId}`, email: true });
  await notify(it.store.ownerId, { type: 'refund', ar: `استرداد على «${it.title}» ${it.order.direct ? 'من حسابك في ميسر' : `وخصم ${sar(it.sellerNet, 'ar')} من مستحقاتك`}`, en: `Refund on "${it.title}". ${it.order.direct ? 'Returned from your Moyasar account' : `${sar(it.sellerNet, 'en')} deducted from your balance`}`, href: '/seller/wallet' });
  return { ok: true as const };
}

export async function walletOf(storeId: string, client: Tx = db) {
  const now = new Date();
  // بالتتابع لأن المعاملة الواحدة تستخدم اتصالًا واحدًا
  const avail = await client.ledgerEntry.aggregate({ where: { storeId, availableAt: { lte: now } }, _sum: { amount: true } });
  const total = await client.ledgerEntry.aggregate({ where: { storeId }, _sum: { amount: true } });
  const sales = await client.orderItem.aggregate({ where: { storeId, refundedAt: null, order: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } }, _sum: { paid: true, commission: true, sellerNet: true }, _count: true });
  const withdrawn = await client.withdrawal.aggregate({ where: { storeId, status: 'PAID' }, _sum: { amount: true } });
  const t = total._sum.amount ?? 0, a = Math.min(avail._sum.amount ?? 0, t);
  return { available: Math.max(0, a), dues: Math.max(0, -t), balance: t, pending: Math.max(0, t - Math.max(0, a)), gross: sales._sum.paid ?? 0, commission: sales._sum.commission ?? 0, net: sales._sum.sellerNet ?? 0, count: sales._count, withdrawn: withdrawn._sum.amount ?? 0 };
}

export type BankAccount = { bank: string; ibanEncrypted: string; ibanLast4: string; ibanName: string };
export async function requestWithdrawal(storeId: string, amount: number, to?: BankAccount) {
  const s = await getSettings();
  if (amount < s.minWithdrawal) return { error: 'min' as const };
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Store" WHERE "id" = ${storeId} FOR UPDATE`; // يمنع طلبين متزامنين على نفس الرصيد
    const w = await walletOf(storeId, tx);
    if (amount > w.available) return { error: 'balance' as const };
    const store = await tx.store.findUniqueOrThrow({ where: { id: storeId } });
    const row = await tx.withdrawal.create({ data: { storeId, amount, ...(to ?? { bank: store.bank ?? bankOfIban(decrypt(store.ibanEncrypted)), ibanEncrypted: store.ibanEncrypted, ibanLast4: store.ibanLast4, ibanName: store.ibanName }) } });
    await tx.ledgerEntry.create({ data: { storeId, type: 'WITHDRAWAL', amount: -amount, availableAt: new Date(), withdrawalId: row.id } });
    return { ok: true as const, id: row.id };
  });
}
export async function decideWithdrawal(id: string, approve: boolean, by: string, text: string) {
  return db.$transaction(async (tx) => {
    const c = await tx.withdrawal.updateMany({ where: { id, status: 'REQUESTED' }, data: { status: approve ? 'PAID' : 'REJECTED', decidedAt: new Date(), decidedBy: by, ...(approve ? { reference: text } : { note: text }) } });
    if (!c.count) return null;
    const w = await tx.withdrawal.findUniqueOrThrow({ where: { id }, include: { store: true } });
    if (!approve) await tx.ledgerEntry.create({ data: { storeId: w.storeId, type: 'WITHDRAWAL_REVERSAL', amount: w.amount, availableAt: new Date(), withdrawalId: w.id, note: text } });
    return w;
  });
}
export { LIVE };
