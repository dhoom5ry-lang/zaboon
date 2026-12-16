import crypto from 'node:crypto';
import pg from 'pg';
import { db } from '@/lib/db';
import { encrypt, hashPassword, hmac, randomToken } from '@/lib/crypto';
import { normalize, slugify } from '@/lib/format';
import { BANNERS, CATS, PAGES, PLANS, SECTIONS } from './content';
import { BUYERS, PRODUCTS, REVIEWS, STORES } from './demo-data';

const ref = () => randomToken(6).replace(/[-_]/g, 'x').toUpperCase();

async function base() {
  if (!(await db.category.count())) {
    await db.$transaction(async (db) => { for (const [i, [slug, nameAr, nameEn, descriptionAr, descriptionEn, icon, cover, kids]] of CATS.entries()) {
      const c = await db.category.create({ data: { slug, nameAr, nameEn, descriptionAr, descriptionEn, icon, cover, position: i } });
      for (const [k, [s, a, e]] of kids.entries()) await db.category.create({ data: { slug: s, nameAr: a, nameEn: e, icon, cover: s === 'icons' ? 'graphic' : cover, parentId: c.id, position: i * 10 + k } });
    } }, { timeout: 60_000 });
  }
  if (!(await db.plan.count())) await db.plan.createMany({ data: PLANS });
  if (!(await db.homeSection.count())) { await db.homeSection.createMany({ data: SECTIONS.map(([type, titleAr, titleEn, subtitleAr, subtitleEn], position) => ({ type, titleAr, titleEn, subtitleAr, subtitleEn, position })) }); await db.banner.createMany({ data: BANNERS }); }
  for (const [slug, titleAr, titleEn, bodyAr, bodyEn] of PAGES) await db.page.upsert({ where: { slug }, create: { slug, titleAr, titleEn, bodyAr, bodyEn }, update: {} });
  const email = process.env.ADMIN_EMAIL?.toLowerCase(), pw = process.env.ADMIN_PASSWORD;
  if (email && pw && !(await db.user.count({ where: { role: 'ADMIN' } }))) {
    if (pw.length < 10) throw new Error('ADMIN_PASSWORD يجب أن يكون 10 أحرف على الأقل');
    await db.user.upsert({ where: { email }, create: { email, name: 'مدير زَبون', passwordHash: await hashPassword(pw), role: 'ADMIN', emailVerifiedAt: new Date(), referralCode: ref() }, update: { role: 'ADMIN' } });
    console.log('admin ready:', email);
  }
}

/** ملف ZIP صغير صالح (تخزين دون ضغط) يوضّح أنه ملف عرض */
function zip(name: string, text: string) {
  const n = Buffer.from(name), d = Buffer.from(text);
  let crc = ~0; for (const b of d) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } crc = ~crc >>> 0;
  const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28);
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + n.length, 12); e.writeUInt32LE(30 + n.length + d.length, 16);
  return Buffer.concat([h, n, d, c, n, e]);
}

async function demo() {
  if (process.env.SEED_DEMO !== 'true' || (await db.setting.findUnique({ where: { key: 'demoSeeded' } }))) return;
  await db.setting.create({ data: { key: 'demoSeeded', value: 'started' } }); // لا تُعاد المحاولة إن انقطعت، فلا يتعطل الإقلاع
  let x = 42; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const day = 864e5, now = Date.now();
  const pw = await hashPassword(process.env.DEMO_PASSWORD || randomToken());
  const cats = await db.category.findMany();
  const stores = new Map<string, { id: string; name: string }>();
  const owners: string[] = [];
  for (const [i, [name, slug, description, accent, verified, featured]] of STORES.entries()) {
    const u = await db.user.create({ data: { email: `seller${i + 1}@demo.zaboon.test`, name: `صاحب ${name}`, passwordHash: pw, referralCode: ref(), isDemo: true, createdAt: new Date(now - (200 - i * 12) * day) } });
    const s = await db.store.create({ data: { ownerId: u.id, slug, name, description, accent, status: 'APPROVED', legalName: name, phone: '0500000000', ibanEncrypted: encrypt('SA0380000000608010167519'), ibanLast4: '7519', ibanName: name, termsAcceptedAt: new Date(), approvedAt: new Date(now - (190 - i * 12) * day), createdAt: new Date(now - (195 - i * 12) * day), verifiedAt: verified ? new Date() : null, featured, isDemo: true } });
    stores.set(slug, { id: s.id, name }); owners.push(u.id);
  }
  const buyers = [];
  for (const [i, name] of BUYERS.entries()) buyers.push(await db.user.create({ data: { email: `buyer${i + 1}@demo.zaboon.test`, name, passwordHash: pw, referralCode: ref(), isDemo: true, createdAt: new Date(now - Math.floor(60 + rnd() * 60) * day) } }));

  const made = new Map<string, { code: boolean; id: string; storeId: string; price: number; title: string; license: string; pop: number }>();
  for (const [i, p] of PRODUCTS.entries()) {
    const cat = cats.find((c) => c.slug === p.c)!, st = stores.get(p.s)!, owner = owners[[...stores.keys()].indexOf(p.s)];
    const parent = cats.find((c) => c.id === cat.parentId);
    const at = new Date(now - Math.floor(2 + ((i * 37) % 80)) * day);
    const price = p.p * 100, salePrice = p.o ? p.o * 100 : null;
    const r = await db.product.create({ data: {
      slug: slugify(p.t), storeId: st.id, categoryId: cat.id, kind: p.b ? 'BUNDLE' : 'SINGLE', delivery: p.code ? 'CODE' : 'FILE', status: 'APPROVED', title: p.t, titleEn: p.e, summary: p.m,
      description: `${p.m}\n\nصُمم هذا المنتج ليعمل معك من أول فتح: الملفات مسمّاة بوضوح، ومعها تعليمات قصيرة تشرح أين تبدأ وما الذي تستطيع تغييره.\n\nيعمل مع: ${p.w.join('، ')}. إن واجهت مشكلة في فتح الملفات فراسلنا وسنساعدك.`,
      includes: p.i, requirements: `تحتاج إلى ${p.w.join(' أو ')}. لا يشمل السعر اشتراك البرنامج.`, software: p.w, license: p.l, audiences: p.a, fileTypes: p.f, price, salePrice, saleEndsAt: p.d ? new Date(now + p.d * day + 5 * 3600e3) : null,
      downloadLimit: p.c === 'courses' ? 10 : null, includeUpdates: p.l !== 'personal' || price === 0, version: p.v ? '1.2' : '1.0', coverStyle: p.k, editorsPick: !!p.pick, featured: i % 3 === 0, isDemo: true, createdAt: at, publishedAt: at,
      searchText: normalize([p.t, p.e, st.name, cat.nameAr, cat.nameEn, parent?.nameAr, parent?.nameEn, p.m, ...p.w, ...p.f].filter(Boolean).join(' ')),
      priceHistory: { create: [{ price, createdAt: at }, ...(salePrice != null ? [{ price: salePrice, createdAt: new Date(now - day) }] : [])] },
      ...(p.v ? { updates: { create: [{ version: '1.0', notes: 'الإصدار الأول.', createdAt: at }, { version: '1.2', notes: 'تحسين دعم الجوال وإصلاح اتجاه النص في النماذج.', createdAt: new Date(now - day) }] } } : {}),
    } });
    if (p.code) await db.productCode.createMany({ data: Array.from({ length: p.code + p.pop }, () => `DEMO-${crypto.randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g)!.join('-')}`).map((v) => ({ productId: r.id, valueEncrypted: encrypt(v), valueHash: hmac('product-code', v) })) });
    else if (!p.b) {
      const body = zip('اقرأني.txt', `${p.t}\nهذا ملف عرض من زَبون لتجربة التحميل، وليس المنتج الفعلي.\n`);
      const f = await db.storedFile.create({ data: { ownerId: owner, purpose: 'PRODUCT_FILE', driver: 'db', key: `demo/${randomToken(12)}.zip`, name: `${p.t.split(':')[0]}.zip`, ext: 'zip', size: BigInt(body.length), partSize: 5 * 1024 * 1024, status: 'READY', scan: 'UNSCANNED', parts: { create: { index: 0, size: body.length, data: body } } } });
      await db.productFile.create({ data: { productId: r.id, fileId: f.id, approved: true, createdAt: at } });
    }
    made.set(p.t, { code: !!p.code, id: r.id, storeId: st.id, price: salePrice ?? price, title: p.t, license: p.l, pop: p.pop });
  }
  for (const p of PRODUCTS) if (p.b) await db.bundleItem.createMany({ data: p.b.map((t) => ({ bundleId: made.get(p.t)!.id, productId: made.get(t)!.id })) });

  // عمليات شراء وتقييمات عرض، بنفس بنية الطلب الحقيقي
  const SRC = ['instagram', 'instagram', 'instagram', 'tiktok', 'tiktok', 'google', 'direct', 'direct', 'x', 'whatsapp'];
  let n = 0;
  for (const p of made.values()) {
    const who = [...buyers].sort(() => rnd() - 0.5).slice(0, Math.min(p.pop, buyers.length));
    let sum = 0, cnt = 0;
    for (const b of who) {
      const at = new Date(now - Math.floor(rnd() ** 1.4 * 44 * day) - 3600e3);
      const net = p.price - Math.round(p.price * 0.1);
      const o = await db.order.create({ data: { number: `ZB-DEMO-${String(++n).padStart(4, '0')}`, userId: b.id, idempotencyKey: `demo-${crypto.randomUUID()}`, subtotal: p.price, total: p.price, status: 'PAID', paidAt: at, createdAt: at, consentAt: at, consentText: 'demo', source: pick(SRC), isDemo: true, items: { create: { productId: p.id, storeId: p.storeId, title: p.title, license: p.license, price: p.price, paid: p.price, commissionBps: 1000, commission: p.price - net, sellerNet: net } }, payments: { create: { provider: 'sandbox', status: 'PAID', amount: p.price, paidAt: at, createdAt: at, method: pick(['mada', 'applepay', 'visa']) } } }, include: { items: true } });
      await db.entitlement.create({ data: { userId: b.id, productId: p.id, orderItemId: o.items[0].id, createdAt: at } });
      if (p.code) await db.productCode.updateMany({ where: { id: (await db.productCode.findFirstOrThrow({ where: { productId: p.id, assignedAt: null } })).id }, data: { orderItemId: o.items[0].id, userId: b.id, assignedAt: at, revealedAt: at } });
      if (net) await db.ledgerEntry.create({ data: { storeId: p.storeId, type: 'SALE', amount: net, availableAt: new Date(+at + 7 * day), orderItemId: o.items[0].id, note: p.title, createdAt: at } });
      if (rnd() < 0.42) { const [rating, body] = pick(REVIEWS); sum += rating; cnt++; await db.review.create({ data: { userId: b.id, productId: p.id, rating, body: rnd() < 0.8 ? body : '', isDemo: true, createdAt: new Date(Math.min(+at + 2 * day, now)) } }); }
    }
    const views = p.pop * 3 + Math.floor(rnd() * 20);
    const vd = Array.from({ length: views }, () => { const at = new Date(now - Math.floor(rnd() * 30 * day)); return { productId: p.id, visitor: `demo-${crypto.randomUUID()}`, day: at, createdAt: at }; });
    await db.productView.createMany({ data: vd, skipDuplicates: true });
    await db.storeVisit.createMany({ data: vd.map((v) => ({ storeId: p.storeId, visitor: v.visitor, day: v.day, source: pick(SRC) })), skipDuplicates: true });
    await db.product.update({ where: { id: p.id }, data: { salesCount: who.length, viewsCount: views, ratingAvg: cnt ? sum / cnt : 0, ratingCount: cnt } });
  }
  await db.collection.create({ data: { slug: 'start-your-store', titleAr: 'ابدأ متجرك هذا الأسبوع', titleEn: 'Start your store this week', descriptionAr: 'أدوات تختصر عليك التسعير والتصوير والكتابة والعقود.', descriptionEn: 'Pricing, photography, copy and contracts, sorted.', items: { create: ['دليل التاجر الأول', 'حاسبة تسعير المنتجات والخدمات', 'دورة تصوير المنتجات بالجوال', 'حقيبة التاجر: عقود ونماذج جاهزة', 'قوالب انستقرام للمقاهي', 'إضافة شريط الشحن المجاني'].map((t, position) => ({ productId: made.get(t)!.id, position })) } } });
  await db.coupon.create({ data: { code: 'ZABOON10', type: 'PERCENT', value: 10, minSubtotal: 5000, campaign: 'launch', oncePerUser: true } });
  await db.setting.update({ where: { key: 'demoSeeded' }, data: { value: true } });
  console.log(`demo: ${made.size} products, ${n} orders`);
}

// قفل يمنع نسختين من الخادم من التعبئة في وقت واحد أثناء النشر
const lock = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace('-pooler.', '.') });
await lock.connect();
await lock.query('SELECT pg_advisory_lock(72707370)');
await base();
await demo().catch((e) => console.error('تعذّر إكمال بيانات العرض، والمتجر يعمل دونها:', e.message));
await lock.end();
await db.$disconnect();
