import 'server-only';
import { db } from './db';
import { env, integrationStatus } from './env';
import { decrypt, sha256 } from './crypto';
import { notify } from './notify';
import { getSettings } from './settings';
import { NETLIFY } from './host';
import type { IssueSeverity } from '@/generated/prisma/client';

/** زائر الفاحص. صفحات المتجر والمنتج لا تحسب زيارته في الإحصائيات. */
export const BOT_VISITOR = '00000000-0000-4000-8000-000000000000';
type Found = { key: string; sev: IssueSeverity; ar: string; en: string; fixAr: string; fixEn: string; detail?: string; path?: string; href?: string };

/** يحذف البريد والرموز والأرقام الطويلة حتى لا تُحفظ بيانات أحد داخل سجل الأخطاء */
export const scrub = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/[^\s@<>"']+@[^\s@<>"']+\.\w+/g, '[email]').replace(/\?[^\s"')]*/g, '').replace(/\bSA\d{22}\b/gi, '[iban]').replace(/postgres(ql)?:\/\/\S+/gi, '[db]').replace(/\b[\w-]{32,}\b/g, '[token]').replace(/\d{7,}/g, '#');
const cleanPath = (p?: string | null) => (p ? scrub(p.split(/[?#]/)[0]).slice(0, 200) : undefined);

/** يسجّل المشكلة أو يزيد عدّادها. يعيد true إن كانت جديدة أو عادت بعد إصلاحها. */
async function save(source: string, f: Found, bump = true) {
  const old = await db.issue.findUnique({ where: { key: f.key } });
  const data = { severity: f.sev, titleAr: f.ar, titleEn: f.en, fixAr: f.fixAr, fixEn: f.fixEn, detail: (f.detail ?? '').slice(0, 2500), path: f.path ?? null, href: f.href ?? null, lastSeen: new Date() };
  await db.issue.upsert({ where: { key: f.key }, create: { key: f.key, source, ...data }, update: { ...data, ...(bump ? { count: { increment: 1 } } : {}), ...(old?.status === 'FIXED' ? { status: 'OPEN', resolvedAt: null } : {}) } });
  return !old || old.status === 'FIXED';
}
async function alertAdmins(n: number, first: string, firstEn: string) {
  const admins = await db.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
  for (const a of admins) await notify(a.id, { type: 'monitor', ar: n > 1 ? `اكتشف الفاحص ${n} مشاكل مهمة، منها: ${first}` : `اكتشف الفاحص مشكلة: ${first}`, en: n > 1 ? `The checker found ${n} important issues, including: ${firstEn}` : `The checker found an issue: ${firstEn}`, href: '/admin/monitor', email: true });
}

let lastAlert = 0;
/** خطأ حدث فعلًا في الخادم. لا يرمي خطأ أبدًا حتى لا يعطّل العملية الأصلية. */
export async function recordError(e: unknown, where?: string | null) {
  try {
    const err = e instanceof Error ? e : new Error(String(e));
    const path = cleanPath(where), msg = scrub(err.message).trim().slice(-600) || err.name, stack = scrub(err.stack ?? '').slice(0, 1600);
    const fresh = await save('server', {
      key: `server:${sha256(`${err.name}|${msg.replace(/\d+/g, '#')}|${path?.replace(/c[a-z0-9]{20,}/g, ':id')}`).slice(0, 32)}`, sev: 'HIGH', path,
      ar: `خطأ في الخادم${path ? ` عند ${path}` : ''}`, en: `Server error${path ? ` at ${path}` : ''}`,
      fixAr: 'انسخ التفاصيل وأرسلها إلى Claude ليصلح الكود.', fixEn: 'Copy the details and send them to Claude to fix the code.', detail: `${err.name}: ${msg}\n\n${stack}`,
    });
    if (fresh && Date.now() - lastAlert > 3600e3) { lastAlert = Date.now(); await alertAdmins(1, `خطأ في الخادم${path ? ` عند ${path}` : ''}`, `server error${path ? ` at ${path}` : ''}`); }
  } catch (x) { console.error('monitor: could not record', (x as Error).message); }
}
/** خطأ أبلغ عنه متصفح زائر. المحتوى غير موثوق: يُقصّ وينظَّف ولا يرسل تنبيهًا. */
export async function recordBrowserError(m: { message: string; stack: string; path: string; agent: string }) {
  if ((await db.issue.count({ where: { source: 'browser', status: 'OPEN' } })) >= 100) return;
  const msg = scrub(m.message).slice(0, 300), path = cleanPath(m.path);
  await save('browser', {
    key: `browser:${sha256(`${msg.replace(/\d+/g, '#')}|${path}`).slice(0, 32)}`, sev: 'MEDIUM', path,
    ar: `خطأ ظهر لزائر في ${path ?? 'الموقع'}`, en: `A visitor hit an error on ${path ?? 'the site'}`,
    fixAr: 'انسخ التفاصيل وأرسلها إلى Claude ليصلح الكود.', fixEn: 'Copy the details and send them to Claude to fix the code.', detail: `${msg}\n\n${scrub(m.stack).slice(0, 1200)}\n\n${m.agent.slice(0, 200)}`,
  });
}

type Row = { n: number; sample: string | null };
const DAY = 864e5;

/** سلامة البيانات: طلبات ومدفوعات وتسليم ومحافظ */
async function dataChecks(): Promise<Found[]> {
  const out: Found[] = [];
  const q = async (key: string, sev: IssueSeverity, sql: Promise<Row[]>, ar: string, en: string, fixAr: string, fixEn: string, href?: string) => {
    const r = (await sql)[0];
    if (r?.n > 0) out.push({ key: `check:${key}`, sev, ar: `${ar} (${r.n})`, en: `${en} (${r.n})`, fixAr, fixEn, detail: r.sample ?? '', href });
  };
  const PAID = `o."status" IN ('PAID','PARTIALLY_REFUNDED') AND i."refundedAt" IS NULL`;
  const raw = (s: string) => db.$queryRawUnsafe<Row[]>(s); // نصوص ثابتة من هذا الملف فقط، بلا مدخلات
  const orders = (where: string) => raw(`SELECT count(DISTINCT o."id")::int n, left(string_agg(DISTINCT o."number", '، '),400) sample FROM "Order" o JOIN "OrderItem" i ON i."orderId"=o."id" JOIN "Product" p ON p."id"=i."productId" WHERE ${where}`);
  const products = (where: string) => raw(`SELECT count(*)::int n, left(string_agg(p."title", '، '),400) sample FROM "Product" p JOIN "Store" s ON s."id"=p."storeId" JOIN "Category" c ON c."id"=p."categoryId" WHERE p."status"='APPROVED' AND s."status"='APPROVED' AND (${where})`);

  await q('paid-no-access', 'HIGH', orders(`${PAID} AND NOT EXISTS (SELECT 1 FROM "Entitlement" e WHERE e."orderItemId"=i."id")`), 'طلبات مدفوعة لم تصل إلى مكتبة المشتري', 'Paid orders missing from the buyer library', 'افتح الطلبات وسلّم المنتج أو استرد المبلغ.', 'Open the orders and deliver or refund.', '/admin/orders');
  await q('paid-no-code', 'HIGH', orders(`${PAID} AND p."delivery"='CODE' AND o."paidAt" < now() AT TIME ZONE 'UTC' - interval '10 minutes' AND NOT EXISTS (SELECT 1 FROM "ProductCode" k WHERE k."orderItemId"=i."id")`), 'زبائن دفعوا وينتظرون الكود', 'Buyers paid and are waiting for a code', 'اطلب من البائع إضافة أكواد، ويُسلَّم الكود تلقائيًا بعدها.', 'Ask the seller to add codes. Delivery is automatic.', '/admin/orders');
  await q('paid-no-ledger', 'HIGH', orders(`${PAID} AND NOT o."direct" AND i."sellerNet">0 AND NOT EXISTS (SELECT 1 FROM "LedgerEntry" l WHERE l."orderItemId"=i."id" AND l."type"='SALE')`), 'مبيعات لم تُضف إلى محفظة البائع', 'Sales missing from the seller wallet', 'أرسل أرقام الطلبات إلى Claude لمراجعة الدفتر.', 'Send the order numbers to Claude to review the ledger.', '/admin/orders');
  await q('pay-order-mismatch', 'HIGH', raw(`SELECT count(*)::int n, left(string_agg(o."number", '، '),400) sample FROM "Payment" y JOIN "Order" o ON o."id"=y."orderId" WHERE y."status"='PAID' AND o."status" IN ('PENDING','FAILED','CANCELLED')`), 'مبلغ دُفع والطلب لم يكتمل', 'Payment taken but the order is not complete', 'راجع الطلب في لوحة مزود الدفع قبل أي استرداد.', 'Check the payment provider before refunding.', '/admin/orders');
  await q('order-sum', 'HIGH', raw(`SELECT count(*)::int n, left(string_agg(o."number", '، '),400) sample FROM "Order" o WHERE o."subtotal"-o."discount"<>o."total" OR o."total"<>(SELECT coalesce(sum(i."paid"),0) FROM "OrderItem" i WHERE i."orderId"=o."id")`), 'طلبات مجموعها لا يطابق عناصرها', 'Orders whose totals do not add up', 'أرسل أرقام الطلبات إلى Claude لمراجعة الحساب.', 'Send the order numbers to Claude.', '/admin/orders');
  await q('webhook', 'HIGH', raw(`SELECT count(*)::int n, left(string_agg(DISTINCT coalesce("result",'لم يُعالَج'), '، '),400) sample FROM "PaymentEvent" WHERE "receivedAt" < now() AT TIME ZONE 'UTC' - interval '10 minutes' AND "receivedAt" > now() AT TIME ZONE 'UTC' - interval '30 days' AND ("result" IS NULL OR "result" IN ('amount mismatch','unknown payment'))`), 'إشعارات دفع لم تُعالَج أو مبلغها مختلف', 'Payment notices unprocessed or mismatched', 'قارن المدفوعات مع لوحة مزود الدفع.', 'Compare with the payment provider.', '/admin/orders');
  await q('negative-wallet', 'HIGH', raw(`SELECT count(*)::int n, left(string_agg(x."name", '، '),400) sample FROM (SELECT s."name" FROM "LedgerEntry" l JOIN "Store" s ON s."id"=l."storeId" WHERE NOT EXISTS (SELECT 1 FROM "LedgerEntry" d WHERE d."storeId"=s."id" AND d."type"='ADJUSTMENT') GROUP BY s."id" HAVING sum(l."amount")<0) x`), 'متاجر رصيدها بالسالب', 'Stores with a negative balance', 'غالبًا استرداد بعد السحب. اتفق مع البائع على التسوية.', 'Usually a refund after payout. Settle with the seller.', '/admin/sellers');
  await q('dues', 'MEDIUM', raw(`SELECT count(*)::int n, left(string_agg(x."name"||': '||(x.v/100)||' ر.س', '، '),400) sample FROM (SELECT s."name", -sum(l."amount") v FROM "LedgerEntry" l JOIN "Store" s ON s."id"=l."storeId" WHERE EXISTS (SELECT 1 FROM "LedgerEntry" d WHERE d."storeId"=s."id" AND d."type"='ADJUSTMENT') GROUP BY s."id" HAVING sum(l."amount")<=-10000) x`), 'متاجر عليها عمولات 100 ر.س فأكثر', 'Stores owing 100 SAR or more in fees', 'اطلب السداد من البائع، ثم سجّله من صفحة البائعين.', 'Ask the seller to settle, then record it under sellers.', '/admin/sellers');
  await q('infected', 'HIGH', products(`EXISTS (SELECT 1 FROM "ProductFile" pf JOIN "StoredFile" f ON f."id"=pf."fileId" WHERE pf."productId"=p."id" AND NOT pf."archived" AND f."scan"='INFECTED')`), 'منتجات منشورة فيها ملف ضار', 'Live products with an infected file', 'أوقف المنتج فورًا.', 'Suspend the product now.', '/admin/products');
  await q('no-file', 'HIGH', products(`p."kind"='SINGLE' AND p."delivery"='FILE' AND NOT EXISTS (SELECT 1 FROM "ProductFile" pf JOIN "StoredFile" f ON f."id"=pf."fileId" WHERE pf."productId"=p."id" AND pf."approved" AND NOT pf."archived" AND f."status"='READY')`), 'منتجات معروضة للبيع بلا ملف', 'Products on sale without a file', 'أوقف المنتج أو اطلب من البائع رفع الملف.', 'Pause the product or ask the seller to upload.', '/admin/products');
  await q('empty-bundle', 'HIGH', products(`p."kind"='BUNDLE' AND (SELECT count(*) FROM "BundleItem" b WHERE b."bundleId"=p."id")=0`), 'باقات معروضة وهي فارغة', 'Bundles on sale with nothing inside', 'أوقف الباقة أو أضف منتجاتها.', 'Pause the bundle or add products.', '/admin/products');
  await q('out-of-stock', 'MEDIUM', products(`p."delivery"='CODE' AND NOT EXISTS (SELECT 1 FROM "ProductCode" k WHERE k."productId"=p."id" AND k."assignedAt" IS NULL)`), 'منتجات نفدت أكوادها', 'Products out of codes', 'ذكّر البائع بإضافة أكواد.', 'Remind the seller to add codes.', '/admin/products');
  await q('hidden-category', 'MEDIUM', products(`NOT c."active"`), 'منتجات في تصنيف مخفي', 'Products in a hidden category', 'فعّل التصنيف أو انقل المنتجات.', 'Enable the category or move them.', '/admin/categories');
  await q('bad-sale', 'LOW', products(`p."salePrice" IS NOT NULL AND p."salePrice">=p."price"`), 'عروض سعرها ليس أقل من الأصلي', 'Sale prices not below the original', 'صحّح سعر العرض.', 'Correct the sale price.', '/admin/products');
  const old = (table: string, cond: string, days: number, col: string) => raw(`SELECT count(*)::int n, left(string_agg(${col}, '، '),400) sample FROM "${table}" WHERE ${cond} AND "createdAt" < now() AT TIME ZONE 'UTC' - interval '${days} days'`);
  await q('late-withdrawal', 'MEDIUM', old('Withdrawal', `"status"='REQUESTED'`, 3, `("amount"/100)||' ر.س'`), 'سحوبات تنتظر أكثر من 3 أيام', 'Withdrawals waiting over 3 days', 'راجعها وحوّل المستحقات.', 'Review and pay them.', '/admin/withdrawals');
  await q('late-ticket', 'MEDIUM', old('Ticket', `"status"='OPEN'`, 2, `'#'||"number"`), 'تذاكر بلا رد منذ أكثر من يومين', 'Tickets unanswered over 2 days', 'رد على الزبائن.', 'Reply to the customers.', '/admin/tickets');
  await q('late-seller', 'MEDIUM', old('Store', `"status"='PENDING'`, 2, `"name"`), 'بائعون ينتظرون الموافقة أكثر من يومين', 'Sellers waiting over 2 days', 'راجع الطلبات.', 'Review the requests.', '/admin/sellers?tab=PENDING');
  const mail = await db.emailLog.findFirst({ where: { status: 'failed', createdAt: { gt: new Date(Date.now() - DAY) } }, orderBy: { createdAt: 'desc' } });
  if (mail && !(await db.emailLog.count({ where: { status: 'sent', createdAt: { gt: mail.createdAt } } }))) out.push({ key: 'check:mail-failed', sev: 'HIGH', ar: 'رسائل البريد لا تصل', en: 'Emails are failing', fixAr: 'جرّب «رسالة تجربة» من الإعدادات، وتأكد من مفتاح البريد.', fixEn: 'Send a test email from settings and check the email key.', detail: scrub(mail.error ?? ''), href: '/admin/settings' });
  return out;
}

/** الإعدادات والخادم */
async function systemChecks(): Promise<Found[]> {
  const out: Found[] = [], s = await getSettings(), live = env.paymentProvider !== 'sandbox';
  const add = (key: string, sev: IssueSeverity, ar: string, en: string, fixAr: string, fixEn: string, detail = '', href = '/admin/settings') => out.push({ key: `check:${key}`, sev, ar, en, fixAr, fixEn, detail, href });
  const SEV: Record<string, IssueSeverity> = { payments: 'MEDIUM', email: 'HIGH' };
  for (const i of integrationStatus()) if (!i.ok) add(`setup-${i.key}`, SEV[i.key] ?? 'LOW', `لم يكتمل: ${i.ar}`, `Not set up: ${i.en}`, i.noteAr, i.noteEn, i.vars);
  if (live && !env.appUrl.startsWith('https://')) add('https', 'HIGH', 'رابط الموقع ليس https', 'The site URL is not https', 'اضبط APP_URL على رابط يبدأ بـ https.', 'Set APP_URL to an https address.');
  if (s.maintenance) add('maintenance', 'HIGH', 'وضع الصيانة مفعّل والزوار لا يرون الموقع', 'Maintenance mode is on', 'أطفئه من الإعدادات إذا انتهيت.', 'Turn it off in settings when done.');
  const missing = [!s.supportEmail && 'بريد الدعم', live && !s.legalName && 'الاسم النظامي', live && !s.crNumber && 'السجل التجاري', live && s.vatEnabled && !s.vatNumber && 'الرقم الضريبي'].filter(Boolean);
  if (missing.length) add('business-info', live ? 'MEDIUM' : 'LOW', 'بيانات المنصة ناقصة', 'Business details are missing', 'أكملها من الإعدادات.', 'Fill them in under settings.', missing.join('، '));
  const demo = await db.product.count({ where: { isDemo: true, status: 'APPROVED' } });
  if (demo) add('demo', live ? 'HIGH' : 'LOW', `منتجات تجريبية ظاهرة للزوار (${demo})`, `Demo products are visible (${demo})`, 'احذف بيانات العرض قبل الإطلاق.', 'Remove demo data before launch.');
  try { const x = await db.store.findFirst({ where: { isDemo: false }, select: { ibanEncrypted: true } }); if (x) decrypt(x.ibanEncrypted); } catch { add('secret', 'HIGH', 'تعذّر فك تشفير الآيبان والأكواد', 'Encrypted data cannot be read', 'تغيّر APP_SECRET في الاستضافة. أعد قيمته السابقة.', 'APP_SECRET changed. Restore its previous value.'); }
  const t = Date.now(); await db.$queryRaw`SELECT 1`; const ms = Date.now() - t;
  if (ms > 1500) add('db-slow', 'MEDIUM', 'قاعدة البيانات بطيئة', 'The database is slow', 'إن تكرر فراجع خطة قاعدة البيانات.', 'If it repeats, review the database plan.', `${ms}ms`);
  const mb = Number((await db.$queryRaw<{ n: bigint }[]>`SELECT pg_database_size(current_database()) n`)[0].n) / 1048576;
  if (mb > 400) add('db-size', 'MEDIUM', 'قاعدة البيانات تقترب من حد 500 ميجابايت المجاني', 'The database is close to the 500 MB free limit', 'انقل الملفات إلى تخزين سحابي أو رقِّ الخطة.', 'Move files to cloud storage or upgrade.', `${Math.round(mb)} MB`);
  const rss = process.memoryUsage().rss / 1048576;
  if (!NETLIFY && rss > 450) add('memory', 'MEDIUM', 'ذاكرة الخادم شبه ممتلئة', 'Server memory is nearly full', 'رقِّ خطة الاستضافة إن تكرر.', 'Upgrade hosting if it repeats.', `${Math.round(rss)} MB / 512 MB`);
  return out;
}

const shown = (p: string) => { try { return decodeURI(p); } catch { return p; } };
const SKIP = /^\/(api|logout|verify|unsubscribe|sandbox|checkout|admin|seller|account|_next|reset|q)(\/|$)/;
/** يفتح صفحات الموقع كزائر، ثم يتبع روابطها الداخلية، ويبلغ عن كل صفحة معطلة أو بطيئة */
async function crawl(): Promise<{ found: Found[]; pages: number; complete: boolean }> {
  if ((await getSettings()).maintenance) return { found: [], pages: 0, complete: false };
  const base = NETLIFY ? env.appUrl : `http://127.0.0.1:${process.env.PORT || 3000}`, stop = Date.now() + (NETLIFY ? 30_000 : 45_000);
  const queue = ['/', '/market', '/explore', '/stores', '/sell', '/cart', '/login', '/register', '/forgot', '/contact', '/robots.txt', '/sitemap.xml', '/manifest.webmanifest'], from = new Map<string, string>();
  const seen = new Set(queue), bad: [string, string][] = [], slow: string[] = []; let pages = 0;
  const visit = async (p: string) => {
    const t = Date.now(); let why = '';
    try {
      const r = await fetch(base + p, { redirect: 'manual', headers: { cookie: `zb_v=${BOT_VISITOR}`, 'user-agent': 'ZaboonMonitor' }, signal: AbortSignal.timeout(NETLIFY ? 15_000 : 20_000) });
      const body = await r.text(); pages++;
      if (r.status >= 400) why = String(r.status);
      else if (r.headers.get('content-type')?.includes('text/html')) for (const m of body.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<a\b[^>]*?\bhref="(\/[^"#]*)/g)) {
        const h = m[1].replace(/&amp;/g, '&');
        if (seen.size >= 120 || h.startsWith('//') || seen.has(h) || SKIP.test(h.split('?')[0]) || (h.includes('?') && !/^\/explore\?category=[^&]+$/.test(h))) continue;
        seen.add(h); from.set(h, p); queue.push(h);
      }
    } catch (e) { why = (e as Error).name === 'TimeoutError' ? 'timeout' : (e as Error).message; }
    if (why) bad.push([p, why]); else if (Date.now() - t > 6000) slow.push(`${p} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
  };
  // صفحة صفحة على خادم واحد محدود، وأربع معًا على Netlify لأن كل صفحة دالة مستقلة
  while (queue.length && Date.now() < stop) await Promise.all(queue.splice(0, NETLIFY ? 4 : 1).map(visit));
  const found: Found[] = bad.map(([p, why]) => ({
    key: `check:page:${sha256(p).slice(0, 24)}`, sev: 'HIGH' as const, path: p, href: p,
    ar: why === '404' ? `رابط مكسور: ${shown(p)}` : `صفحة لا تفتح: ${shown(p)}`, en: why === '404' ? `Broken link: ${p}` : `Page not loading: ${p}`,
    fixAr: why === '404' ? `الرابط موجود في ${from.get(p) ?? 'الموقع'}. صحّحه أو احذفه.` : 'انسخ التفاصيل وأرسلها إلى Claude.', fixEn: why === '404' ? `Linked from ${from.get(p) ?? 'the site'}. Fix or remove it.` : 'Copy the details and send them to Claude.', detail: `${why}${from.get(p) ? ` ← ${from.get(p)}` : ''}`,
  }));
  if (slow.length) found.push({ key: 'check:slow', sev: 'MEDIUM', ar: `صفحات بطيئة (${slow.length})`, en: `Slow pages (${slow.length})`, fixAr: 'إن تكرر فانسخ التفاصيل وأرسلها إلى Claude.', fixEn: 'If it repeats, send the details to Claude.', detail: slow.join('\n') });
  return { found, pages, complete: !queue.length };
}

export type ScanInfo = { at: string; pages: number; ms: number; failed: string[] };
export const lastScan = async () => ((await db.setting.findUnique({ where: { key: 'monitor.last' } }))?.value ?? null) as ScanInfo | null;
let running: Promise<ScanInfo> | null = null;
/** فحص كامل. طلبان متزامنان يشتركان في فحص واحد. */
export const scan = () => (running ??= run().finally(() => { running = null; }));

async function run(): Promise<ScanInfo> {
  const start = Date.now(), at = new Date(), failed: string[] = [], found: Found[] = []; let pages = 0, complete = false;
  const part = async (name: string, f: () => Promise<Found[]>) => { try { found.push(...(await f())); } catch (e) { failed.push(name); await recordError(e, `monitor/${name}`); } };
  await part('data', dataChecks);
  await part('system', systemChecks);
  await part('pages', async () => { const r = await crawl(); pages = r.pages; complete = r.complete; return r.found; });
  const fresh: Found[] = [];
  for (const f of found) if ((await save('check', f, false)) && f.sev === 'HIGH') fresh.push(f);
  // ما لم يعد موجودًا يُغلق وحده. إن تعطّل جزء من الفحص فلا نستنتج أن مشاكله حُلّت، ومثله الصفحات التي لم يكفِ الوقت لفتحها.
  if (!failed.length) await db.issue.updateMany({ where: { source: 'check', status: 'OPEN', key: { notIn: found.map((f) => f.key) }, ...(complete ? {} : { NOT: { key: { startsWith: 'check:page:' } } }), lastSeen: { lt: at } }, data: { status: 'FIXED', resolvedAt: new Date() } });
  await db.issue.updateMany({ where: { source: { in: ['server', 'browser'] }, status: 'OPEN', lastSeen: { lt: new Date(Date.now() - 7 * DAY) } }, data: { status: 'FIXED', resolvedAt: new Date() } });
  await db.issue.deleteMany({ where: { status: 'FIXED', lastSeen: { lt: new Date(Date.now() - 60 * DAY) } } });
  const info: ScanInfo = { at: at.toISOString(), pages, ms: Date.now() - start, failed };
  await db.setting.upsert({ where: { key: 'monitor.last' }, create: { key: 'monitor.last', value: info }, update: { value: info } });
  if (fresh.length) await alertAdmins(fresh.length, fresh[0].ar, fresh[0].en);
  return info;
}

/** بعد التشغيل بنصف دقيقة، ثم كل 6 ساعات ما دام الخادم مستيقظًا. لا يعيد فحصًا حديثًا بعد كل استيقاظ. */
export function startMonitor() {
  const g = globalThis as unknown as { zbMonitor?: boolean };
  if (g.zbMonitor) return;
  g.zbMonitor = true;
  const EVERY = 6 * 3600e3;
  const tick = async () => {
    try { const l = await lastScan(); if (!l || Date.now() - +new Date(l.at) > EVERY - 60e3) await scan(); } catch (e) { console.error('monitor', (e as Error).message); }
  };
  setTimeout(tick, 30_000).unref();
  setInterval(tick, 30 * 60e3).unref();
}
