import { BOT_VISITOR } from '@/lib/monitor';
import Link from '@/components/link';
import { notFound, redirect } from 'next/navigation';
import { BadgeCheck } from 'lucide-react';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { getUser, visitorId, visitSource } from '@/lib/auth';
import { explore, favoriteIds, list, storeStats } from '@/lib/catalog';
import { count, date, num, productsLabel, salesLabel } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { FollowButton, ShareButton } from '@/components/client';
import { Symbol } from '@/components/brand';
import { Empty, Grid, Pager, ProductCard, SectionHead, Stars, StoreLogo } from '@/components/ui';
import { readPage } from '@/lib/store-page';
import { StoreBar, StoreBlocks, StoreHero, storeBackground } from '@/components/store-sections';

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ category?: string; page?: string }> };
const get = (slug: string) => db.store.findFirst({ where: { slug: decodeURIComponent(slug), status: 'APPROVED' } });
export async function generateMetadata({ params }: P) { const s = await get((await params).slug); return s ? { title: s.name, description: s.description, robots: s.isDemo ? { index: false } : undefined } : {}; }
const SOCIAL: Record<string, [string, string]> = { x: ['X', 'https://x.com/'], instagram: ['Instagram', 'https://instagram.com/'], tiktok: ['TikTok', 'https://tiktok.com/@'], youtube: ['YouTube', 'https://youtube.com/@'], behance: ['Behance', 'https://behance.net/'] };

export default async function StorePage({ params, searchParams }: P) {
  const [s, q, u, { t, locale: l }] = [await get((await params).slug), await searchParams, await getUser(), await getT()];
  if (!s) {
    const moved = await db.store.findFirst({ where: { oldSlugs: { has: decodeURIComponent((await params).slug) }, status: 'APPROVED' }, select: { slug: true } });
    if (moved) redirect(`/${encodeURIComponent(moved.slug)}`);
    notFound();
  }
  if (u?.id !== s.ownerId && (await visitorId()) !== BOT_VISITOR) await db.storeVisit.createMany({ data: { storeId: s.id, visitor: await visitorId(), day: new Date(), source: await visitSource() }, skipDuplicates: true });
  const [st, fav, best, all, cats, follow] = await Promise.all([storeStats(s.id), favoriteIds(), list({ storeId: s.id, featured: true }, [{ position: 'asc' }, { salesCount: 'desc' }], 4), explore({ store: s.slug, category: q.category, page: q.page }),
    db.category.findMany({ where: { products: { some: { storeId: s.id, status: 'APPROVED' } } }, orderBy: { position: 'asc' } }), u ? db.follow.findUnique({ where: { userId_storeId: { userId: u.id, storeId: s.id } } }) : null]);
  const base = `/${s.slug}`, page = readPage(s.page), hero = page.hero.size !== 'none' && !q.category && !q.page, bg = storeBackground(page);
  return (
    <>
      <StoreBar page={page} accent={s.accent} />
      {hero ? <StoreHero page={page} accent={s.accent} cover={s.coverFileId} name={s.name} logo={<StoreLogo s={s} size={84} />} /> : <div className="relative h-40 overflow-hidden sm:h-60" style={{ background: s.accent }}>{s.coverFileId ? <img src={`/api/img/${s.coverFileId}?v=2&w=1600`} alt="" className="size-full object-cover" /> : <Symbol className="absolute -bottom-10 end-[6%] h-[150%] text-white/15" dot="rgb(255 255 255 / .15)" />}</div>}
      <div style={bg} className={bg ? 'pb-16' : ''}>
      <div className="wrap">
        <div className={`relative flex flex-wrap items-end gap-x-5 gap-y-4 ${hero ? 'pt-6' : '-mt-12'}`}>{!hero && <div className="rounded-[22px] border-4 border-paper"><StoreLogo s={s} size={96} /></div>}<div className="flex gap-2 sm:order-last sm:ms-auto">{u?.id === s.ownerId ? <Link href="/seller/store" className="btn-line">{t('تعديل المتجر', 'Edit store')}</Link> : <FollowButton id={s.id} on={!!follow} />}<ShareButton title={s.name} url={`${env.appUrl}/${encodeURIComponent(s.slug)}`} /></div></div>
        <h1 className="mt-4 flex items-center gap-2 text-2xl sm:text-3xl">{s.name}{s.verifiedAt && <span className="inline-flex items-center gap-1 rounded-lg bg-tint px-2 py-1 font-sans text-[13px] font-medium text-primary"><BadgeCheck size={16} />{t('بائع موثّق', 'Verified')}</span>}</h1>
        <p className="mt-2 max-w-[65ch] text-base text-muted">{s.description}</p>
        <dl className="num mt-4 flex flex-wrap gap-x-7 gap-y-2 text-[15px] text-ink">{st.reviews > 0 && <div><Stars value={st.rating} n={st.reviews} size={17} /></div>}<div>{productsLabel(st.products, l)}</div><div>{salesLabel(st.sales, l)}</div><div>{num(st.followers)} {t('متابع', 'followers')}</div><div>{t('انضم', 'Joined')} {date(s.approvedAt ?? s.createdAt, l)}</div></dl>
        <div className="mt-3 flex flex-wrap gap-2">{Object.entries(s.socials as Record<string, string>).filter(([k]) => SOCIAL[k]).map(([k, v]) => <a key={k} href={SOCIAL[k][1] + v} target="_blank" rel="noopener noreferrer nofollow" className="chip">{SOCIAL[k][0]}</a>)}</div>
        <StoreBlocks page={q.category || q.page ? { ...page, blocks: [{ id: 'products', type: 'products' }] } : page} accent={s.accent} slots={{ featured: best.length > 1 ? <section className="mt-10"><SectionHead title={t('منتجات مميزة', 'Featured')} /><Grid>{best.map((p) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} />)}</Grid></section> : null, products: <section className="mt-12"><SectionHead title={t('كل المنتجات', 'All products')} sub={count(all.total, l, ['منتج واحد', 'منتجان', 'منتجات', 'منتجًا'], ['product', 'products'])} />{cats.length > 1 && <div className="scroller mb-4 !gap-2"><Link scroll={false} href={base} className={`chip shrink-0 ${!q.category ? 'chip-on' : ''}`}>{t('الكل', 'All')}</Link>{cats.map((c) => <Link scroll={false} key={c.id} href={`${base}?category=${c.slug}`} className={`chip shrink-0 ${q.category === c.slug ? 'chip-on' : ''}`}>{t(c.nameAr, c.nameEn)}</Link>)}</div>}{all.items.length ? <Grid>{all.items.map((p) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} />)}</Grid> : <Empty title={t('لا منتجات منشورة بعد', 'Nothing published yet')} text={t('تابع المتجر ليصلك إشعار عند نشر أول منتج.', 'Follow to hear about the first product.')} />}<Pager l={l} page={all.page} pages={all.pages} href={(n) => `${base}?${q.category ? `category=${q.category}&` : ''}page=${n}`} /></section> }} />
      </div>
      </div>
    </>
  );
}
