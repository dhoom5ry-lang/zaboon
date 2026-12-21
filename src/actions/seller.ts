'use server';
import { pageImages, readPage } from '@/lib/store-page';
import { ACTIVITIES } from '@/lib/activities';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { action, bool, checkAll, fail, id, int, lines, money, optInt, optMoney, text, when } from '@/lib/form';
import { audit, rateLimit, requireSeller, requireUser } from '@/lib/auth';
import { encrypt, validSaudiIban, verifyPassword } from '@/lib/crypto';
import { ownReadyFile } from '@/lib/storage';
import { notify, notifyMany, notifyStaff } from '@/lib/notify';
import { payForPlan, requestWithdrawal, type BankAccount } from '@/lib/orders';
import { checkMoyasarKey } from '@/lib/payments';
import { BANKS, bankOfIban } from '@/lib/banks';
import { currentPrice, sar, slugify } from '@/lib/format';
import { linkFrom, reserved } from '@/lib/store-link';
import { searchTextOf } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';
import { planOf } from '@/lib/plans';
import { addCodes } from '@/lib/codes';
import type { Prisma, Store } from '@/generated/prisma/client';

async function freeSlug(base: string, model: 'store' | 'product', selfId?: string) {
  const root = slugify(base) || model, store = model === 'store';
  for (let i = 0; ; i++) {
    const s = i ? `${root}-${i + 1}` : root;
    const hit = model === 'store' ? await db.store.findFirst({ where: { OR: [{ slug: s }, { oldSlugs: { has: s } }] } }) : await db.product.findUnique({ where: { slug: s } });
    if ((!hit || hit.id === selfId) && !(store && reserved(s))) return s;
  }
}

export const applySeller = action(async (fd, t) => {
  const u = await requireUser('/seller/apply');
  if (u.store && u.store.status !== 'REJECTED') fail('لديك طلب سابق', 'You already applied');
  const f = {
    name: () => text(fd, 'name', { min: 2, max: 50, ar: 'اسم المتجر', en: 'Store name' }),
    description: () => text(fd, 'description', { max: 600, ar: 'وصف المتجر', en: 'Store description' }),
    legalName: () => text(fd, 'legalName', { min: 4, max: 100, ar: 'الاسم النظامي', en: 'Legal name' }),
    phone: () => { const v = text(fd, 'phone', { min: 9, max: 20, ar: 'الجوال', en: 'Phone' }).replace(/[\s-]/g, ''); return /^5\d{8}$/.test(v) ? `+966${v}` : /^05\d{8}$/.test(v) ? `+966${v.slice(1)}` : v; },
    ibanName: () => text(fd, 'ibanName', { min: 4, max: 100, ar: 'اسم صاحب الحساب', en: 'Account holder' }),
  };
  const entityType = ['individual', 'freelance', 'company'].includes(id(fd, 'entityType')) ? id(fd, 'entityType') : 'individual';
  const registrationNo = text(fd, 'registrationNo', { max: 40, ar: 'رقم السجل أو الوثيقة', en: 'Registration number' });
  const iban = id(fd, 'iban').replace(/\s/g, '').toUpperCase();
  const wanted = slugify(id(fd, 'slug'));
  checkAll(...Object.values(f), () => wanted && reserved(wanted) && linkTaken(), () => entityType === 'individual' || registrationNo.length >= 6 || fail('أدخل رقم السجل التجاري أو وثيقة العمل الحر', 'Enter your commercial registration or freelance document number', 'registrationNo'),
    () => validSaudiIban(iban) || fail('رقم الآيبان غير صحيح. يبدأ بـ SA ويتبعه 22 رقمًا.', 'Invalid IBAN. It starts with SA followed by 22 digits.', 'iban'),
    () => bool(fd, 'terms') || fail('وافق على اتفاقية البائعين للمتابعة', 'Accept the seller agreement to continue', 'terms'));
  const name = f.name(), phone = f.phone();
  const slug = wanted || linkFrom(name) || 'store';
  // من اختار رابطًا بنفسه يُبلَّغ إن كان محجوزًا، ولا نغيّره دون علمه
  if (wanted && (await slugUsed(wanted, u.id))) linkTaken();
  const data = {
    name, slug: await freeSlug(slug, 'store', u.store?.id), entityType, registrationNo: registrationNo || null, phone,
    description: f.description(), legalName: f.legalName(),
    bank: bankOfIban(iban), ibanEncrypted: encrypt(iban), ibanLast4: iban.slice(-4), ibanName: f.ibanName(),
    termsAcceptedAt: new Date(), status: 'PENDING' as const, rejectReason: null,
    activities: fd.getAll('activities').map(String).filter((a) => ACTIVITIES.includes(a)).slice(0, 8),
    socials: { ...(u.store?.socials as Record<string, string> | undefined), ...socialsOf(fd), ...(bool(fd, 'whatsapp') ? { whatsapp: phone.replace(/^\+/, '') } : {}) },
    ...(await lookOf(fd, u.id, u.store?.accent ?? '#B85C38')),
  };
  if (u.store) await db.store.update({ where: { id: u.store.id }, data }); else await db.store.create({ data: { ...data, ownerId: u.id } });
  await notifyStaff(['MODERATOR'], { type: 'seller', ar: `طلب بائع جديد: ${name}`, en: `New seller application: ${name}`, href: '/admin/sellers' });
  revalidatePath('/seller/apply');
  return { go: '/seller/apply?sent=1' };
});

async function checkLimit(store: Store) {
  const plan = await planOf(store), s = await getSettings();
  const max = plan ? (plan.price === 0 ? plan.maxProducts ?? s.freePlanMaxProducts : plan.maxProducts) : s.freePlanMaxProducts;
  if (max != null && (await db.product.count({ where: { storeId: store.id, status: { not: 'DELETED' } } })) >= max) fail(`باقتك تسمح بـ ${max} منتجات. رقِّ باقتك لإضافة المزيد.`, `Your plan allows ${max} products. Upgrade to add more.`);
}
const VIDEO = /^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/|vimeo\.com\/)[\w-]+/;

export const saveProduct = action(async (fd, t) => {
  const { user, store } = await requireSeller();
  const pid = id(fd);
  const old = pid ? await db.product.findFirst({ where: { id: pid, storeId: store.id, status: { not: 'DELETED' } }, include: { bundleItems: true } }) : null;
  if (pid && !old) fail('المنتج غير موجود', 'Product not found');
  if (!old) await checkLimit(store);
  const cat = await db.category.findFirst({ where: { id: id(fd, 'categoryId'), active: true } });
  const kind = id(fd, 'kind') === 'BUNDLE' ? 'BUNDLE' as const : 'SINGLE' as const;
  const delivery = kind === 'SINGLE' && id(fd, 'delivery') === 'CODE' ? 'CODE' as const : 'FILE' as const;
  if (old && old.delivery !== delivery && ((await db.productFile.count({ where: { productId: old.id } })) || (await db.productCode.count({ where: { productId: old.id } })) || old.salesCount)) fail('لا يمكن تغيير طريقة التسليم بعد رفع الملفات أو الأكواد. أنشئ منتجًا جديدًا.', 'Delivery type cannot change once files or codes exist. Create a new product.', 'delivery');
  const f = {
    title: () => text(fd, 'title', { min: 4, max: 90, ar: 'اسم المنتج', en: 'Title' }), titleEn: () => text(fd, 'titleEn', { max: 90, ar: 'الاسم بالإنجليزية', en: 'English title' }) || null,
    summary: () => text(fd, 'summary', { min: 10, max: 180, ar: 'الوصف المختصر', en: 'Short description' }), description: () => text(fd, 'description', { min: 30, max: 8000, ar: 'الوصف التفصيلي', en: 'Description' }),
    price: () => { const v = money(fd, 'price', 'السعر', 'Price'); return v > 0 && v < 500 ? fail('أقل سعر 5 ريالات، أو 0 لمنتج مجاني', 'Minimum price is SAR 5, or 0 for free', 'price') : v; },
    salePrice: () => optMoney(fd, 'salePrice', 'سعر العرض', 'Sale price'),
    requirements: () => text(fd, 'requirements', { max: 1000, ar: 'متطلبات الاستخدام', en: 'Requirements' }), licenseNotes: () => text(fd, 'licenseNotes', { max: 1000, ar: 'تفاصيل الترخيص', en: 'License notes' }),
    downloadLimit: () => optInt(fd, 'downloadLimit', 1, 1000, 'حد التحميل', 'Download limit'),
    videoUrl: () => { const v = text(fd, 'videoUrl', { max: 200, ar: 'رابط الفيديو', en: 'Video link' }); return v && !VIDEO.test(v) ? fail('رابط الفيديو يجب أن يكون من YouTube أو Vimeo', 'Video must be a YouTube or Vimeo link', 'videoUrl') : v; },
  };
  const bundle = kind === 'BUNDLE' ? (await db.product.findMany({ where: { id: { in: fd.getAll('bundle').map(String) }, storeId: store.id, status: 'APPROVED', kind: 'SINGLE', delivery: 'FILE' }, select: { id: true } })).map((b) => b.id) : [];
  checkAll(...Object.values(f), () => cat || fail('اختر التصنيف', 'Choose a category', 'categoryId'), () => kind === 'SINGLE' || bundle.length >= 2 || fail('اختر منتجين على الأقل للباقة', 'Pick at least two products for the bundle', 'bundle'));
  const price = f.price(), salePrice = f.salePrice(), videoUrl = f.videoUrl();
  if (salePrice != null && salePrice >= price) fail('سعر العرض يجب أن يكون أقل من السعر الأساسي', 'Sale price must be below the regular price', 'salePrice');
  const saleStartsAt = salePrice != null ? when(fd, 'saleStartsAt') : null, saleEndsAt = salePrice != null ? when(fd, 'saleEndsAt') : null;
  if (saleStartsAt && saleEndsAt && saleEndsAt <= saleStartsAt) fail('نهاية العرض يجب أن تكون بعد بدايته', 'The sale must end after it starts', 'saleEndsAt');
  const core = {
    delivery,
    title: f.title(), titleEn: f.titleEn(), summary: f.summary(), description: f.description(),
    categoryId: cat!.id, kind, includes: lines(fd, 'includes'), requirements: f.requirements(), software: lines(fd, 'software', 8),
    license: ['personal', 'commercial', 'extended'].includes(id(fd, 'license')) ? id(fd, 'license') : 'personal', licenseNotes: f.licenseNotes(),
    audiences: fd.getAll('audiences').map(String).filter((a) => ['owners', 'designers', 'creators', 'students', 'developers', 'marketers', 'stores'].includes(a)), videoUrl: videoUrl || null,
  };
  const rest = { price, salePrice, saleStartsAt, saleEndsAt, downloadLimit: f.downloadLimit(), includeUpdates: bool(fd, 'includeUpdates'), watermark: bool(fd, 'watermark') };
  const fileTypes = delivery === 'CODE' ? ['CODE'] : (old?.fileTypes ?? []).filter((x) => x !== 'CODE');
  const searchText = searchTextOf({ ...core, fileTypes }, store.name, cat!);
  const changed = !!old && (['title', 'summary', 'description', 'categoryId', 'license', 'videoUrl'] as const).some((k) => old[k] !== core[k]);
  const before = old ? currentPrice(old).price : null;
  const p = old
    ? await db.product.update({ where: { id: old.id }, data: { ...core, ...rest, searchText, fileTypes, ...(changed && old.status === 'APPROVED' ? { pendingChanges: true } : {}) } })
    : await db.product.create({ data: { ...core, ...rest, searchText, fileTypes, storeId: store.id, slug: await freeSlug(core.title, 'product') } });
  await db.bundleItem.deleteMany({ where: { bundleId: p.id } });
  if (bundle.length) await db.bundleItem.createMany({ data: bundle.map((productId) => ({ bundleId: p.id, productId })) });
  const after = currentPrice(p).price;
  if (before !== after) await db.priceHistory.create({ data: { productId: p.id, price: after } });
  if (before != null && after < before && p.status === 'APPROVED') {
    const fans = await db.favorite.findMany({ where: { productId: p.id, userId: { not: user.id } }, select: { userId: true } });
    await notifyMany(fans.map((f) => f.userId), { type: 'price', ar: `انخفض سعر «${p.title}» إلى ${sar(after, 'ar')}`, en: `"${p.title}" dropped to ${sar(after, 'en')}`, href: `/product/${p.slug}` });
  }
  if (changed && old?.status === 'APPROVED') await notifyStaff(['MODERATOR'], { type: 'product', ar: `تعديل على منتج منشور: ${p.title}`, en: `Published product edited: ${p.title}`, href: '/admin/products?tab=review' });
  revalidatePath('/seller/products');
  if (!old) redirect(`/seller/products/${p.id}?new=1`);
  revalidatePath(`/seller/products/${p.id}`);
  return { ok: t('حُفظ المنتج', 'Product saved') };
});

const mine = async (pid: string) => {
  const { user, store } = await requireSeller();
  const p = await db.product.findFirst({ where: { id: pid, storeId: store.id, status: { not: 'DELETED' } }, include: { files: { include: { file: true } }, images: true, bundleItems: true } });
  if (!p) fail('المنتج غير موجود', 'Product not found');
  return { user, store, p: p! };
};
export async function attachImage(productId: string, fileId: string) {
  const { user, p } = await mine(productId);
  if (p.images.length >= 8 || !(await ownReadyFile(fileId, user.id, 'PRODUCT_IMAGE'))) return false;
  await db.productImage.create({ data: { productId: p.id, fileId, position: p.images.length } });
  if (p.status === 'APPROVED') await db.product.update({ where: { id: p.id }, data: { pendingChanges: true } });
  revalidatePath(`/seller/products/${p.id}`);
  return true;
}
export const removeImage = action(async (fd) => {
  const { p } = await mine(id(fd));
  await db.productImage.deleteMany({ where: { id: id(fd, 'image'), productId: p.id } });
  revalidatePath(`/seller/products/${p.id}`);
});
export const coverImage = action(async (fd) => {
  const { p } = await mine(id(fd));
  await db.productImage.updateMany({ where: { productId: p.id }, data: { position: { increment: 1 } } });
  await db.productImage.updateMany({ where: { id: id(fd, 'image'), productId: p.id }, data: { position: 0 } });
  revalidatePath(`/seller/products/${p.id}`);
});
async function refreshTypes(productId: string) {
  const fs = await db.productFile.findMany({ where: { productId, archived: false }, include: { file: true } });
  await db.product.update({ where: { id: productId }, data: { fileTypes: [...new Set(fs.map((f) => f.file.ext.toUpperCase()))] } });
}
export async function attachFile(productId: string, fileId: string) {
  const { user, p } = await mine(productId);
  if (p.files.length >= 40 || !(await ownReadyFile(fileId, user.id, 'PRODUCT_FILE'))) return false;
  await db.productFile.create({ data: { productId: p.id, fileId } });
  await refreshTypes(p.id);
  if (p.status === 'APPROVED') {
    await db.product.update({ where: { id: p.id }, data: { pendingChanges: true } });
    await notifyStaff(['MODERATOR'], { type: 'product', ar: `ملف جديد ينتظر المراجعة: ${p.title}`, en: `New file awaiting review: ${p.title}`, href: '/admin/products?tab=review' });
  }
  revalidatePath(`/seller/products/${p.id}`);
  return true;
}
export const removeFile = action(async (fd, t) => {
  const { p } = await mine(id(fd));
  const f = p.files.find((x) => x.id === id(fd, 'file'));
  if (!f) fail('الملف غير موجود', 'File not found');
  if (p.status === 'APPROVED' && f!.approved && p.files.filter((x) => x.approved && !x.archived).length <= 1) fail('لا يمكن إزالة آخر ملف من منتج منشور. ارفع البديل أولًا وانتظر الموافقة عليه.', 'You cannot remove the last file of a published product. Upload its replacement first.');
  // لا نحذف ملفًا اشتراه أحد: يُؤرشف ويبقى لمن اشترى نسخته
  const sold = await db.entitlement.count({ where: { productId: p.id } });
  if (sold) await db.productFile.update({ where: { id: f!.id }, data: { archived: true } }); else await db.productFile.delete({ where: { id: f!.id } });
  await refreshTypes(p.id);
  revalidatePath(`/seller/products/${p.id}`);
  return { ok: sold ? t('أُرشف الملف، ويبقى متاحًا لمن اشترى نسخته', 'File archived. Earlier buyers of that version keep it') : t('حُذف الملف', 'File removed') };
});
export const pasteCodes = action(async (fd, t) => {
  const { p } = await mine(id(fd));
  if (p.delivery !== 'CODE') fail('هذا المنتج يُسلَّم كملف', 'This product is delivered as a file');
  const raw = String(fd.get('codes') ?? '');
  if (raw.length > 1_000_000) fail('النص طويل جدًا. أضف الأكواد على دفعات.', 'Too much text. Add codes in batches.', 'codes');
  const values = raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (!values.length) fail('الصق كودًا واحدًا على الأقل، كل كود في سطر', 'Paste at least one code, one per line', 'codes');
  if (values.length > 5000) fail('الحد 5000 كود في المرة الواحدة', 'At most 5000 codes at a time', 'codes');
  if (values.some((v) => v.length > 300)) fail('أحد الأسطر أطول من 300 حرف. تأكد أن كل كود في سطر.', 'A line is over 300 characters. Put one code per line.', 'codes');
  const r = await addCodes(p, values);
  revalidatePath(`/seller/products/${p.id}`);
  return { ok: [t(`أُضيف ${r.added} كود`, `${r.added} codes added`), r.skipped ? t(`وتُجوهل ${r.skipped} مكرر`, `${r.skipped} duplicates skipped`) : '', r.delivered ? t(`وسُلّم ${r.delivered} لزبائن ينتظرون`, `${r.delivered} delivered to waiting buyers`) : ''].filter(Boolean).join('، ') };
});
export const clearCodes = action(async (fd, t) => {
  const { p } = await mine(id(fd));
  const r = await db.productCode.deleteMany({ where: { productId: p.id, assignedAt: null, OR: [{ reservedUntil: null }, { reservedUntil: { lt: new Date() } }] } });
  revalidatePath(`/seller/products/${p.id}`);
  return { ok: t(`حُذف ${r.count} كود غير مباع`, `${r.count} unsold codes removed`) };
});
export const productState = action(async (fd, t) => {
  const { p, store } = await mine(id(fd));
  const to = id(fd, 'to');
  if (to === 'submit') {
    if (!['DRAFT', 'REJECTED'].includes(p.status)) fail('المنتج أُرسل من قبل', 'Already submitted');
    if (p.delivery === 'CODE') { if (!(await db.productCode.count({ where: { productId: p.id, assignedAt: null } }))) fail('أضف كودًا واحدًا على الأقل قبل الإرسال', 'Add at least one code first'); }
    else if (p.kind === 'SINGLE' && !p.files.some((f) => f.file.status === 'READY' && !f.archived)) fail('ارفع ملفًا رقميًا واحدًا على الأقل قبل الإرسال', 'Upload at least one digital file first');
    await db.product.update({ where: { id: p.id }, data: { status: 'PENDING', rejectReason: null } });
    await notifyStaff(['MODERATOR'], { type: 'product', ar: `منتج ينتظر المراجعة: ${p.title}`, en: `Product awaiting review: ${p.title}`, href: '/admin/products?tab=review' });
  } else if (to === 'pause' && p.status === 'APPROVED') await db.product.update({ where: { id: p.id }, data: { status: 'PAUSED' } });
  else if (to === 'resume' && p.status === 'PAUSED') await db.product.update({ where: { id: p.id }, data: { status: 'APPROVED' } });
  else if (to === 'feature') await db.product.update({ where: { id: p.id }, data: { featured: !p.featured } });
  else if (to === 'delete') { await db.product.update({ where: { id: p.id }, data: { status: 'DELETED' } }); await audit({ id: store.ownerId, email: store.name }, 'product.delete', p.id); revalidatePath('/seller/products'); redirect('/seller/products'); }
  else fail('لا يمكن تنفيذ ذلك على حالة المنتج الحالية', 'Not possible in the current state');
  revalidatePath('/seller/products'); revalidatePath(`/seller/products/${p.id}`);
  return { ok: to === 'submit' ? t('أُرسل المنتج للمراجعة', 'Sent for review') : t('حُدّثت حالة المنتج', 'Product updated') };
});
export const orderProducts = action(async (fd, t) => {
  const { store } = await requireSeller();
  for (const [k, v] of fd.entries()) if (k.startsWith('pos:')) await db.product.updateMany({ where: { id: k.slice(4), storeId: store.id }, data: { position: Math.max(0, Math.min(999, Number(v) || 0)) } });
  revalidatePath('/seller/products');
  return { ok: t('حُفظ الترتيب', 'Order saved') };
});
export const publishUpdate = action(async (fd, t) => {
  const { p } = await mine(id(fd));
  if (p.status !== 'APPROVED') fail('انشر التحديثات بعد الموافقة على المنتج', 'Publish updates once the product is approved');
  if (p.files.some((f) => !f.approved && !f.archived)) fail('لديك ملفات تنتظر موافقة الإدارة. انشر التحديث بعدها.', 'Some files await approval. Publish the update after that.');
  const version = text(fd, 'version', { min: 1, max: 20, ar: 'رقم الإصدار', en: 'Version' }), notes = text(fd, 'notes', { min: 5, max: 2000, ar: 'ما الجديد', en: 'Notes' });
  await db.product.update({ where: { id: p.id }, data: { version, updates: { create: { version, notes } } } });
  if (p.includeUpdates) {
    const owners = await db.entitlement.findMany({ where: { productId: p.id, revokedAt: null }, distinct: ['userId'], select: { userId: true } });
    await notifyMany(owners.map((o) => o.userId), { type: 'update', ar: `إصدار جديد ${version} من «${p.title}» في مكتبتك`, en: `Version ${version} of "${p.title}" is in your library`, href: '/account/library' });
  }
  revalidatePath(`/seller/products/${p.id}`);
  return { ok: t('نُشر التحديث وأُشعر المشترون', 'Update published and buyers notified') };
});

const storeName = (fd: FormData) => text(fd, 'name', { min: 2, max: 50, ar: 'اسم المتجر', en: 'Store name' });
function socialsOf(fd: FormData) {
  const out: Record<string, string> = {};
  for (const k of ['x', 'instagram', 'tiktok', 'youtube', 'behance']) {
    const v = id(fd, k).trim().replace(/^@/, '');
    if (v) { if (!/^[\w.-]{2,40}$/.test(v)) fail(`${k}: اكتب اسم الحساب فقط دون رابط`, `${k}: enter the handle only`, k); out[k] = v; }
  }
  return out;
}
async function lookOf(fd: FormData, userId: string, accent0: string) {
  const accent = id(fd, 'accent');
  const img = async (k: string) => { const v = id(fd, k); return v && (await ownReadyFile(v, userId, 'STORE_IMAGE')) ? v : undefined; };
  return { accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : accent0, logoFileId: await img('logoFileId'), coverFileId: await img('coverFileId') };
}
const linkTaken = (): never => fail('رابط المتجر محجوز أو قصير. جرّب اسمًا آخر', 'That store link is taken or too short. Try another', 'slug');
/** محجوز لمتجر آخر الآن، أو كان رابطه القديم الذي ما زال ينقل إليه */
const slugUsed = async (slug: string, userId: string) => (await db.store.count({ where: { ownerId: { not: userId }, OR: [{ slug }, { oldSlugs: { has: slug } }] } })) > 0;

export const saveStore = action(async (fd, t) => {
  const { user, store } = await requireSeller();
  const data = { name: storeName(fd), description: text(fd, 'description', { max: 600, ar: 'الوصف', en: 'Description' }), socials: socialsOf(fd), ...(await lookOf(fd, user.id, store.accent)) };
  await db.store.update({ where: { id: store.id }, data });
  revalidatePath(`/${store.slug}`); revalidatePath('/seller/store');
  return { ok: t('حُفظت بيانات المتجر', 'Store saved') };
});

/** من يملك جلسة مفتوحة فقط لا يكفي ليحوّل أرباح المتجر إلى حساب آخر */
async function confirmPassword(fd: FormData, user: { id: string; passwordHash: string }) {
  if (!(await rateLimit(`iban:${user.id}`, 5, 900))) fail('محاولات كثيرة. انتظر ربع ساعة.', 'Too many attempts. Wait 15 minutes.', 'password');
  if (!(await verifyPassword(id(fd, 'password'), user.passwordHash))) fail('كلمة المرور غير صحيحة', 'Wrong password', 'password');
}
/** حساب بنكي جديد من النموذج، أو null إن تركه البائع فارغًا ليستخدم المحفوظ */
async function bankFrom(fd: FormData, user: { id: string; passwordHash: string }, store: Store): Promise<BankAccount | null> {
  const iban = id(fd, 'iban').replace(/\s/g, '').toUpperCase(), bank = id(fd, 'bank');
  if (!iban && !bank && !id(fd, 'ibanName').trim()) return null;
  checkAll(() => bank in BANKS || fail('اختر البنك', 'Choose a bank', 'bank'), () => text(fd, 'ibanName', { min: 4, max: 100, ar: 'اسم صاحب الحساب', en: 'Account holder' }),
    () => validSaudiIban(iban) || fail('رقم الآيبان غير صحيح. يبدأ بـ SA ويتبعه 22 رقمًا.', 'Invalid IBAN. It starts with SA followed by 22 digits.', 'iban'));
  const real = bankOfIban(iban);
  if (real !== bank && real !== 'other') fail(`هذا الآيبان يتبع ${BANKS[real].ar}. صحّح البنك أو الرقم`, `This IBAN belongs to ${BANKS[real].en}. Correct the bank or the number`, 'bank');
  await confirmPassword(fd, user);
  return { bank, ibanEncrypted: encrypt(iban), ibanLast4: iban.slice(-4), ibanName: id(fd, 'ibanName').trim() };
}
async function bankChanged(user: { id: string; email: string }, store: Store, to: BankAccount) {
  await audit(user, 'store.iban_changed', store.slug, { last4: to.ibanLast4 });
  await notify(user.id, { type: 'finance', ar: `تغيّر الحساب البنكي لمتجرك إلى المنتهي بـ ${to.ibanLast4}. إن لم تكن أنت فتواصل معنا فورًا`, en: `Your payout account now ends in ${to.ibanLast4}. If this was not you, contact us now`, href: '/seller/setup/payout', email: true });
}

/** يحفظ خطوة واحدة من تجهيز المتجر ويعلّمها مكتملة */
export const saveSetup = action(async (fd) => {
  const { user, store } = await requireSeller(); const step = id(fd, 'step'); let data: Prisma.StoreUpdateInput = {};
  if (step === 'look') data = await lookOf(fd, user.id, store.accent);
  else if (step === 'about') {
    const f = { name: () => storeName(fd), description: () => text(fd, 'description', { min: 20, max: 600, ar: 'وصف المتجر', en: 'Description' }), socials: () => socialsOf(fd) };
    checkAll(...Object.values(f)); data = { name: f.name(), description: f.description(), socials: f.socials() };
  } else if (step === 'link') {
    const slug = slugify(id(fd, 'slug'));
    if (slug !== store.slug) {
      if (reserved(slug) || (await slugUsed(slug, user.id))) linkTaken();
      data = { slug, oldSlugs: [...new Set([...store.oldSlugs, store.slug])].filter((x) => x !== slug).slice(-10) };
    }
  } else if (step === 'payout') {
    const to = await bankFrom(fd, user, store);
    if (to) { data = to; await bankChanged(user, store, to); }
  } else if (step === 'gateway') {
    const pk = id(fd, 'pk').trim(), sk = id(fd, 'sk').trim();
    if (id(fd, 'mode') !== 'own') data = { payEnabled: false };
    else if (!pk && !sk && store.paySecretEncrypted) data = { payEnabled: true };
    else {
      checkAll(() => /^pk_(test|live)_\w{8,}$/.test(pk) || fail('المفتاح العام يبدأ بـ pk_live_ أو pk_test_', 'The publishable key starts with pk_live_ or pk_test_', 'pk'), () => /^sk_(test|live)_\w{8,}$/.test(sk) || fail('المفتاح السري يبدأ بـ sk_live_ أو sk_test_', 'The secret key starts with sk_live_ or sk_test_', 'sk'));
      if (pk.slice(3, 7) !== sk.slice(3, 7)) fail('أحد المفتاحين تجريبي والآخر حقيقي. انسخهما من القسم نفسه', 'One key is test and the other is live. Copy both from the same section', 'sk');
      await confirmPassword(fd, user);
      const r = await checkMoyasarKey(sk);
      if (r === 'wrong') fail('ميسر رفض المفتاح السري. انسخه مرة أخرى من لوحة ميسر', 'Moyasar rejected the secret key. Copy it again from the dashboard', 'sk');
      if (r === 'down') fail('ميسر لا يستجيب الآن، فلم نقدر نتأكد من المفتاح. جرّب بعد دقائق', 'Moyasar is not responding, so the key could not be checked. Try again shortly', 'sk');
      const payLive = sk.startsWith('sk_live_');
      data = { payEnabled: true, payLive, payPublic: pk, paySecretEncrypted: encrypt(sk) };
      await audit(user, 'store.gateway_changed', store.slug, { live: payLive, key: pk.slice(-4) });
      await notify(user.id, { type: 'finance', ar: 'تغيّرت مفاتيح بوابة الدفع لمتجرك. إن لم تكن أنت فتواصل معنا فورًا', en: 'Your store payment keys changed. If this was not you, contact us now', href: '/seller/setup/gateway', email: true });
    }
  } else if (step !== 'share') fail('خطوة غير معروفة', 'Unknown step');
  const was = store.slug;
  try { await db.store.update({ where: { id: store.id }, data: { ...data, setup: { ...(store.setup as object), [step]: true } } }); } catch (e) { if ((e as { code?: string }).code === 'P2002') linkTaken(); throw e; }
  revalidatePath(`/${was}`); revalidatePath('/seller', 'layout');
  return { go: `/seller/setup?done=${step}` };
});
export const saveCoupon = action(async (fd, t) => {
  const { store } = await requireSeller();
  if (!(await planOf(store))?.marketingTools) fail('الكوبونات متاحة في الباقة الاحترافية والمميزة', 'Coupons are part of the Pro and Premium plans');
  const code = text(fd, 'code', { min: 3, max: 24, ar: 'رمز الكوبون', en: 'Code' }).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) fail('رمز الكوبون: أحرف إنجليزية وأرقام فقط', 'Code: letters and digits only', 'code');
  if (await db.coupon.findUnique({ where: { code } })) fail('هذا الرمز مستخدم. اختر رمزًا آخر.', 'That code is taken', 'code');
  const percent = id(fd, 'type') !== 'FIXED';
  const ids = fd.getAll('products').map(String);
  const own = ids.length ? (await db.product.findMany({ where: { id: { in: ids }, storeId: store.id }, select: { id: true } })).map((p) => p.id) : [];
  await db.coupon.create({ data: { code, storeId: store.id, type: percent ? 'PERCENT' : 'FIXED', value: percent ? int(fd, 'value', 1, 100, 'قيمة الخصم', 'Value') : money(fd, 'value', 'قيمة الخصم', 'Value'), minSubtotal: optMoney(fd, 'min', 'الحد الأدنى', 'Minimum') ?? 0, maxUses: optInt(fd, 'maxUses', 1, 100000, 'عدد الاستخدامات', 'Max uses'), oncePerUser: bool(fd, 'once'), startsAt: when(fd, 'startsAt'), endsAt: when(fd, 'endsAt'), campaign: text(fd, 'campaign', { max: 40, ar: 'الحملة', en: 'Campaign' }) || null, productIds: own } });
  revalidatePath('/seller/coupons');
  return { ok: t('أُنشئ الكوبون', 'Coupon created') };
});
export const toggleCoupon = action(async (fd) => {
  const { store } = await requireSeller();
  const c = await db.coupon.findFirst({ where: { id: id(fd), storeId: store.id } });
  if (c) await db.coupon.update({ where: { id: c.id }, data: { active: !c.active } });
  revalidatePath('/seller/coupons');
});
export const withdraw = action(async (fd, t) => {
  const { user, store } = await requireSeller();
  const amount = money(fd, 'amount', 'المبلغ', 'Amount');
  const to = await bankFrom(fd, user, store);
  const r = await requestWithdrawal(store.id, amount, to ?? undefined);
  if ('error' in r) { const s = await getSettings(); if (r.error === 'min') fail(`أقل مبلغ للسحب ${sar(s.minWithdrawal, 'ar')}`, `Minimum withdrawal is ${sar(s.minWithdrawal, 'en')}`, 'amount'); else fail('المبلغ أكبر من رصيدك المتاح للسحب', 'That is more than your available balance', 'amount'); }
  await audit(user, 'withdrawal.request', store.id, { amount });
  if (to) { await db.store.update({ where: { id: store.id }, data: to }); await bankChanged(user, store, to); }
  await notifyStaff(['FINANCE'], { type: 'withdrawal', ar: `طلب سحب ${sar(amount, 'ar')} من ${store.name}`, en: `${store.name} requested ${sar(amount, 'en')}`, href: '/admin/withdrawals' });
  revalidatePath('/seller/wallet');
  return { ok: t('أُرسل طلب السحب', 'Withdrawal requested') };
});
export const buyPlan = action(async (fd) => {
  const { user, store } = await requireSeller();
  redirect(await payForPlan(user, store.id, id(fd)));
});



/** يحفظ تصميم صفحة المتجر من المحرّر: يتحقق أن كل صورة ملك البائع */
export const saveStorePage = action(async (fd, t) => {
  const { user, store } = await requireSeller();
  let raw: unknown = {};
  try { raw = JSON.parse(String(fd.get('page') ?? '{}')); } catch { fail('تعذّر قراءة التصميم. حدّث الصفحة وجرّب مرة ثانية.', 'Could not read the design. Refresh and try again.'); }
  const page = readPage(raw);
  for (const f of pageImages(page)) if (!(await ownReadyFile(f, user.id, 'STORE_IMAGE'))) fail('فيه صورة ما تخص متجرك. ارفعها من جديد.', 'One image does not belong to your store. Upload it again.');
  const cover = id(fd, 'coverFileId');
  const coverOk = cover && (await ownReadyFile(cover, user.id, 'STORE_IMAGE'));
  await db.store.update({ where: { id: store.id }, data: { page: page as object, ...(coverOk ? { coverFileId: cover } : {}) } });
  revalidatePath(`/${store.slug}`); revalidatePath('/seller/store/design');
  return { ok: t('انحفظ تصميم متجرك', 'Your store design is saved') };
});
