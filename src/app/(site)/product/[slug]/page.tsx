import { BOT_VISITOR } from '@/lib/monitor';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, CalendarClock, Check, Download, FileText, Flag, HardDrive, Infinity as Inf, Layers, RefreshCw, ScrollText } from 'lucide-react';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { stockOf } from '@/lib/codes';
import { repeatable } from '@/lib/orders';
import { getUser, visitorId, visitSource } from '@/lib/auth';
import { favoriteIds, list, similar, storeStats, cardInclude } from '@/lib/catalog';
import { bytes, count, currentPrice, date, num, sar, salesLabel } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { reportReview } from '@/actions/shop';
import { ActionForm, BuyButton, CartButton, Countdown, FavButton, Gallery, ShareButton, Submit } from '@/components/client';
import { LICENSES } from '@/lib/licenses';
import { Cover } from '@/components/cover';
import { Grid, Panel, ProductCard, ProductRow, SectionHead, Stars, StoreLogo, Tag, titleOf } from '@/components/ui';

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };
const get = async (slug: string) => db.product.findUnique({ where: { slug: decodeURIComponent(slug) }, include: { ...cardInclude, images: { orderBy: { position: 'asc' } }, category: { include: { parent: true } }, store: true, files: { where: { approved: true, archived: false }, include: { file: true } }, updates: { orderBy: { createdAt: 'desc' }, take: 8 }, bundleItems: { include: { product: { include: cardInclude } } } } });
export async function generateMetadata({ params }: P) {
  const p = await get((await params).slug); if (!p) return {};
  const img = p.images[0] ? [`/api/img/${p.images[0].fileId}?v=2&w=1200`] : ['/icon-512.png'];
  return { title: p.title, description: p.summary, robots: p.status === 'APPROVED' && !p.isDemo ? undefined : { index: false }, openGraph: { title: p.title, description: p.summary, images: img } };
}
function embed(u: string) { const y = u.match(/(?:v=|youtu\.be\/)([\w-]+)/); if (y) return `https://www.youtube-nocookie.com/embed/${y[1]}`; const v = u.match(/vimeo\.com\/(\d+)/); return v ? `https://player.vimeo.com/video/${v[1]}` : null; }

export default async function Product({ params }: P) {
  const [p, u, { t, locale: l }] = [await get((await params).slug), await getUser(), await getT()];
  if (!p) notFound();
  const live = p.status === 'APPROVED' && p.store.status === 'APPROVED';
  const staff = !!u && (u.id === p.store.ownerId || ['ADMIN', 'MODERATOR'].includes(u.role));
  if (!live && !staff) notFound();
  if (live && u?.id !== p.store.ownerId && (await visitorId()) !== BOT_VISITOR) {
    const visitor = await visitorId(), day = new Date();
    const r = await db.productView.createMany({ data: { productId: p.id, visitor, userId: u?.id, day }, skipDuplicates: true });
    if (r.count) await Promise.all([db.product.update({ where: { id: p.id }, data: { viewsCount: { increment: 1 } } }), db.storeVisit.createMany({ data: { storeId: p.storeId, visitor, day, source: await visitSource() }, skipDuplicates: true })]);
  }
  const [fav, st, reviews, owned, low, more, like] = await Promise.all([
    favoriteIds(), storeStats(p.storeId), db.review.findMany({ where: { productId: p.id, hidden: false }, orderBy: { createdAt: 'desc' }, take: 30, include: { user: { select: { name: true } } } }),
    u ? db.entitlement.findFirst({ where: { userId: u.id, productId: p.id, revokedAt: null } }) : null,
    db.priceHistory.findFirst({ where: { productId: p.id, createdAt: { gte: new Date(Date.now() - 30 * 864e5), lt: p.saleStartsAt ?? undefined } }, orderBy: { price: 'asc' } }),
    list({ storeId: p.storeId, id: { not: p.id } }, { salesCount: 'desc' }, 4), similar(p, 4),
  ]);
  const stock = p.delivery === 'CODE' ? await stockOf(p.id) : null, c = currentPrice(p), files = p.files.map((f) => f.file), size = files.reduce((a, f) => a + Number(f.size), 0), lic = LICENSES[p.license] ?? LICENSES.personal;
  const dist = [5, 4, 3, 2, 1].map((n) => [n, reviews.filter((r) => r.rating === n).length]);
  const facts = ([
    ...(p.delivery === 'CODE' ? [[FileText, t('التسليم', 'Delivery'), t('كود فوري في مكتبتك', 'Instant code in your library')], [Layers, t('المتوفر', 'In stock'), stock ? num(stock) : t('نفد', 'None')]] : [[FileText, t('نوع الملفات', 'File types'), p.fileTypes.join('، ')]]), ...(files.length ? [[Layers, t('عدد الملفات', 'Files'), num(files.length)], [HardDrive, t('الحجم', 'Size'), bytes(size, l)]] : []),
    ...(p.delivery === 'CODE' ? [] : [[Download, t('مرات التحميل', 'Downloads'), p.downloadLimit ? num(p.downloadLimit) : t('غير محدودة', 'Unlimited')], [RefreshCw, t('التحديثات', 'Updates'), p.includeUpdates ? t('يشمل النسخ الجديدة', 'New versions included') : t('نسخة الشراء فقط', 'Purchased version only')]]),
    [CalendarClock, t('آخر تحديث', 'Last updated'), `${date(p.updates[0]?.createdAt ?? p.publishedAt ?? p.createdAt, l)} · ${t('الإصدار', 'v')} ${p.version}`],
  ] as [typeof Inf, string, string][]).filter((f) => f[2]);
  const ld = live && { '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.summary, brand: p.store.name, offers: { '@type': 'Offer', price: (c.price / 100).toFixed(2), priceCurrency: 'SAR', availability: `https://schema.org/${stock === 0 ? 'OutOfStock' : 'InStock'}`, url: `${env.appUrl}/product/${p.slug}` }, ...(p.ratingCount && !p.isDemo ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.ratingAvg.toFixed(1), reviewCount: p.ratingCount } } : {}) };
  const again = repeatable(p);
  const sold = <button type="button" className="btn-line w-full" disabled>{t('نفد المخزون', 'Out of stock')}</button>;
  const buy = stock === 0 ? sold : owned && !again ? <Link href="/account/library" className="btn-primary w-full"><Download size={18} />{t('في مكتبتك، حمّله الآن', 'In your library. Download')}</Link> : <><BuyButton id={p.id} label={c.price ? t('شراء الآن', 'Buy now') : t('احصل عليه مجانًا', 'Get it free')} /><CartButton id={p.id} full /></>;
  return (
    <div className="wrap pt-6 max-lg:pb-20">
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      <nav className="mb-4 flex flex-wrap items-center gap-x-2 text-sm text-muted" aria-label={t('المسار', 'Breadcrumb')}><Link href="/market" className="hover:text-primary">{t('الرئيسية', 'Home')}</Link>/{p.category.parent && <><Link href={`/explore?category=${p.category.parent.slug}`} className="hover:text-primary">{t(p.category.parent.nameAr, p.category.parent.nameEn)}</Link>/</>}<Link href={`/explore?category=${p.category.slug}`} className="hover:text-primary">{t(p.category.nameAr, p.category.nameEn)}</Link></nav>
      {!live && <p className="mb-4 rounded-xl bg-[#fff4e0] px-4 py-3 text-[15px] text-warn">{t('معاينة: هذا المنتج غير منشور ولا يراه الزوار.', 'Preview: this product is not public.')}</p>}
      <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:gap-12">
        <div className="min-w-0">
          <Gallery items={p.images.map((i) => i.fileId)} title={p.title}><Cover kind={p.category.cover} title={p.title} style={p.coverStyle} seed={p.id} /></Gallery>
          <div className="lg:hidden"><Head /></div>
          {p.videoUrl && embed(p.videoUrl) && <div className="mt-6 aspect-video overflow-hidden rounded-3xl border"><iframe src={embed(p.videoUrl)!} title={t('فيديو توضيحي', 'Preview video')} className="size-full" loading="lazy" allow="fullscreen; picture-in-picture" /></div>}
          <section className="mt-9"><h2 className="text-xl">{t('عن المنتج', 'About this product')}</h2><div className="prose-zb mt-3 whitespace-pre-line" dir="auto">{p.description}</div></section>
          {p.includes.length > 0 && <section className="mt-9"><h2 className="text-xl">{t('ماذا يتضمن؟', "What's included")}</h2><ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">{p.includes.map((x) => <li key={x} className="flex items-start gap-2.5 text-[15px]"><Check size={19} className="mt-1 shrink-0 text-primary" />{x}</li>)}</ul></section>}
          {p.bundleItems.length > 0 && <section className="mt-9"><h2 className="text-xl">{t('منتجات الباقة', 'In this bundle')}</h2><div className="mt-4 grid gap-3">{p.bundleItems.map((b) => <ProductRow key={b.productId} p={b.product} />)}</div></section>}
          <section className="mt-9 grid gap-4 sm:grid-cols-2">
            <div className="card p-5"><h2 className="text-base">{t('البرامج والمتطلبات', 'Software and requirements')}</h2>{p.software.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{p.software.map((x) => <span key={x} className="rounded-lg bg-tint px-2.5 py-1 text-sm text-ink" dir="auto">{x}</span>)}</div>}{p.requirements && <p className="mt-3 text-[15px] text-muted">{p.requirements}</p>}</div>
            <div className="card p-5"><h2 className="flex items-center gap-2 text-base"><ScrollText size={18} className="text-primary" />{t(lic[0], lic[1])}</h2><p className="mt-3 text-[15px] text-muted">{t(lic[2], lic[3])}</p>{p.licenseNotes && <p className="mt-2 text-[15px]">{p.licenseNotes}</p>}<Link href="/page/digital" className="mt-2 inline-block text-sm font-medium text-primary">{t('تفاصيل التراخيص', 'Licence details')}</Link></div>
          </section>
          {p.updates.length > 0 && <section className="mt-9"><h2 className="text-xl">{t('سجل التحديثات', 'Update log')}</h2><ol className="mt-4 space-y-4 border-s-2 border-tint ps-5">{p.updates.map((x) => <li key={x.id}><p className="num text-sm text-muted"><b className="text-ink">{t('الإصدار', 'Version')} {x.version}</b> · {date(x.createdAt, l)}</p><p className="text-[15px] whitespace-pre-line">{x.notes}</p></li>)}</ol></section>}
          <section className="mt-12" id="reviews">
            <h2 className="text-xl">{t('تقييمات المشترين', 'Buyer reviews')}</h2>
            {p.ratingCount === 0 ? <p className="mt-3 text-[15px] text-muted">{t('لا تقييمات بعد. يظهر هنا رأي كل من اشترى المنتج.', 'No reviews yet. Buyers can review after purchase.')}</p> : <>
              <div className="mt-4 flex items-center gap-8"><div className="text-center"><b className="num font-display text-5xl font-semibold text-ink">{p.ratingAvg.toFixed(1)}</b><p className="num text-[13px] text-muted">{count(p.ratingCount, l, ['تقييم واحد', 'تقييمان', 'تقييمات', 'تقييمًا'], ['review', 'reviews'])}</p></div><div className="max-w-xs flex-1 space-y-1">{dist.map(([n, k]) => <div key={n} className="num flex items-center gap-2 text-[13px] text-muted">{n}<div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EADBCB]"><div className="h-full rounded-full bg-[#B85C38]" style={{ width: `${(k / Math.max(1, reviews.length)) * 100}%` }} /></div><span className="w-5">{k}</span></div>)}</div></div>
              <ul className="mt-6 divide-y border-t">{reviews.filter((r) => r.body || r.imageIds.length).map((r) => <li key={r.id} className="py-5"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="text-[15px] font-semibold text-ink">{r.user.name.split(' ')[0]}</b><Tag tone="good"><BadgeCheck size={13} />{t('مشترٍ موثّق', 'Verified buyer')}</Tag><Stars value={r.rating} /><span className="num text-[13px] text-muted">{date(r.createdAt, l)}</span></div><p className="mt-2 text-[15px] whitespace-pre-line" dir="auto">{r.body}</p>{r.imageIds.length > 0 && <div className="mt-3 flex gap-2">{r.imageIds.map((i) => <a key={i} href={`/api/img/${i}?v=2&w=1600`} target="_blank"><img src={`/api/img/${i}?v=2&w=160`} alt={t('صورة من المشتري', 'Buyer photo')} className="size-20 rounded-xl border object-cover" /></a>)}</div>}{u && u.id !== r.userId && <details className="mt-2"><summary className="inline-flex min-h-9 items-center gap-1.5 text-[13px] text-muted hover:text-bad"><Flag size={14} />{t('إبلاغ', 'Report')}</summary><ActionForm action={reportReview} className="mt-2 flex max-w-md gap-2"><input type="hidden" name="id" value={r.id} /><input name="reason" required className="input" placeholder={t('سبب البلاغ', 'Reason')} aria-label={t('سبب البلاغ', 'Reason')} /><Submit className="btn-line">{t('إرسال', 'Send')}</Submit></ActionForm></details>}</li>)}</ul></>}
          </section>
        </div>
        <aside className="max-lg:hidden"><div className="sticky top-36"><Head /></div></aside>
      </div>
      {more.length > 0 && <section className="mt-16"><SectionHead title={t(`المزيد من ${p.store.name}`, `More from ${p.store.name}`)} href={`/${p.store.slug}`} more={t('زيارة المتجر', 'Visit store')} /><Grid>{more.map((x) => <ProductCard key={x.id} p={x} fav={fav.has(x.id)} />)}</Grid></section>}
      {like.length > 0 && <section className="mt-16"><SectionHead title={t('منتجات مشابهة', 'Similar products')} /><Grid>{like.map((x) => <ProductCard key={x.id} p={x} fav={fav.has(x.id)} />)}</Grid></section>}
      {live && <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 border-t bg-white px-4 py-2.5 lg:hidden"><b className="num shrink-0 font-display text-lg text-ink">{c.price ? sar(c.price, l) : t('مجاني', 'Free')}</b><div className="flex-1">{stock === 0 ? sold : owned && !again ? <Link href="/account/library" className="btn-primary w-full">{t('افتح في مكتبتك', 'Open in library')}</Link> : <BuyButton id={p.id} label={c.price ? t('شراء الآن', 'Buy now') : t('احصل عليه مجانًا', 'Get it free')} />}</div></div>}
    </div>
  );
  function Head() {
    return (
      <div className="max-lg:mt-6">
        <h1 className="text-2xl sm:text-[28px]">{titleOf(p!, l)}{p!.isDemo && <span className="ms-2 align-middle"><Tag>{t('منتج تجريبي', 'Sample')}</Tag></span>}</h1>
        <p className="mt-2 text-base text-muted">{p!.summary}</p>
        <div className="num mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">{p!.ratingCount > 0 && <a href="#reviews"><Stars value={p!.ratingAvg} n={p!.ratingCount} /></a>}<span>{salesLabel(p!.salesCount, l)}</span></div>
        <Panel className="mt-5">
          <div className="num flex flex-wrap items-baseline gap-x-3"><b className="font-display text-[32px] font-semibold text-ink">{c.price ? sar(c.price, l) : t('مجاني', 'Free')}</b>{c.was != null && <><s className="text-muted">{sar(c.was, l)}</s><Tag tone="bad">{t(`خصم ${c.off}%`, `${c.off}% off`)}</Tag></>}</div>
          {c.was != null && low && <p className="num text-[13px] text-muted">{t('أقل سعر خلال 30 يومًا:', 'Lowest price in 30 days:')} {sar(Math.min(low.price, c.price), l)}</p>}
          {c.endsAt && <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">{t('ينتهي العرض خلال', 'Sale ends in')}<Countdown to={c.endsAt.toISOString()} /></div>}
          {live && <div className="mt-5 grid gap-2.5">{buy}</div>}
          <div className="mt-3 flex items-center gap-2"><FavButton id={p!.id} on={fav.has(p!.id)} className="!size-11 !rounded-xl" /><ShareButton title={p!.title} url={`${env.appUrl}/product/${encodeURIComponent(p!.slug)}`} className="btn-line flex-1" /></div>
          <dl className="mt-5 divide-y border-t text-sm">{facts.map(([I, k, v]) => <div key={k} className="flex items-center gap-2.5 py-2.5"><I size={17} className="shrink-0 text-primary" /><dt className="text-muted">{k}</dt><dd className="num ms-auto text-end font-medium text-ink" dir="auto">{v}</dd></div>)}</dl>
        </Panel>
        <Link href={`/${p!.store.slug}`} className="card mt-4 flex items-center gap-3 p-4 transition hover:border-primary/40"><StoreLogo s={p!.store} size={52} /><div className="min-w-0 flex-1"><p className="flex items-center gap-1 font-display font-semibold text-ink">{p!.store.name}{p!.store.verifiedAt && <BadgeCheck size={17} className="text-primary" aria-label={t('بائع موثّق', 'Verified seller')} />}</p><div className="num flex gap-3 text-[13px] text-muted">{st.reviews > 0 && <Stars value={st.rating} n={st.reviews} />}<span>{salesLabel(st.sales, l)}</span></div></div><span className="text-sm font-semibold text-primary">{t('المتجر', 'Store')}</span></Link>
        <Link href={`/report?product=${encodeURIComponent(p!.slug)}`} className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[13px] text-muted hover:text-bad"><Flag size={14} />{t('الإبلاغ عن هذا المنتج', 'Report this product')}</Link>
      </div>
    );
  }
}
