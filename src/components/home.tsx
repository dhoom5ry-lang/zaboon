import Link from 'next/link';
import type { ReactNode } from 'react';
import { BadgeCheck, Download, Headphones, Layers, ShieldCheck } from 'lucide-react';
import { db } from '@/lib/db';
import { getT } from '@/lib/i18n';
import { byIds, favoriteIds, list, onSale, recommended, storeStats, trending, type CardProduct } from '@/lib/catalog';
import { LIVE } from '@/lib/orders';
import { currentPrice, productsLabel } from '@/lib/format';
import type { Banner, HomeSection } from '@/generated/prisma/client';
import { ActionForm, Countdown, Submit } from './client';
import { Cover } from './cover';
import { AppIcon, Crown, MARK } from './brand';
import { Icon } from './icons';
import { Grid, Price, ProductArt, ProductCard, ProductRow, SectionHead, Stars, StoreLogo, titleOf, Toggle } from './ui';
import { subscribe } from '@/actions/shop';

function Scene({ scene, items }: { scene: string; items: CardProduct[] }) {
  if (scene === 'crown') return (
    <div className="relative size-full">
      <svg viewBox="8 6 48 50" className="absolute inset-x-0 -bottom-[9%] mx-auto h-[104%]" fill="currentColor" aria-hidden><g opacity=".95">{MARK}</g></svg>
      {items.slice(0, 2).map((p, i) => <div key={p.id} className={`absolute aspect-[4/3] w-[40%] overflow-hidden rounded-2xl border-4 border-white shadow-lift ${i ? 'end-[2%] bottom-[12%] rotate-6' : 'start-[2%] top-[16%] -rotate-6'}`}><ProductArt p={p} /></div>)}
    </div>
  );
  if (scene === 'fan') return <div className="relative size-full">{items.slice(0, 3).map((p, i) => <div key={p.id} className="absolute inset-x-0 top-1/2 mx-auto aspect-[4/3] w-[62%] overflow-hidden rounded-3xl border-[5px] border-white shadow-lift" style={{ transform: `translate(${[-24, 24, 0][i]}%, calc(-50% + ${[-18, -10, 12][i]}%)) rotate(${[-11, 10, -2][i]}deg)` }}><ProductArt p={p} /></div>)}</div>;
  const cols = [0, 1, 2].map((c) => items.filter((_, i) => i % 3 === c));
  return (
    <div className="absolute -inset-y-24 inset-x-0 grid rotate-[8deg] scale-110 grid-cols-3 gap-4 ltr:-rotate-[8deg]" aria-hidden>
      {cols.map((c, i) => <div key={i} className="overflow-visible"><div className={`flex flex-col gap-4 ${i === 1 ? 'drift-rev' : 'drift'}`}>{[...c, ...c].map((p, k) => <div key={k} className="aspect-[4/3] shrink-0 overflow-hidden rounded-2xl"><ProductArt p={p} /></div>)}</div></div>)}
    </div>
  );
}
export async function BannerSlide({ b, items }: { b: Banner; items: CardProduct[] }) {
  const { t } = await getT();
  const light = b.theme === 'light';
  return (
    <div className={`relative grid h-full min-h-[480px] overflow-hidden rounded-3xl lg:min-h-[440px] lg:grid-cols-[1.05fr_1fr] ${light ? 'bg-tint text-ink' : b.theme === 'ink' ? 'bg-ink text-white' : 'bg-primary text-white'}`}>
      <div className="relative z-10 flex flex-col justify-center p-7 pb-2 sm:p-12 lg:pe-4">
        <Crown size={34} className={light ? 'text-primary' : 'text-white/90'} />
        <h2 className={`mt-4 text-[28px] leading-[1.3] font-semibold sm:text-[40px] ${light ? '' : '!text-white'}`}>{t(b.titleAr, b.titleEn)}</h2>
        {b.textAr && <p className={`mt-3 max-w-[44ch] text-base sm:text-lg ${light ? 'text-muted' : 'text-white/85'}`}>{t(b.textAr, b.textEn)}</p>}
        {b.ctaAr && <div className="mt-6"><Link href={b.href} draggable={false} className={light ? 'btn-primary' : 'btn bg-white text-ink hover:bg-tint'}>{t(b.ctaAr, b.ctaEn)}</Link></div>}
      </div>
      <div className={`relative min-h-[200px] overflow-hidden ${b.scene === 'market' && !b.imageId ? 'lg:ltr:[mask-image:linear-gradient(to_right,transparent,#000_22%)] lg:rtl:[mask-image:linear-gradient(to_left,transparent,#000_22%)]' : 'max-lg:mx-4'}`}>{b.imageId ? <img src={`/api/img/${b.imageId}?w=1600`} alt="" draggable={false} className="absolute inset-0 size-full object-cover" /> : <Scene scene={b.scene} items={items} />}</div>
    </div>
  );
}

const PERKS = [[Download, 'تحميل فوري', 'Instant download', 'ملفاتك في مكتبتك بعد الدفع مباشرة', 'Files land in your library after payment'], [ShieldCheck, 'دفع آمن', 'Secure payment', 'بيانات بطاقتك لا تمر بخوادمنا', 'Card details never reach our servers'], [Layers, 'منتجات متنوعة', 'Wide variety', 'من القوالب إلى الأكواد والدورات', 'From templates to code and courses'], [BadgeCheck, 'بائعون موثوقون', 'Vetted sellers', 'كل متجر ومنتج يمر بمراجعة', 'Every store and product is reviewed'], [Headphones, 'دعم العملاء', 'Support', 'تذكرة واحدة ونتابعها معك', 'One ticket and we follow through']] as const;
export const AUDIENCES: [string, string, string, string][] = [['owners', 'Rocket', 'لأصحاب المشاريع', 'Business owners'], ['designers', 'PenTool', 'للمصممين', 'Designers'], ['creators', 'Clapperboard', 'لصناع المحتوى', 'Content creators'], ['students', 'GraduationCap', 'للطلاب', 'Students'], ['developers', 'Code', 'للمطورين', 'Developers'], ['marketers', 'Megaphone', 'للمسوقين', 'Marketers'], ['stores', 'Store', 'لأصحاب المتاجر', 'Online stores']];

const Rail = ({ children }: { children: ReactNode }) => <div className="scroller -mx-4 scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 [&>*]:w-[74%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[280px]">{children}</div>;

export async function Section({ s }: { s: HomeSection }) {
  const { t, locale: l } = await getT();
  const fav = await favoriteIds();
  const title = t(s.titleAr, s.titleEn), sub = t(s.subtitleAr, s.subtitleEn), all = t('عرض الكل', 'View all');
  const box = (c: ReactNode, cls = '') => <section className={`wrap mt-14 sm:mt-20 ${cls}`}>{c}</section>;
  const cards = (ps: CardProduct[]) => ps.map((p) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} />);
  const cfg = s.config as { productIds?: string[]; collection?: string };

  switch (s.type) {
    case 'perks': return <section className="wrap mt-8"><ul className="scroller !gap-0 rounded-2xl border bg-white !pb-0 lg:grid lg:grid-cols-5">{PERKS.map(([I, a, e, da, de]) => <li key={e} className="flex w-[70%] shrink-0 items-center gap-3 border-e p-4 last:border-e-0 sm:w-64 lg:w-auto"><I size={26} strokeWidth={1.6} className="shrink-0 text-primary" /><div><b className="block text-[15px] font-semibold text-ink">{t(a, e)}</b><span className="text-[13px] leading-snug text-muted">{t(da, de)}</span></div></li>)}</ul></section>;
    case 'categories': {
      const cats = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { position: 'asc' }, include: { _count: { select: { products: { where: LIVE } } }, children: { include: { _count: { select: { products: { where: LIVE } } } } } } });
      const total = (c: (typeof cats)[number]) => c._count.products + c.children.reduce((a, x) => a + x._count.products, 0);
      const big = cats.slice(0, 4), rest = cats.slice(4);
      return box(<><SectionHead title={title} sub={sub} href="/explore" more={all} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{big.map((c) => <Link key={c.id} href={`/explore?category=${c.slug}`} className="card group overflow-hidden transition hover:shadow-lift"><div className="aspect-[16/10] overflow-hidden"><div className="size-full transition duration-500 group-hover:scale-105"><Cover kind={c.cover} title={t(c.nameAr, c.nameEn)} style={`${['royal', 'sand', 'ink', 'mist'][big.indexOf(c)]}|${t(c.nameAr, c.nameEn).split(' ').slice(0, 2).join(' ')}`} /></div></div><div className="p-4"><h3 className="text-base">{t(c.nameAr, c.nameEn)}</h3><p className="num text-[13px] text-muted">{productsLabel(total(c), l)}</p></div></Link>)}</div>
        <div className="mt-3 grid auto-cols-[62%] grid-flow-col grid-rows-2 gap-3 overflow-x-auto pb-1 [scrollbar-width:none] sm:mt-4 sm:auto-cols-[230px] lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4 lg:grid-rows-none">{rest.map((c) => <Link key={c.id} href={`/explore?category=${c.slug}`} className="flex min-h-16 items-center gap-3 rounded-2xl border bg-white px-4 py-3 transition hover:border-primary/40 hover:bg-tint"><Icon name={c.icon} size={22} className="shrink-0 text-primary" /><span className="text-[15px] leading-snug font-medium text-ink">{t(c.nameAr, c.nameEn)}</span></Link>)}</div></>);
    }
    case 'best': {
      const ps = await list({ salesCount: { gt: 0 }, price: { gt: 0 } }, [{ salesCount: 'desc' }, { ratingAvg: 'desc' }], 7);
      if (ps.length < 3) return null;
      const [a, ...o] = ps;
      return box(<><SectionHead title={title} sub={sub} href="/explore?sort=best" more={all} />
        <div className="grid gap-3 sm:gap-5 lg:grid-cols-[1.15fr_2fr]">
          <article className="group card relative flex flex-col overflow-hidden transition hover:shadow-lift"><div className="relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:flex-1"><ProductArt p={a} w={800} /><span className="absolute start-4 top-4 inline-flex items-center gap-2 rounded-xl bg-ink px-3 py-1.5 font-display text-sm font-semibold text-white"><Crown size={18} />{t('الأول مبيعًا', 'Number one')}</span></div><div className="p-5"><p className="text-[13px] text-muted">{a.store.name}</p><h3 className="mt-1 text-lg"><Link href={`/product/${a.slug}`} className="after:absolute after:inset-0">{titleOf(a, l)}</Link></h3><p className="mt-1 line-clamp-2 text-[15px] text-muted">{a.summary}</p><div className="mt-3 flex items-center justify-between"><Price p={a} l={l} size="text-xl" />{a.ratingCount > 0 && <Stars value={a.ratingAvg} n={a.ratingCount} />}</div></div></article>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">{o.map((p, i) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} rank={i + 2} />)}</div>
        </div></>);
    }
    case 'picks': {
      const ps = await list({ editorsPick: true }, { updatedAt: 'desc' }, 3);
      if (!ps.length) return null;
      return <section className="mt-14 bg-tint py-12 sm:mt-20 sm:py-16"><div className="wrap"><SectionHead title={title} sub={sub} href="/explore?pick=1" more={all} /><div className="grid gap-5 md:grid-cols-3">{ps.map((p) => <article key={p.id} className="group relative"><div className="aspect-[4/3] overflow-hidden rounded-3xl"><div className="size-full transition duration-500 group-hover:scale-[1.03]"><ProductArt p={p} w={800} /></div></div><h3 className="mt-4 text-lg"><Link href={`/product/${p.slug}`} className="after:absolute after:inset-0">{titleOf(p, l)}</Link></h3><p className="mt-1 line-clamp-2 text-[15px] text-muted">{p.summary}</p><div className="mt-2"><Price p={p} l={l} /></div></article>)}</div></div></section>;
    }
    case 'new': { const ps = await list({}, { publishedAt: 'desc' }, 8); return ps.length ? box(<><SectionHead title={title} sub={sub} href="/explore?sort=new" more={all} /><Grid>{cards(ps)}</Grid></>) : null; }
    case 'deals': {
      const ps = await list(onSale(), { saleEndsAt: { sort: 'asc', nulls: 'last' } }, 8);
      if (!ps.length) return null;
      const end = ps.map((p) => currentPrice(p).endsAt).filter((d): d is Date => !!d).sort((a, b) => +a - +b)[0];
      return <section className="mt-14 overflow-hidden bg-ink py-12 sm:mt-20 sm:py-16"><div className="wrap"><div className="flex flex-wrap items-center justify-between gap-x-8"><div className="flex-1"><SectionHead dark title={title} sub={sub} href="/explore?sale=1" more={all} /></div>{end && <div className="mb-6 flex items-center gap-3 text-sm text-white/80"><span>{t('أقرب عرض ينتهي خلال', 'Next deal ends in')}</span><Countdown dark to={end.toISOString()} /></div>}</div><Rail>{cards(ps)}</Rail></div></section>;
    }
    case 'stores': {
      const ss = await db.store.findMany({ where: { status: 'APPROVED', featured: true }, take: 3, include: { products: { where: { status: 'APPROVED' }, orderBy: { salesCount: 'desc' }, take: 3, include: { category: true, images: { take: 1, orderBy: { position: 'asc' } } } } } });
      if (!ss.length) return null;
      const st = await Promise.all(ss.map((x) => storeStats(x.id)));
      return box(<><SectionHead title={title} sub={sub} href="/stores" more={all} /><div className="grid gap-4 md:grid-cols-3 md:gap-5">{ss.map((x, i) => <Link key={x.id} href={`/store/${x.slug}`} className="card group overflow-hidden transition hover:shadow-lift"><div className="grid h-32 grid-cols-3 gap-0.5" style={{ background: x.accent }}>{x.products.map((p) => <div key={p.id} className="overflow-hidden">{p.images[0] ? <img src={`/api/img/${p.images[0].fileId}?w=400`} alt="" className="size-full object-cover" /> : <Cover kind={p.category.cover} title={p.title} style={p.coverStyle} seed={p.id} />}</div>)}</div><div className="p-5 pt-0"><div className="relative z-10 -mt-7"><StoreLogo s={x} /></div><h3 className="mt-3 flex items-center gap-1.5 text-lg">{x.name}{x.verifiedAt && <BadgeCheck size={18} className="text-primary" />}</h3><p className="mt-1 line-clamp-2 min-h-[3.2em] text-[15px] text-muted">{x.description}</p><div className="num mt-3 flex items-center gap-4 text-[13px] text-muted">{st[i].reviews > 0 && <Stars value={st[i].rating} n={st[i].reviews} />}<span>{productsLabel(st[i].products, l)}</span></div></div></Link>)}</div></>);
    }
    case 'trending': { const ps = await trending(10); return ps.length >= 4 ? box(<><SectionHead title={title} sub={sub} /><Rail>{cards(ps)}</Rail></>) : null; }
    case 'foryou': { const ps = await recommended(8); return ps.length >= 3 ? box(<><SectionHead title={title} sub={sub} /><Grid>{cards(ps.slice(0, ps.length >= 8 ? 8 : 4))}</Grid></>) : null; }
    case 'free': { const ps = await list({ price: 0 }, { salesCount: 'desc' }, 6); return ps.length ? box(<><SectionHead title={title} sub={sub} href="/explore?free=1" more={all} /><div className="grid gap-3 md:grid-cols-2">{ps.map((p) => <ProductRow key={p.id} p={p} />)}</div></>) : null; }
    case 'audience': return box(<><SectionHead title={title} sub={sub} /><div className="flex flex-wrap gap-3">{AUDIENCES.map(([k, i, a, e]) => <Link key={k} href={`/explore?audience=${k}`} className="inline-flex min-h-14 items-center gap-3 rounded-2xl border bg-white px-5 text-base font-medium text-ink transition hover:border-primary hover:bg-primary hover:text-white"><Icon name={i} size={21} />{t(a, e)}</Link>)}</div></>);
    case 'sell': return box(<div className="relative grid overflow-hidden rounded-3xl bg-primary text-white md:grid-cols-[1.5fr_1fr]"><div className="p-8 sm:p-12"><h2 className="text-2xl !text-white sm:text-[34px]">{title}</h2><p className="mt-3 max-w-[50ch] text-lg text-white/85">{sub}</p><ol className="mt-7 grid gap-x-8 gap-y-4 sm:grid-cols-3">{[['افتح متجرك', 'Open your store'], ['ارفع ملفاتك وسعّرها', 'Upload and price'], ['استلم أرباحك', 'Get paid']].map(([a, e], i) => <li key={e} className="border-t border-white/30 pt-3"><span className="num font-display text-sm text-white/70">{i + 1}</span><b className="block font-semibold">{t(a, e)}</b></li>)}</ol><Link href="/sell" className="btn mt-8 bg-white text-ink hover:bg-tint">{t('ابدأ البيع', 'Start selling')}</Link></div><svg viewBox="10 8 44 46" className="h-full max-h-80 w-full self-end text-white/95 max-md:hidden" fill="currentColor" aria-hidden>{MARK}</svg></div>);
    case 'reviews': {
      const rs = await db.review.findMany({ where: { hidden: false, rating: { gte: 4 }, body: { not: '' }, product: LIVE }, orderBy: { createdAt: 'desc' }, distinct: ['body'], take: 6, include: { user: { select: { name: true } }, product: { select: { title: true, slug: true } } } });
      return rs.length >= 3 ? box(<><SectionHead title={title} sub={sub} /><div className="columns-1 gap-4 md:columns-2 lg:columns-3">{rs.map((r) => <figure key={r.id} className="card mb-4 break-inside-avoid p-5"><Stars value={r.rating} /><blockquote className="mt-2 text-[15px]">{r.body}</blockquote><figcaption className="mt-3 text-[13px] text-muted"><b className="font-medium text-ink">{r.user.name.split(' ')[0]}</b> {t('اشترى', 'bought')} <Link href={`/product/${r.product.slug}`} className="text-primary">{r.product.title}</Link></figcaption></figure>)}</div></>) : null;
    }
    case 'newsletter': return box(<div className="card grid items-center gap-6 p-6 sm:p-9 md:grid-cols-2"><div className="flex items-start gap-4"><AppIcon size={48} /><div><h2 className="text-xl">{title}</h2><p className="mt-1 text-[15px] text-muted">{sub}</p></div></div><ActionForm action={subscribe} reset><div className="flex gap-2"><input className="input" type="email" name="email" required autoComplete="email" dir="ltr" placeholder="name@example.com" aria-label={t('البريد الإلكتروني', 'Email')} /><Submit>{t('اشترك', 'Subscribe')}</Submit></div><Toggle name="consent" label={<span className="text-sm">{t('أوافق على استلام رسائل تسويقية من زَبون، ويمكنني الإلغاء متى شئت.', 'I agree to receive marketing email from ZABOON and can opt out any time.')}</span>} /></ActionForm></div>);
    case 'products': { const ps = await byIds(cfg.productIds ?? []); return ps.length ? box(<><SectionHead title={title} sub={sub} /><Grid>{cards(ps)}</Grid></>) : null; }
    case 'collection': {
      const c = cfg.collection ? await db.collection.findFirst({ where: { slug: cfg.collection, active: true }, include: { items: { orderBy: { position: 'asc' }, take: 8 } } }) : null;
      const ps = c ? await byIds(c.items.map((i) => i.productId)) : [];
      return ps.length ? box(<><SectionHead title={title} sub={sub} href={`/collection/${c!.slug}`} more={all} /><Rail>{cards(ps)}</Rail></>) : null;
    }
  }
  return null;
}
