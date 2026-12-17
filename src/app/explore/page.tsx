import Link from '@/components/link';
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react';
import { db } from '@/lib/db';
import { explore, favoriteIds, logSearch, type Filters } from '@/lib/catalog';
import { getT } from '@/lib/i18n';
import { count } from '@/lib/format';
import { LIVE } from '@/lib/orders';
import { AUDIENCES } from '@/components/home';
import { Empty, Grid, Pager, ProductCard, ProductRow } from '@/components/ui';

type F = Filters & { view?: string };
export async function generateMetadata({ searchParams }: { searchParams: Promise<F> }) {
  const f = await searchParams; const { t } = await getT();
  const c = f.category ? await db.category.findUnique({ where: { slug: f.category } }) : null;
  return { title: f.q ? `${t('نتائج', 'Results for')} ${f.q}` : c ? t(c.nameAr, c.nameEn) : t('استكشف المنتجات', 'Explore products') };
}
export default async function Explore({ searchParams }: { searchParams: Promise<F> }) {
  const raw = await searchParams; const { t, locale: l } = await getT();
  const f = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'string' && v)) as F;
  const [r, cats, fav, types, stores] = await Promise.all([
    explore(f), db.category.findMany({ where: { active: true }, orderBy: { position: 'asc' } }), favoriteIds(),
    db.$queryRaw<{ x: string }[]>`SELECT DISTINCT unnest("fileTypes") x FROM "Product" WHERE "status"='APPROVED' ORDER BY 1`,
    db.store.findMany({ where: { status: 'APPROVED', products: { some: LIVE } }, select: { slug: true, name: true }, orderBy: { name: 'asc' }, take: 200 }),
  ]);
  if (f.q && !f.page) await logSearch(f.q, r.total);
  const cat = cats.find((c) => c.slug === f.category);
  const root = cat?.parentId ? cats.find((c) => c.id === cat.parentId) : cat;
  const url = (p: Partial<F>) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries({ ...f, page: undefined, ...p })) if (v) q.set(k, String(v)); return `/explore?${q}`; };
  const title = f.q ? t(`نتائج البحث عن «${f.q}»`, `Results for "${f.q}"`) : cat ? t(cat.nameAr, cat.nameEn) : f.sale ? t('عروض وتخفيضات', 'Deals') : f.free ? t('منتجات مجانية', 'Free products') : f.pick ? t('مختارات زَبون', 'ZABOON picks') : f.sort === 'new' ? t('وصل حديثًا', 'New arrivals') : t('استكشف المنتجات', 'Explore products');
  const name = (c: { nameAr: string; nameEn: string }) => t(c.nameAr, c.nameEn);
  const sorts: [string, string][] = [...(f.q ? [['', t('الأكثر صلة', 'Most relevant')] as [string, string]] : []), [f.q ? 'best' : '', t('الأكثر مبيعًا', 'Best selling')], ['new', t('الأحدث', 'Newest')], ['rating', t('الأعلى تقييمًا', 'Top rated')], ['cheap', t('السعر: الأقل أولًا', 'Price: low to high')], ['expensive', t('السعر: الأعلى أولًا', 'Price: high to low')]];
  const active = ['q', 'category', 'min', 'max', 'rating', 'type', 'store', 'free', 'sale', 'audience', 'pick'].filter((k) => f[k as keyof F]).length;
  const form = (
    <form action="/explore" className="space-y-5">
      {f.q && <input type="hidden" name="q" value={f.q} />}{f.sort && <input type="hidden" name="sort" value={f.sort} />}{f.view && <input type="hidden" name="view" value={f.view} />}{f.pick && <input type="hidden" name="pick" value="1" />}
      <label className="block"><span className="label">{t('التصنيف', 'Category')}</span><select name="category" defaultValue={f.category ?? ''} className="input"><option value="">{t('كل التصنيفات', 'All')}</option>{cats.filter((c) => !c.parentId).map((c) => [<option key={c.id} value={c.slug}>{name(c)}</option>, ...cats.filter((k) => k.parentId === c.id).map((k) => <option key={k.id} value={k.slug}>{'   '}{name(k)}</option>)])}</select></label>
      <fieldset><legend className="label">{t('السعر (ر.س)', 'Price (SAR)')}</legend><div className="flex items-center gap-2"><input name="min" inputMode="numeric" defaultValue={f.min} placeholder={t('من', 'Min')} aria-label={t('أقل سعر', 'Minimum')} className="input num" /><input name="max" inputMode="numeric" defaultValue={f.max} placeholder={t('إلى', 'Max')} aria-label={t('أعلى سعر', 'Maximum')} className="input num" /></div></fieldset>
      <label className="block"><span className="label">{t('التقييم', 'Rating')}</span><select name="rating" defaultValue={f.rating ?? ''} className="input"><option value="">{t('أي تقييم', 'Any')}</option>{['4.5', '4', '3'].map((n) => <option key={n} value={n}>{t(`${n} فأعلى`, `${n} and up`)}</option>)}</select></label>
      <label className="block"><span className="label">{t('نوع الملف', 'File type')}</span><select name="type" defaultValue={f.type ?? ''} className="input"><option value="">{t('كل الأنواع', 'All')}</option>{types.map((x) => <option key={x.x}>{x.x}</option>)}</select></label>
      <label className="block"><span className="label">{t('البائع', 'Seller')}</span><select name="store" defaultValue={f.store ?? ''} className="input"><option value="">{t('كل المتاجر', 'All stores')}</option>{stores.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
      <label className="block"><span className="label">{t('مناسب لـ', 'Made for')}</span><select name="audience" defaultValue={f.audience ?? ''} className="input"><option value="">{t('الجميع', 'Everyone')}</option>{AUDIENCES.map(([k, , a, e]) => <option key={k} value={k}>{t(a.replace(/^لل/, 'ال').replace(/^ل/, ''), e)}</option>)}</select></label>
      <div className="space-y-1">{([['free', t('المجانية فقط', 'Free only')], ['sale', t('المخفّضة فقط', 'On sale only')]] as const).map(([k, v]) => <label key={k} className="flex min-h-11 items-center gap-3 text-[15px]"><input type="checkbox" name={k} value="1" defaultChecked={!!f[k]} className="size-5 accent-[var(--color-primary)]" />{v}</label>)}</div>
      <div className="flex gap-2"><button className="btn-primary flex-1">{t('تطبيق', 'Apply')}</button>{active > 0 && <Link href="/explore" className="btn-line">{t('مسح', 'Clear')}</Link>}</div>
    </form>
  );
  return (
    <div className="wrap pt-8">
      <h1 className="text-2xl sm:text-[30px]">{title}</h1>
      <p className="num mt-1 text-[15px] text-muted">{r.fuzzy ? t('لم نجد تطابقًا تامًا. هذه أقرب النتائج لما كتبت.', 'No exact match. These are the closest results.') : cat ? t(cat.descriptionAr, cat.descriptionEn) || count(r.total, l, ['منتج واحد', 'منتجان', 'منتجات', 'منتجًا'], ['product', 'products']) : count(r.total, l, ['منتج واحد', 'منتجان', 'منتجات', 'منتجًا'], ['product', 'products'])}</p>
      {root && cats.some((c) => c.parentId === root.id) && <div className="scroller mt-4 !gap-2"><Link href={url({ category: root.slug })} className={`chip shrink-0 ${cat === root ? 'chip-on' : ''}`}>{t('الكل', 'All')}</Link>{cats.filter((c) => c.parentId === root.id).map((c) => <Link key={c.id} href={url({ category: c.slug })} className={`chip shrink-0 ${cat === c ? 'chip-on' : ''}`}>{name(c)}</Link>)}</div>}
      <div className="mt-6 grid gap-6 lg:grid-cols-[264px_1fr]">
        <aside className="hidden lg:block"><div className="card sticky top-36 max-h-[calc(100vh-10rem)] overflow-y-auto p-5">{form}</div></aside>
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <details className="w-full lg:hidden"><summary className="btn-line w-full"><SlidersHorizontal size={18} />{t('تصفية النتائج', 'Filters')}{active > 0 && <span className="num badge bg-tint text-primary">{active}</span>}</summary><div className="card mt-3 p-5">{form}</div></details>
            <nav className="scroller min-w-0 flex-1 !gap-2 !pb-0" aria-label={t('الترتيب', 'Sort')}>{sorts.map(([k, v]) => <Link key={v} href={url({ sort: k })} scroll={false} className={`chip shrink-0 ${(f.sort ?? '') === k || (f.sort === 'best' && !k && !f.q) ? 'chip-on' : ''}`}>{v}</Link>)}</nav>
            <div className="flex rounded-xl border bg-white p-0.5">{([['', LayoutGrid, t('شبكة', 'Grid')], ['list', List, t('قائمة', 'List')]] as const).map(([k, I, v]) => <Link key={k} href={url({ view: k })} scroll={false} aria-label={v} aria-current={(f.view ?? '') === k} className={`grid size-9 place-items-center rounded-lg ${(f.view ?? '') === k ? 'bg-tint text-primary' : 'text-muted'}`}><I size={18} /></Link>)}</div>
          </div>
          {r.items.length === 0 ? <Empty icon="Package" title={t('لا نتائج بهذه المواصفات', 'Nothing matches')} text={t('جرّب كلمة أعم، أو خفّف عوامل التصفية.', 'Try a broader word or remove some filters.')}><Link href="/explore" className="btn-primary">{t('عرض كل المنتجات', 'Show all products')}</Link></Empty>
            : f.view === 'list' ? <div className="grid gap-3">{r.items.map((p) => <ProductRow key={p.id} p={p} />)}</div> : <Grid className="lg:!grid-cols-3">{r.items.map((p) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} />)}</Grid>}
          <Pager l={l} page={r.page} pages={r.pages} href={(n) => url({ page: String(n) })} />
        </div>
      </div>
    </div>
  );
}
