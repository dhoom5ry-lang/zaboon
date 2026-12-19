'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { emailReady, env } from '@/lib/env';
import { action, bool, fail, id, int, link, money, optInt, optMoney, text, when, email } from '@/lib/form';
import { audit, requirePerm, resetLink } from '@/lib/auth';
import { decrypt, randomToken } from '@/lib/crypto';
import { notify, notifyMany, sendEmail } from '@/lib/notify';
import { decideWithdrawal, refundItem, walletOf } from '@/lib/orders';
import { ownReadyFile } from '@/lib/storage';
import { recount } from '@/lib/reviews';
import { defaults, getSettings } from '@/lib/settings';
import { currentPrice, sar, slugify } from '@/lib/format';
import { searchTextOf } from '@/lib/catalog';
import { purgeDemo } from '@/lib/demo';
import { scan } from '@/lib/monitor';
import type { Prisma, Role } from '@/generated/prisma/client';

const reasonOf = (fd: FormData) => text(fd, 'reason', { min: 5, max: 500, ar: 'السبب', en: 'Reason' });

/** لمن نسي كلمته ولا يصله البريد: ينسخه المدير ويرسله له. لا يظهر الرمز في السجل */
export const userResetLink = action(async (fd, t) => {
  const me = await requirePerm('users');
  const u = await db.user.findUnique({ where: { id: id(fd) } });
  if (!u) fail('المستخدم غير موجود', 'User not found');
  if (u!.id === me.id) fail('غيّر كلمة مرورك من صفحة حسابك', 'Change your own password from your account page');
  if (u!.status !== 'ACTIVE') fail('فعّل الحساب أولًا', 'Enable the account first');
  const link = env.appUrl + (await resetLink(u!.id));
  await audit(me, 'user.resetLink', u!.email);
  return { ok: t('الرابط جاهز', 'Link ready'), link };
});
export const testEmail = action(async (_fd, t) => {
  const me = await requirePerm('settings');
  if (!emailReady()) fail('أضف مفتاح البريد في إعدادات الاستضافة أولًا', 'Add the email key in your hosting settings first');
  if (!(await sendEmail(me.email, 'رسالة تجربة', 'وصلتك هذه الرسالة، إذن البريد يعمل في زَبون.'))) {
    const last = await db.emailLog.findFirst({ where: { to: me.email, status: 'failed' }, orderBy: { createdAt: 'desc' } });
    fail(`لم تُرسل الرسالة: ${last?.error ?? ''}`, `Not sent: ${last?.error ?? ''}`);
  }
  return { ok: t(`أُرسلت إلى ${me.email}. تفقّد الوارد والمزعج.`, `Sent to ${me.email}. Check inbox and spam.`) };
});

export const updateUser = action(async (fd, t) => {
  const me = await requirePerm('users');
  const u = await db.user.findUnique({ where: { id: id(fd) } });
  if (!u) fail('المستخدم غير موجود', 'User not found');
  const op = id(fd, 'op');
  if (op === 'edit') {
    const mail = email(fd);
    if (mail !== u!.email && (await db.user.findUnique({ where: { email: mail } }))) fail('البريد مستخدم لحساب آخر', 'Email already in use', 'email');
    await db.user.update({ where: { id: u!.id }, data: { name: text(fd, 'name', { min: 2, max: 60, ar: 'الاسم', en: 'Name' }), email: mail, ...(mail !== u!.email ? { emailVerifiedAt: null } : {}) } });
  } else {
    if (u!.id === me.id) fail('لا يمكنك تغيير صلاحيتك أو تعطيل حسابك', 'You cannot change your own role or disable yourself');
    if (op === 'status') {
      const status = u!.status === 'ACTIVE' ? 'DISABLED' as const : 'ACTIVE' as const;
      await db.user.update({ where: { id: u!.id }, data: { status } });
      if (status === 'DISABLED') await db.session.deleteMany({ where: { userId: u!.id } });
    } else if (op === 'role') {
      const role = id(fd, 'role') as Role;
      if (!['USER', 'SUPPORT', 'MODERATOR', 'FINANCE', 'ADMIN'].includes(role)) fail('دور غير معروف', 'Unknown role');
      await db.user.update({ where: { id: u!.id }, data: { role } });
      await db.session.deleteMany({ where: { userId: u!.id } });
    }
  }
  await audit(me, `user.${op}`, u!.email, { role: id(fd, 'role') || undefined });
  revalidatePath('/admin/users');
  return { ok: t('حُدّث الحساب', 'Account updated') };
});

export const decideSeller = action(async (fd, t) => {
  const me = await requirePerm('sellers');
  const s = await db.store.findUnique({ where: { id: id(fd) } });
  if (!s) fail('المتجر غير موجود', 'Store not found');
  const op = id(fd, 'op');
  const note = (ar: string, en: string, href = '/seller') => notify(s!.ownerId, { type: 'seller', ar, en, href, email: true });
  if (op === 'approve') { await db.store.update({ where: { id: s!.id }, data: { status: 'APPROVED', approvedAt: s!.approvedAt ?? new Date(), rejectReason: null } }); await note(`أهلًا بك بائعًا في زَبون. متجر ${s!.name} جاهز`, `Welcome. ${s!.name} is ready`, '/seller?welcome=1'); }
  else if (op === 'reject') { const r = reasonOf(fd); await db.store.update({ where: { id: s!.id }, data: { status: 'REJECTED', rejectReason: r } }); await note(`لم نقبل طلب متجرك: ${r}`, `Your store application was declined: ${r}`, '/seller/apply'); }
  else if (op === 'suspend') { const r = reasonOf(fd); await db.store.update({ where: { id: s!.id }, data: { status: 'SUSPENDED', rejectReason: r } }); await note(`أُوقف متجرك: ${r}`, `Your store was suspended: ${r}`, '/seller/apply'); }
  else if (op === 'verify') await db.store.update({ where: { id: s!.id }, data: { verifiedAt: s!.verifiedAt ? null : new Date() } });
  else if (op === 'feature') await db.store.update({ where: { id: s!.id }, data: { featured: !s!.featured } });
  else fail('عملية غير معروفة', 'Unknown operation');
  await audit(me, `store.${op}`, s!.slug, { reason: id(fd, 'reason') || undefined });
  revalidatePath('/admin/sellers');
  return { ok: t('نُفّذ القرار وأُشعر البائع', 'Done. The seller was notified') };
});
export const revealIban = action(async (fd) => {
  const me = await requirePerm('finance');
  const s = await db.store.findUniqueOrThrow({ where: { id: id(fd) } });
  // حساب الطلب نفسه، فقد يغيّر البائع حسابه بعد إرساله
  const w = id(fd, 'withdrawal') ? await db.withdrawal.findFirst({ where: { id: id(fd, 'withdrawal'), storeId: s.id } }) : null;
  await audit(me, 'store.iban_viewed', s.slug);
  return { ok: `${decrypt(w?.ibanEncrypted ?? s.ibanEncrypted)} · ${w?.ibanName ?? s.ibanName}` };
});

export const decideProduct = action(async (fd, t) => {
  const me = await requirePerm('products');
  const p = await db.product.findUnique({ where: { id: id(fd) }, include: { store: true, files: true } });
  if (!p) fail('المنتج غير موجود', 'Product not found');
  const op = id(fd, 'op');
  const note = (ar: string, en: string) => notify(p!.store.ownerId, { type: 'product', ar, en, href: `/seller/products/${p!.id}`, email: true });
  if (op === 'approve') {
    const first = !p!.publishedAt;
    await db.product.update({ where: { id: p!.id }, data: { status: p!.status === 'PAUSED' ? 'PAUSED' : 'APPROVED', pendingChanges: false, rejectReason: null, publishedAt: p!.publishedAt ?? new Date() } });
    await db.productFile.updateMany({ where: { productId: p!.id }, data: { approved: true } });
    if (first) {
      await db.priceHistory.create({ data: { productId: p!.id, price: currentPrice(p!).price } });
      const f = await db.follow.findMany({ where: { storeId: p!.storeId }, select: { userId: true } });
      await notifyMany(f.map((x) => x.userId), { type: 'follow', ar: `منتج جديد من ${p!.store.name}: ${p!.title}`, en: `New from ${p!.store.name}: ${p!.title}`, href: `/product/${p!.slug}` });
    }
    await note(`وافقنا على «${p!.title}» وهو منشور الآن`, `"${p!.title}" is approved and live`);
  } else if (op === 'reject') { const r = reasonOf(fd); await db.product.update({ where: { id: p!.id }, data: { status: 'REJECTED', pendingChanges: false, rejectReason: r } }); await note(`لم نوافق على «${p!.title}»: ${r}`, `"${p!.title}" was not approved: ${r}`); }
  else if (op === 'suspend') { const r = reasonOf(fd); await db.product.update({ where: { id: p!.id }, data: { status: 'SUSPENDED', rejectReason: r } }); await note(`أوقفنا «${p!.title}»: ${r}`, `"${p!.title}" was suspended: ${r}`); }
  else if (op === 'pick') await db.product.update({ where: { id: p!.id }, data: { editorsPick: !p!.editorsPick } });
  else if (op === 'category') {
    const c = await db.category.findUniqueOrThrow({ where: { id: id(fd, 'categoryId') } });
    await db.product.update({ where: { id: p!.id }, data: { categoryId: c.id, searchText: searchTextOf(p!, p!.store.name, c) } });
  } else fail('عملية غير معروفة', 'Unknown operation');
  await audit(me, `product.${op}`, p!.slug, { reason: id(fd, 'reason') || undefined });
  revalidatePath('/admin/products');
  return { ok: t('تم', 'Done') };
});

export const saveCategory = action(async (fd, t) => {
  const me = await requirePerm('content');
  const cid = id(fd), op = id(fd, 'op');
  if (op === 'delete') {
    if (await db.product.count({ where: { categoryId: cid } })) {
      const to = id(fd, 'moveTo');
      if (!to || to === cid) fail('اختر تصنيفًا تُنقل إليه المنتجات قبل الحذف', 'Choose where to move its products first', 'moveTo');
      await db.product.updateMany({ where: { categoryId: cid }, data: { categoryId: to } });
    }
    await db.category.delete({ where: { id: cid } });
  } else {
    const nameAr = text(fd, 'nameAr', { min: 2, max: 60, ar: 'الاسم بالعربية', en: 'Arabic name' }), nameEn = text(fd, 'nameEn', { min: 2, max: 60, ar: 'الاسم بالإنجليزية', en: 'English name' });
    const parentId = id(fd, 'parentId') || null;
    if (parentId && parentId === cid) fail('لا يمكن أن يكون التصنيف أبًا لنفسه', 'A category cannot be its own parent', 'parentId');
    if (parentId && cid && (await db.category.count({ where: { parentId: cid } }))) fail('انقل التصنيفات الفرعية أولًا', 'Move its subcategories first', 'parentId');
    const data = { nameAr, nameEn, descriptionAr: text(fd, 'descriptionAr', { max: 160, ar: 'الوصف', en: 'Description' }), descriptionEn: text(fd, 'descriptionEn', { max: 160, ar: 'الوصف', en: 'Description' }), icon: id(fd, 'icon') || 'Package', cover: id(fd, 'cover') || 'misc', parentId, position: int(fd, 'position', 0, 999, 'الترتيب', 'Order'), active: bool(fd, 'active') };
    if (cid) await db.category.update({ where: { id: cid }, data });
    else {
      const slug = slugify(nameEn);
      if (!slug || (await db.category.findUnique({ where: { slug } }))) fail('يوجد تصنيف بهذا الاسم الإنجليزي', 'A category with that English name exists', 'nameEn');
      await db.category.create({ data: { ...data, slug } });
    }
  }
  await audit(me, `category.${op || (cid ? 'update' : 'create')}`, cid || id(fd, 'nameEn'));
  revalidatePath('/', 'layout');
  return { ok: t('حُفظت التصنيفات', 'Categories saved') };
});

export const saveBanner = action(async (fd, t) => {
  const me = await requirePerm('content');
  const bid = id(fd), op = id(fd, 'op');
  if (op === 'delete') await db.banner.delete({ where: { id: bid } });
  else {
    const img = id(fd, 'imageId');
    const startsAt = when(fd, 'startsAt'), endsAt = when(fd, 'endsAt');
    if (startsAt && endsAt && endsAt <= startsAt) fail('نهاية الظهور يجب أن تكون بعد بدايته', 'End must be after start', 'endsAt');
    const data = {
      titleAr: text(fd, 'titleAr', { min: 3, max: 80, ar: 'العنوان', en: 'Title' }), titleEn: text(fd, 'titleEn', { min: 3, max: 80, ar: 'العنوان بالإنجليزية', en: 'English title' }),
      textAr: text(fd, 'textAr', { max: 200, ar: 'النص', en: 'Text' }), textEn: text(fd, 'textEn', { max: 200, ar: 'النص بالإنجليزية', en: 'English text' }),
      ctaAr: text(fd, 'ctaAr', { max: 30, ar: 'الزر', en: 'Button' }), ctaEn: text(fd, 'ctaEn', { max: 30, ar: 'الزر بالإنجليزية', en: 'English button' }),
      href: link(id(fd, 'href') || '/explore', 'href'), theme: ['royal', 'ink', 'light'].includes(id(fd, 'theme')) ? id(fd, 'theme') : 'royal', scene: id(fd, 'scene') || 'market',
      position: int(fd, 'position', 0, 99, 'الترتيب', 'Order'), active: bool(fd, 'active'), startsAt, endsAt,
      ...(img && (await ownReadyFile(img, me.id, 'SITE_IMAGE')) ? { imageId: img } : bool(fd, 'clearImage') ? { imageId: null } : {}),
    };
    if (bid) await db.banner.update({ where: { id: bid }, data }); else await db.banner.create({ data });
  }
  await audit(me, `banner.${op || (bid ? 'update' : 'create')}`, bid);
  revalidatePath('/market'); revalidatePath('/admin/home');
  return { ok: t('حُفظ البانر', 'Banner saved') };
});

const TYPES = ['perks', 'categories', 'best', 'picks', 'new', 'deals', 'stores', 'trending', 'foryou', 'free', 'audience', 'sell', 'reviews', 'newsletter', 'products', 'collection'];
export const saveSection = action(async (fd, t) => {
  const me = await requirePerm('content');
  const sid = id(fd), op = id(fd, 'op');
  if (op === 'delete') await db.homeSection.delete({ where: { id: sid } });
  else if (op === 'toggle') { const s = await db.homeSection.findUniqueOrThrow({ where: { id: sid } }); await db.homeSection.update({ where: { id: sid }, data: { visible: !s.visible } }); }
  else if (op === 'up' || op === 'down') {
    const all = await db.homeSection.findMany({ orderBy: { position: 'asc' } });
    const i = all.findIndex((s) => s.id === sid), j = op === 'up' ? i - 1 : i + 1;
    if (i >= 0 && all[j]) { [all[i], all[j]] = [all[j], all[i]]; await db.$transaction(all.map((s, n) => db.homeSection.update({ where: { id: s.id }, data: { position: n } }))); }
  } else {
    const type = id(fd, 'type');
    if (!TYPES.includes(type)) fail('نوع القسم غير معروف', 'Unknown section type');
    const slugs = id(fd, 'products').split(/\s+/).map((x) => decodeURIComponent(x.split('/product/').pop()!)).filter(Boolean);
    const picked = slugs.length ? await db.product.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } }) : [];
    if (picked.length < slugs.length) fail('أحد روابط المنتجات غير صحيح', 'One of the product links is wrong', 'products');
    const data = { type, titleAr: text(fd, 'titleAr', { min: 2, max: 80, ar: 'العنوان', en: 'Title' }), titleEn: text(fd, 'titleEn', { min: 2, max: 80, ar: 'العنوان بالإنجليزية', en: 'English title' }), subtitleAr: text(fd, 'subtitleAr', { max: 160, ar: 'الوصف', en: 'Subtitle' }), subtitleEn: text(fd, 'subtitleEn', { max: 160, ar: 'الوصف بالإنجليزية', en: 'English subtitle' }), startsAt: when(fd, 'startsAt'), endsAt: when(fd, 'endsAt'), config: { productIds: slugs.map((s) => picked.find((p) => p.slug === s)!.id), collection: id(fd, 'collection') || undefined } };
    if (sid) await db.homeSection.update({ where: { id: sid }, data }); else await db.homeSection.create({ data: { ...data, position: await db.homeSection.count() } });
  }
  await audit(me, `section.${op || 'save'}`, sid);
  revalidatePath('/market'); revalidatePath('/admin/home');
  return { ok: t('حُدّثت الصفحة الرئيسية', 'Homepage updated') };
});
export const saveCollection = action(async (fd, t) => {
  const me = await requirePerm('content');
  const cid = id(fd);
  if (id(fd, 'op') === 'delete') await db.collection.delete({ where: { id: cid } });
  else {
    const slugs = [...new Set(id(fd, 'products').split(/\s+/).map((x) => decodeURIComponent(x.split('/product/').pop()!)).filter(Boolean))];
    const ps = await db.product.findMany({ where: { slug: { in: slugs } } });
    if (ps.length < slugs.length) fail('أحد روابط المنتجات غير صحيح', 'One of the product links is wrong', 'products');
    const titleEn = text(fd, 'titleEn', { min: 2, max: 80, ar: 'العنوان بالإنجليزية', en: 'English title' });
    const data = { titleAr: text(fd, 'titleAr', { min: 2, max: 80, ar: 'العنوان', en: 'Title' }), titleEn, descriptionAr: text(fd, 'descriptionAr', { max: 300, ar: 'الوصف', en: 'Description' }), descriptionEn: text(fd, 'descriptionEn', { max: 300, ar: 'الوصف', en: 'Description' }), active: bool(fd, 'active') };
    const c = cid ? await db.collection.update({ where: { id: cid }, data }) : await db.collection.create({ data: { ...data, slug: slugify(titleEn) || randomToken(5) } });
    await db.collectionItem.deleteMany({ where: { collectionId: c.id } });
    await db.collectionItem.createMany({ data: slugs.map((s, position) => ({ collectionId: c.id, productId: ps.find((p) => p.slug === s)!.id, position })) });
  }
  await audit(me, 'collection.save', cid);
  revalidatePath('/admin/home');
  return { ok: t('حُفظت المجموعة', 'Collection saved') };
});

export const refund = action(async (fd, t) => {
  const me = await requirePerm('finance');
  const r = await refundItem(id(fd), reasonOf(fd));
  if ('error' in r) fail(`لم يكتمل الاسترداد: ${r.error}`, `Refund failed: ${r.error}`);
  await audit(me, 'order.refund', id(fd), { reason: id(fd, 'reason') });
  revalidatePath('/admin/orders');
  return { ok: t('اكتمل الاسترداد وسُحب حق التحميل', 'Refunded. Download access was revoked') };
});
export const decidePayout = action(async (fd, t) => {
  const me = await requirePerm('finance');
  const ok = id(fd, 'op') === 'approve';
  const note = ok ? text(fd, 'reference', { min: 4, max: 60, ar: 'رقم مرجع التحويل', en: 'Transfer reference' }) : reasonOf(fd);
  const w = await decideWithdrawal(id(fd), ok, me.email, note);
  if (!w) fail('سبق البت في هذا الطلب', 'Already decided');
  await audit(me, ok ? 'withdrawal.paid' : 'withdrawal.rejected', w!.id, { amount: w!.amount, note });
  await notify(w!.store.ownerId, { type: 'withdrawal', ar: ok ? `حُوّل مبلغ ${sar(w!.amount, 'ar')} إلى حسابك. المرجع: ${note}` : `رُفض طلب سحب ${sar(w!.amount, 'ar')} وأُعيد المبلغ إلى رصيدك: ${note}`, en: ok ? `${sar(w!.amount, 'en')} was transferred. Reference: ${note}` : `Withdrawal of ${sar(w!.amount, 'en')} declined and returned to your balance: ${note}`, href: '/seller/wallet', email: true });
  revalidatePath('/admin/withdrawals');
  return { ok: ok ? t('سُجّل التحويل', 'Transfer recorded') : t('رُفض الطلب وعاد المبلغ لرصيد البائع', 'Declined and returned to the seller balance') };
});

export const saveAdminCoupon = action(async (fd, t) => {
  const me = await requirePerm('coupons');
  const cid = id(fd);
  if (cid) { const c = await db.coupon.findUniqueOrThrow({ where: { id: cid } }); await db.coupon.update({ where: { id: cid }, data: { active: !c.active } }); }
  else {
    const code = text(fd, 'code', { min: 3, max: 24, ar: 'رمز الكوبون', en: 'Code' }).toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(code)) fail('رمز الكوبون: أحرف إنجليزية وأرقام فقط', 'Code: letters and digits only', 'code');
    if (await db.coupon.findUnique({ where: { code } })) fail('هذا الرمز مستخدم', 'That code is taken', 'code');
    const percent = id(fd, 'type') !== 'FIXED';
    await db.coupon.create({ data: { code, type: percent ? 'PERCENT' : 'FIXED', value: percent ? int(fd, 'value', 1, 100, 'قيمة الخصم', 'Value') : money(fd, 'value', 'قيمة الخصم', 'Value'), minSubtotal: optMoney(fd, 'min', 'الحد الأدنى', 'Minimum') ?? 0, maxUses: optInt(fd, 'maxUses', 1, 1000000, 'عدد الاستخدامات', 'Max uses'), oncePerUser: bool(fd, 'once'), startsAt: when(fd, 'startsAt'), endsAt: when(fd, 'endsAt'), campaign: text(fd, 'campaign', { max: 40, ar: 'الحملة', en: 'Campaign' }) || null } });
  }
  await audit(me, 'coupon.save', cid || id(fd, 'code'));
  revalidatePath('/admin/coupons');
  return { ok: t('حُفظ الكوبون', 'Coupon saved') };
});
export const decideReport = action(async (fd, t) => {
  const me = await requirePerm('reports');
  const uphold = id(fd, 'op') === 'uphold', status = uphold ? 'UPHELD' as const : 'DISMISSED' as const;
  if (id(fd, 'kind') === 'review') {
    const r = await db.reviewReport.update({ where: { id: id(fd) }, data: { status }, include: { review: true } });
    if (uphold) { await db.review.update({ where: { id: r.reviewId }, data: { hidden: true } }); await recount(r.review.productId); }
  } else {
    const r = await db.productReport.update({ where: { id: id(fd) }, data: { status }, include: { product: { include: { store: true } } } });
    if (uphold) { await db.product.update({ where: { id: r.productId }, data: { status: 'SUSPENDED', rejectReason: `بلاغ: ${r.reason}` } }); await notify(r.product.store.ownerId, { type: 'product', ar: `أوقفنا «${r.product.title}» بعد بلاغ: ${r.reason}`, en: `"${r.product.title}" was suspended after a report`, href: `/seller/products/${r.productId}`, email: true }); }
    await sendEmail(r.email, 'نتيجة بلاغك في زَبون', uphold ? `راجعنا بلاغك عن «${r.product.title}» وأوقفنا المنتج. شكرًا لك.` : `راجعنا بلاغك عن «${r.product.title}» ولم نجد مخالفة لسياساتنا.`);
  }
  await audit(me, `report.${status.toLowerCase()}`, id(fd));
  revalidatePath('/admin/reports');
  return { ok: t('أُغلق البلاغ', 'Report closed') };
});
export const answerTicket = action(async (fd, t) => {
  const me = await requirePerm('tickets');
  const k = await db.ticket.findUniqueOrThrow({ where: { id: id(fd) } });
  if (id(fd, 'op') === 'close') await db.ticket.update({ where: { id: k.id }, data: { status: 'CLOSED' } });
  else {
    const body = text(fd, 'body', { min: 2, max: 4000, ar: 'الرد', en: 'Reply' });
    await db.ticketMessage.create({ data: { ticketId: k.id, staff: true, body } });
    await db.ticket.update({ where: { id: k.id }, data: { status: 'ANSWERED' } });
    if (k.userId) await notify(k.userId, { type: 'ticket', ar: `رد جديد على تذكرتك رقم ${k.number}`, en: `New reply on ticket #${k.number}`, href: `/account/tickets/${k.id}`, email: true });
    else if (!(await sendEmail(k.email, `رد على رسالتك رقم ${k.number}`, body))) { await audit(me, 'ticket.reply', String(k.number)); revalidatePath(`/admin/tickets/${k.id}`); return { error: t('حُفظ الرد لكنه لم يُرسل: خدمة البريد غير مفعّلة، وصاحب الرسالة ليس لديه حساب.', 'Reply saved but not sent: email is not set up and the sender has no account.') }; }
  }
  await audit(me, `ticket.${id(fd, 'op') || 'reply'}`, String(k.number));
  revalidatePath(`/admin/tickets/${k.id}`);
  return { ok: t('تم', 'Done') };
});
export const savePlan = action(async (fd, t) => {
  const me = await requirePerm('settings');
  const pct = id(fd, 'commission').trim();
  const bps = pct ? Math.round(Number(pct) * 100) : null;
  if (bps != null && !(bps >= 0 && bps <= 5000)) fail('العمولة بين 0 و50%', 'Commission must be 0 to 50%', 'commission');
  await db.plan.update({ where: { id: id(fd) }, data: { nameAr: text(fd, 'nameAr', { min: 2, max: 40, ar: 'الاسم', en: 'Name' }), nameEn: text(fd, 'nameEn', { min: 2, max: 40, ar: 'الاسم بالإنجليزية', en: 'English name' }), descriptionAr: text(fd, 'descriptionAr', { max: 200, ar: 'الوصف', en: 'Description' }), descriptionEn: text(fd, 'descriptionEn', { max: 200, ar: 'الوصف', en: 'Description' }), price: money(fd, 'price', 'السعر', 'Price'), maxProducts: optInt(fd, 'maxProducts', 1, 100000, 'عدد المنتجات', 'Products'), commissionBps: bps, advancedReports: bool(fd, 'advancedReports'), marketingTools: bool(fd, 'marketingTools'), promoted: bool(fd, 'promoted'), active: bool(fd, 'active') } });
  await audit(me, 'plan.update', id(fd));
  revalidatePath('/admin/plans');
  return { ok: t('حُفظت الباقة', 'Plan saved') };
});
export const savePage = action(async (fd, t) => {
  const me = await requirePerm('content');
  const slug = id(fd);
  await db.page.update({ where: { slug }, data: { titleAr: text(fd, 'titleAr', { min: 2, max: 100, ar: 'العنوان', en: 'Title' }), titleEn: text(fd, 'titleEn', { min: 2, max: 100, ar: 'العنوان بالإنجليزية', en: 'English title' }), bodyAr: text(fd, 'bodyAr', { min: 10, max: 40000, ar: 'النص', en: 'Body' }), bodyEn: text(fd, 'bodyEn', { min: 10, max: 40000, ar: 'النص بالإنجليزية', en: 'English body' }) } });
  await audit(me, 'page.update', slug);
  revalidatePath(`/page/${slug}`);
  return { ok: t('نُشرت الصفحة', 'Page published') };
});
export const saveSettings = action(async (fd, t) => {
  const me = await requirePerm('settings');
  const pct = (k: string, ar: string, en: string, max: number) => { const n = Math.round(Number(id(fd, k)) * 100); if (!(n >= 0 && n <= max * 100)) fail(`${ar}: بين 0 و${max}%`, `${en}: 0 to ${max}%`, k); return n; };
  const hex = (k: string) => { const v = id(fd, k); if (!/^#[0-9a-f]{6}$/i.test(v)) fail('لون غير صحيح', 'Invalid colour', k); return v; };
  const str = (k: string, max = 160) => text(fd, k, { max, ar: k, en: k });
  const logo = id(fd, 'logoFileId');
  const cur = await getSettings();
  const next: typeof defaults = {
    ...cur, nameAr: str('nameAr', 30) || defaults.nameAr, nameEn: str('nameEn', 30) || defaults.nameEn, taglineAr: str('taglineAr'), taglineEn: str('taglineEn'), primary: hex('primary'), ink: hex('ink'),
    logoFileId: bool(fd, 'clearLogo') ? '' : logo && (await ownReadyFile(logo, me.id, 'SITE_IMAGE')) ? logo : cur.logoFileId,
    commissionBps: pct('commission', 'العمولة', 'Commission', 50), payoutHoldDays: int(fd, 'payoutHoldDays', 0, 90, 'مدة الحجز', 'Hold days'), minWithdrawal: money(fd, 'minWithdrawal', 'أقل سحب', 'Minimum withdrawal'),
    vatEnabled: bool(fd, 'vatEnabled'), vatBps: pct('vat', 'الضريبة', 'VAT', 30), vatNumber: str('vatNumber', 20), crNumber: str('crNumber', 20), legalName: str('legalName'), address: str('address', 250),
    supportEmail: id(fd, 'supportEmail') ? email(fd, 'supportEmail') : '', x: str('x', 40), instagram: str('instagram', 40), tiktok: str('tiktok', 40), youtube: str('youtube', 40),
    freePlanMaxProducts: int(fd, 'freePlanMaxProducts', 1, 1000, 'منتجات الباقة المجانية', 'Free plan products'), referralReward: money(fd, 'referralReward', 'مكافأة الإحالة', 'Referral reward'), emailNotifications: bool(fd, 'emailNotifications'), maintenance: bool(fd, 'maintenance'),
  };
  if (next.vatEnabled && !/^3\d{13}3$/.test(next.vatNumber)) fail('أدخل رقمًا ضريبيًا صحيحًا من 15 رقمًا قبل تفعيل الضريبة', 'Enter a valid 15 digit VAT number before turning VAT on', 'vatNumber');
  const changed = (Object.keys(defaults) as (keyof typeof defaults)[]).filter((k) => cur[k] !== next[k]);
  await db.$transaction(changed.map((key) => db.setting.upsert({ where: { key }, create: { key, value: next[key] as Prisma.InputJsonValue }, update: { value: next[key] as Prisma.InputJsonValue } })));
  await audit(me, 'settings.update', undefined, Object.fromEntries(changed.map((k) => [k, { from: cur[k], to: next[k] }])));
  revalidatePath('/', 'layout');
  return { ok: t('حُفظت الإعدادات', 'Settings saved') };
});
export const purge = action(async (fd) => {
  const me = await requirePerm('settings');
  if (id(fd, 'confirm').trim() !== 'حذف' && id(fd, 'confirm').trim().toLowerCase() !== 'delete') fail('اكتب كلمة «حذف» للتأكيد', 'Type "delete" to confirm', 'confirm');
  await purgeDemo();
  await audit(me, 'demo.purge');
  revalidatePath('/', 'layout');
  redirect('/admin?purged=1');
});

/** الفاحص التلقائي */
export const runScan = action(async (_fd, t) => {
  await requirePerm('settings');
  const r = await scan();
  const n = await db.issue.count({ where: { status: 'OPEN' } });
  revalidatePath('/admin', 'layout');
  return { ok: t(`اكتمل الفحص: ${r.pages} صفحة، والمشاكل المفتوحة ${n}`, `Check complete: ${r.pages} pages, ${n} open issues`) };
});
export const issueOp = action(async (fd, t) => {
  const me = await requirePerm('settings');
  const status = (['OPEN', 'FIXED', 'IGNORED'] as const).find((x) => x === id(fd, 'op'));
  if (!status) fail('عملية غير معروفة', 'Unknown operation');
  const x = await db.issue.update({ where: { id: id(fd) }, data: { status, resolvedAt: status === 'FIXED' ? new Date() : null } });
  await audit(me, `issue.${status!.toLowerCase()}`, x.titleAr);
  revalidatePath('/admin', 'layout');
  return { ok: t('تم', 'Done') };
});

/** بائع بوابته الخاصة سدّد ما عليه من عمولة */
export const settleDues = action(async (fd, t) => {
  const me = await requirePerm('finance'); const s = await db.store.findUniqueOrThrow({ where: { id: id(fd) } });
  const amount = money(fd, 'amount', 'المبلغ', 'Amount'), { dues } = await walletOf(s.id);
  if (amount <= 0 || amount > dues) fail(`المبلغ بين 1 هللة و${sar(dues, 'ar')}`, `Enter up to ${sar(dues, 'en')}`, 'amount');
  await db.ledgerEntry.create({ data: { storeId: s.id, type: 'ADJUSTMENT', amount, availableAt: new Date(), note: 'سداد عمولة زَبون' } });
  await audit(me, 'store.dues_settled', s.slug, { amount });
  await notify(s.ownerId, { type: 'finance', ar: `سُجّل سداد عمولة ${sar(amount, 'ar')}`, en: `Fee payment of ${sar(amount, 'en')} recorded`, href: '/seller/wallet' });
  revalidatePath('/admin/sellers');
  return { ok: t('سُجّل السداد', 'Payment recorded') };
});
