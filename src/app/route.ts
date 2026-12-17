import fs from 'node:fs';
import path from 'node:path';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { LIVE } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { currentPrice, productsLabel } from '@/lib/format';
import { SOURCES } from '@/lib/sources';
import { WATCH } from '@/lib/watch';

export const dynamic = 'force-dynamic';
const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (h: number) => (h / 100).toLocaleString('en-US', { minimumFractionDigits: h % 100 ? 2 : 0, maximumFractionDigits: 2 });
let html = '';
const template = () => (html && process.env.NODE_ENV === 'production' ? html : (html = fs.readFileSync(path.join(process.cwd(), 'src/landing/landing.html'), 'utf8')));
const DRAWN = ['design', 'fonts', 'images', 'adobe', 'display-fonts', 'text-fonts', 'brand-kits', 'icons', 'mockups'];

/** المتجر الذي يجرّبه الزائر: ثلاثة منتجات منشورة فعلًا، والأولوية لمتجر فيه كود ومتجر مميز */
async function showcase() {
  const stores = await db.store.findMany({ where: { status: 'APPROVED' }, orderBy: [{ featured: 'desc' }, { approvedAt: 'asc' }], take: 60, include: { products: { where: { status: 'APPROVED', kind: 'SINGLE', price: { gt: 0 } }, orderBy: { salesCount: 'desc' }, take: 20, include: { category: { select: { slug: true } } } } } });
  const ok = stores.filter((s) => s.products.length >= 3);
  const s = ok.find((x) => x.products.some((p) => p.delivery === 'CODE')) ?? ok[0];
  if (!s) return null;
  const code = s.products.find((p) => p.delivery === 'CODE'), rest = s.products.filter((p) => p !== code);
  const pick = code ? [rest[0], code, rest[1]] : rest.slice(0, 3);
  return { name: s.name, initial: s.name.replace(/^(متجر|استوديو|دار|مختبر)\s+/, '')[0], items: pick.map((p) => ({ title: p.title, slug: p.slug, price: currentPrice(p).price / 100, kind: p.delivery === 'CODE' ? 'key' : DRAWN.includes(p.category.slug) ? 'pen' : 'file', sub: p.delivery === 'CODE' ? 'كود فوري' : `ملف ${p.fileTypes.join('، ')}`, file: `${p.title.split(':')[0]}.${(p.fileTypes[0] ?? 'zip').toLowerCase()}` })) };
}

export async function GET() {
  const h = await headers(); const u = await getUser(); const s = await getSettings();
  if (s.maintenance && u?.role !== 'ADMIN') return new Response(null, { status: 307, headers: { Location: '/market' } });
  const now = Date.now(), today = new Date(Math.floor((now + 3 * 3600e3) / 864e5) * 864e5 - 3 * 3600e3), week = new Date(+today - 6 * 864e5), month = new Date(now - 30 * 864e5);
  const paid = { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] as ('PAID' | 'PARTIALLY_REFUNDED')[] } };
  const [shop, plans, visits, items, orders, buyers, recent, demo] = await Promise.all([
    showcase(), db.plan.findMany({ where: { active: true }, orderBy: { position: 'asc' }, take: 3 }),
    db.storeVisit.groupBy({ by: ['source'], where: { day: { gte: month } }, _count: true }),
    db.orderItem.findMany({ where: { refundedAt: null, order: { ...paid, paidAt: { gte: week } } }, select: { paid: true, order: { select: { paidAt: true } } } }),
    db.order.count({ where: { ...paid, paidAt: { gte: today } } }), db.user.count({ where: { role: 'USER', createdAt: { gte: today } } }),
    db.orderItem.findMany({ where: { refundedAt: null, paid: { gt: 0 }, product: LIVE, order: paid }, orderBy: { order: { paidAt: 'desc' } }, distinct: ['productId'], take: 3, select: { title: true, sellerNet: true } }),
    db.product.count({ where: { isDemo: true } }),
  ]);
  // نسب المصادر الفعلية بعد 50 زيارة على الأقل، وقبلها يظهر الشكل دون أرقام
  const total = visits.reduce((a, v) => a + v._count, 0), real = total >= 50;
  const sources = real ? visits.sort((a, b) => b._count - a._count).slice(0, 4).map((v) => [SOURCES[v.source]?.[0] ?? SOURCES.other[0], Math.round((v._count / total) * 100)]) : [['إنستقرام', 46], ['تيك توك', 31], ['قوقل', 15], ['مباشر', 8]];
  const days = Array.from({ length: 7 }, (_, i) => items.filter((x) => Math.floor((+x.order.paidAt! - +week) / 864e5) === i).reduce((a, x) => a + x.paid, 0)), top = Math.max(...days);
  const bars = (top ? days.map((d) => Math.max(4, Math.round((d / top) * 96))) : [34, 46, 40, 62, 57, 78, 96]).map((n) => `<i style="height:${n}%"></i>`).join('');
  const data = {
    cta: u ? (u.store?.status === 'APPROVED' ? '/seller' : '/seller/apply') : '/register', seller: u?.store?.status === 'APPROVED', fee: s.commissionBps / 10000, shop, sources, sourcesReal: real,
    plans: plans.map((p) => { const max = p.price === 0 ? p.maxProducts ?? s.freePlanMaxProducts : p.maxProducts; return [p.nameAr, money(p.price), `${(p.commissionBps ?? s.commissionBps) / 100}% على كل عملية`, [max ? `حتى ${productsLabel(max, 'ar')}` : 'منتجات بلا حد', 'ملفات وأكواد', ...(p.marketingTools ? ['كوبونات'] : ['متجر برابط خاص فيك']), ...(p.advancedReports ? ['تقارير متقدمة'] : []), ...(p.promoted ? ['ظهور ترويجي في صفحة المتاجر'] : [])], p.price ? `اختر ${p.nameAr}` : 'ابدأ مجاناً']; }),
  };
  const fill: Record<string, string> = {
    NONCE: h.get('x-nonce') ?? '', DATA: JSON.stringify(data).replace(/</g, '\\u003c'), BARS: bars,
    BAL: money(recent.reduce((a, r) => a + r.sellerNet, 0)), ORDERS: String(orders), NEW: String(buyers),
    SALES: recent.map((r) => `<div class="ln"><b>${esc(r.title)}</b><span class="dot">+${money(r.sellerNet)} ر.س</span></div>`).join(''),
    ACCOUNT_HREF: u ? '/account' : '/login', ACCOUNT_LABEL: u ? 'حسابي' : 'دخول',
    NOTE: demo ? 'نسخة عرض: المتاجر والمنتجات والمبيعات الظاهرة تجريبية.' : `© ${new Date().getFullYear()} ${esc(s.legalName || s.nameAr)}${s.crNumber ? ` · س.ت ${esc(s.crNumber)}` : ''}`,
  };
  let out = template();
  if (!shop) out = out.replace(/<!--TRY-->[\s\S]*?<!--\/TRY-->/, '');
  out = out.replace('<style>', `<script nonce="__NONCE__">${WATCH}</script><style>`);
  out = out.replace(/__([A-Z_]+?)__/g, (m, k) => fill[k] ?? m);
  return new Response(out, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
}
