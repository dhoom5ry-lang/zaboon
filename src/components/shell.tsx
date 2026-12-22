import Link from '@/components/link';
import type { ReactNode } from 'react';
import { db } from '@/lib/db';
import { cartKey, getUser, can } from '@/lib/auth';
import { LIVE } from '@/lib/orders';
import { currentPrice, sar } from '@/lib/format';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { env } from '@/lib/env';
import { Wordmark } from './brand';
import { BellLink, BottomNav, CartLink, FavLink, HeaderNav, LangButton, MobileMenu, NotOnStore, SearchBox, type NavCat } from './nav';

/** القائمة وعدد منتجات العرض واحدة لكل الزوار، فتُحفظ دقيقة في الذاكرة بدل قراءتها مع كل صفحة */
const kept = new Map<string, { at: number; v: Promise<[NavCat[], number]> }>();
function shared(l: 'ar' | 'en') {
  const k = kept.get(l);
  if (k && Date.now() - k.at < 60_000) return k.v;
  const v = Promise.all([navCats(l), db.product.count({ where: { isDemo: true } })]);
  kept.set(l, { at: Date.now(), v }); v.catch(() => kept.delete(l));
  return v;
}
async function navCats(l: 'ar' | 'en'): Promise<NavCat[]> {
  const [cats, top] = await Promise.all([db.category.findMany({ where: { active: true }, orderBy: { position: 'asc' } }), db.product.findMany({ where: LIVE, orderBy: [{ editorsPick: 'desc' }, { salesCount: 'desc' }], take: 400, select: { slug: true, title: true, titleEn: true, categoryId: true, coverStyle: true, price: true, salePrice: true, saleStartsAt: true, saleEndsAt: true, category: { select: { cover: true } }, images: { take: 1, orderBy: { position: 'asc' }, select: { fileId: true } } } })]);
  return cats.filter((c) => !c.parentId).map((c) => {
    const kids = cats.filter((x) => x.parentId === c.id), ids = [c.id, ...kids.map((k) => k.id)];
    return {
      slug: c.slug, name: l === 'ar' ? c.nameAr : c.nameEn, desc: l === 'ar' ? c.descriptionAr : c.descriptionEn, icon: c.icon, children: kids.map((k) => ({ slug: k.slug, name: l === 'ar' ? k.nameAr : k.nameEn })),
      featured: top.filter((p) => ids.includes(p.categoryId)).slice(0, 3).map((p) => { const x = currentPrice(p).price; return { slug: p.slug, title: l === 'en' && p.titleEn ? p.titleEn : p.title, cover: p.category.cover, style: p.coverStyle, image: p.images[0]?.fileId ?? null, price: x ? sar(x, l) : l === 'ar' ? 'مجاني' : 'Free' }; }),
    };
  });
}

export async function Logo({ height = 36 }: { height?: number }) {
  const s = await getSettings();
  if (s.logoFileId) return <img src={`/api/img/${s.logoFileId}?w=800`} alt={s.nameAr} style={{ height }} className="w-auto" />;
  return <span className="flex items-center gap-2.5"><Wordmark className="h-9 text-ink lg:h-[46px]" label={`${s.nameAr} ${s.nameEn}`} /></span>;
}

export async function Header() {
  const { locale, t } = await getT();
  const [u, key] = [await getUser(), await cartKey()];
  const [[cats, demo], cart, unread] = await Promise.all([shared(locale), db.cartItem.count({ where: { cartKey: key, product: LIVE } }), u ? db.notification.count({ where: { userId: u.id, readAt: null } }) : 0]);
  const sell = u?.store?.status === 'APPROVED' ? { href: '/seller', label: t('لوحة البائع', 'Seller dashboard') } : { href: '/sell', label: t('ابدأ البيع', 'Start selling') };
  return (
    <>
      {demo > 0 && <p className="no-print bg-ink px-4 py-2 text-center text-[13px] text-white">{t('نسخة عرض: المنتجات والمتاجر والمبيعات والتقييمات الظاهرة بيانات تجريبية.', 'Preview: the products, stores, sales and reviews shown are sample data.')}{env.paymentProvider === 'sandbox' && ` ${t('الدفع تجريبي ولا يُسحب أي مبلغ.', 'Payments are simulated. No money is taken.')}`}</p>}
      <header className="no-print sticky top-0 z-50 border-b bg-white">
        <div className="wrap flex h-17 items-center gap-1.5 lg:h-19 lg:gap-3">
          <MobileMenu cats={cats} user={u?.name ?? null} sell={<NotOnStore><Link href={sell.href} className="btn-primary w-full">{sell.label}</Link></NotOnStore>} />
          <Link href="/market" aria-label={t('زَبون، الرئيسية', 'ZABOON home')} className="shrink-0 rounded-lg"><Logo /></Link>
          <div className="mx-auto hidden max-w-2xl flex-1 px-4 lg:block"><SearchBox /></div>
          <div className="ms-auto flex items-center lg:ms-0"><span className="max-sm:hidden"><LangButton /></span>{u && <BellLink n={unread} />}<FavLink /><CartLink n={cart} /></div>
          {u ? (
            <NotOnStore><details className="relative max-lg:hidden">
              <summary className="flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-[15px] font-medium text-ink hover:bg-tint"><span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{u.name[0]}</span><span className="max-w-24 truncate">{u.name.split(' ')[0]}</span></summary>
              <div className="absolute end-0 top-full z-50 mt-2 w-56 rounded-2xl border bg-white p-2 text-[15px] shadow-lift">
                {[['/account', t('حسابي', 'My account')], ['/account/library', t('مكتبتي الرقمية', 'My library')], ['/account/orders', t('طلباتي', 'Orders')], ...(u.store ? [['/seller', t('لوحة البائع', 'Seller dashboard')]] : []), ...(can(u.role, 'stats') ? [['/admin', t('لوحة الإدارة', 'Admin')]] : [])].map(([h, l]) => <Link key={h} href={h} className="block rounded-xl px-3 py-2 hover:bg-tint">{l}</Link>)}
                <form action="/logout" method="post"><button className="w-full rounded-xl px-3 py-2 text-start text-bad hover:bg-bad/5">{t('تسجيل الخروج', 'Sign out')}</button></form>
              </div>
            </details></NotOnStore>
          ) : <Link href="/login" className="btn-line max-lg:hidden">{t('تسجيل الدخول', 'Sign in')}</Link>}
          <NotOnStore><Link href={sell.href} className="btn-primary max-lg:hidden">{sell.label}</Link></NotOnStore>
        </div>
        <div className="wrap pb-3 lg:hidden"><SearchBox /></div>
        <HeaderNav cats={cats} />
      </header>
    </>
  );
}

const METHODS = ['مدى mada', 'Apple Pay', 'VISA', 'Mastercard', 'STC Pay'];
export async function Footer() {
  const { t } = await getT(); const s = await getSettings();
  const cols: [string, [string, string][]][] = [
    [t('زَبون', 'ZABOON'), [['/page/about', t('عن زَبون', 'About')], ['/page/how', t('كيف تعمل المنصة؟', 'How it works')], ['/stores', t('المتاجر', 'Stores')], ['/sell', t('انضم كبائع', 'Become a seller')]]],
    [t('المساعدة', 'Help'), [['/page/help', t('مركز المساعدة', 'Help centre')], ['/page/faq', t('الأسئلة الشائعة', 'FAQ')], ['/contact', t('تواصل معنا', 'Contact us')], ['/report', t('الإبلاغ عن منتج مخالف', 'Report a product')]]],
    [t('السياسات', 'Policies'), [['/page/terms', t('الشروط والأحكام', 'Terms')], ['/page/privacy', t('سياسة الخصوصية', 'Privacy')], ['/page/refund', t('سياسة الاسترجاع', 'Refunds')], ['/page/sellers', t('سياسة البائعين', 'Seller agreement')], ['/page/digital', t('المنتجات الرقمية', 'Digital products')], ['/page/ip', t('الملكية الفكرية', 'Intellectual property')], ['/page/copyright', t('حقوق النشر', 'Copyright')]]],
  ];
  const social = ([['x', 'X', `https://x.com/${s.x}`], ['instagram', 'Instagram', `https://instagram.com/${s.instagram}`], ['tiktok', 'TikTok', `https://tiktok.com/@${s.tiktok}`], ['youtube', 'YouTube', `https://youtube.com/@${s.youtube}`]] as const).filter(([k]) => s[k]);
  return (
    <footer className="no-print mt-20 bg-ink text-white/80 max-lg:pb-20">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_2fr]">
        <div><Wordmark height={52} className="text-white" dot="#fff" /><p className="mt-5 max-w-xs text-[15px]">{t(s.taglineAr, s.taglineEn)}</p>{social.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{social.map(([k, n, h]) => <a key={k} href={h} rel="noopener noreferrer" target="_blank" className="rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10">{n}</a>)}</div>}</div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">{cols.map(([h, ls]) => <div key={h}><h2 className="text-[15px] !text-white">{h}</h2><ul className="mt-3">{ls.map(([a, b]) => <li key={a}><Link href={a} className="inline-flex min-h-9 items-center text-[15px] hover:text-white">{b}</Link></li>)}</ul></div>)}</div>
      </div>
      <div className="border-t border-white/12"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-5 text-[13px]"><p>© {new Date().getFullYear()} {t(s.nameAr, s.nameEn)}{s.crNumber && ` · ${t('س.ت', 'CR')} ${s.crNumber}`}{s.vatEnabled && ` · ${t('الرقم الضريبي', 'VAT')} ${s.vatNumber}`}</p><div className="flex items-center gap-3"><div className="flex flex-wrap gap-1.5" dir="ltr">{METHODS.map((m) => <span key={m} className="rounded-md border border-white/20 px-2 py-0.5 text-xs font-medium">{m}</span>)}</div><span className="sm:hidden [&_button]:text-white"><LangButton /></span></div></div></div>
    </footer>
  );
}
export async function Shell({ children }: { children: ReactNode }) { const u = await getUser(); return <><Header /><main id="main">{children}</main><Footer /><BottomNav user={!!u} /></>; }
