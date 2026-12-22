'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from '@/components/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { Bell, Clock, Compass, Globe, Heart, House, LayoutGrid, LibraryBig, Menu, Search, ShoppingCart, Store, TrendingUp, User, X } from 'lucide-react';
import { Icon } from './icons';
import { Cover } from './cover';
import { AppIcon } from './brand';
import { useT } from './client';
import { setLocale } from '@/actions/auth';
import { clearSearches } from '@/actions/shop';
import { sar } from '@/lib/format';

export type NavCat = { slug: string; name: string; desc: string; icon: string; children: { slug: string; name: string }[]; featured: { slug: string; title: string; cover: string; style: string | null; image: string | null; price: string }[] };
type Sug = { recent?: string[]; popular?: string[]; fuzzy?: boolean; products?: { title: string; titleEn: string | null; slug: string; price: number; cover: string; icon: string }[]; stores?: { name: string; slug: string }[]; categories?: { nameAr: string; nameEn: string; slug: string }[] };

export function SearchBox({ autoFocus, onGo }: { autoFocus?: boolean; onGo?: () => void }) {
  const { t, locale } = useT(); const r = useRouter(); const [q, set] = useState(''); const [open, setOpen] = useState(false); const [s, setS] = useState<Sug>({}); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const c = new AbortController();
    const id = setTimeout(() => fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((x) => x.json()).then(setS).catch(() => {}), q ? 160 : 0);
    return () => { clearTimeout(id); c.abort(); };
  }, [q, open]);
  useEffect(() => { const f = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, []);
  const go = (url: string) => { setOpen(false); onGo?.(); r.push(url); };
  const find = (v: string) => { set(v); go(`/explore?q=${encodeURIComponent(v)}`); };
  const any = s.products?.length || s.stores?.length || s.categories?.length || s.recent?.length || s.popular?.length;
  const row = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-[15px] hover:bg-tint';
  return (
    <div ref={box} className="relative w-full">
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) find(q.trim()); }}>
        <Search size={19} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !rounded-2xl !bg-paper !ps-11 !pe-24" type="search" enterKeyHint="search" autoFocus={autoFocus} value={q} maxLength={80} onFocus={() => setOpen(true)} onChange={(e) => { set(e.target.value); setOpen(true); }} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)} placeholder={t('ابحث عن قالب، كتاب، خط، أو متجر', 'Search templates, books, fonts or stores')} aria-label={t('بحث', 'Search')} />
        <button className="btn-primary btn-sm absolute end-1.5 top-1/2 -translate-y-1/2">{t('بحث', 'Search')}</button>
      </form>
      {open && !!any && (
        <div className="rise absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border bg-white p-2 shadow-lift">
          {s.fuzzy && !!s.products?.length && <p className="px-3 pt-2 text-[13px] text-muted">{t('لم نجد تطابقًا تامًا. هذه أقرب النتائج:', 'No exact match. Closest results:')}</p>}
          {s.categories?.map((c) => <button key={c.slug} type="button" className={row} onClick={() => go(`/explore?category=${c.slug}`)}><LayoutGrid size={18} className="text-primary" />{locale === 'ar' ? c.nameAr : c.nameEn}</button>)}
          {s.stores?.map((c) => <button key={c.slug} type="button" className={row} onClick={() => go(`/${c.slug}`)}><Store size={18} className="text-primary" />{c.name}</button>)}
          {s.products?.map((p) => <button key={p.slug} type="button" className={row} onClick={() => go(`/product/${p.slug}`)}><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tint text-primary"><Icon name={p.icon} size={18} /></span><span className="min-w-0 flex-1 truncate">{locale === 'en' && p.titleEn ? p.titleEn : p.title}</span><b className="num text-[13px] font-semibold text-ink">{p.price ? sar(p.price, locale) : t('مجاني', 'Free')}</b></button>)}
          {!!s.recent?.length && <><div className="flex items-center justify-between px-3 pt-2 text-[13px] text-muted">{t('عمليات بحثك الأخيرة', 'Recent searches')}<button type="button" className="min-h-9 text-primary" onClick={async () => { await clearSearches(); setS({ ...s, recent: [] }); }}>{t('مسح', 'Clear')}</button></div>{s.recent.map((x) => <button key={x} type="button" className={row} onClick={() => find(x)}><Clock size={17} className="text-muted" />{x}</button>)}</>}
          {!!s.popular?.length && <><p className="px-3 pt-2 text-[13px] text-muted">{t('الأكثر بحثًا', 'Popular searches')}</p>{s.popular.map((x) => <button key={x} type="button" className={row} onClick={() => find(x)}><TrendingUp size={17} className="text-muted" />{x}</button>)}</>}
        </div>
      )}
    </div>
  );
}

function Count({ n }: { n: number }) { return n > 0 ? <span className="num absolute end-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-white">{n > 99 ? '99+' : n}</span> : null; }
export function CartLink({ n }: { n: number }) {
  const { t } = useT(); const [c, set] = useState(n);
  useEffect(() => set(n), [n]);
  useEffect(() => { const f = (e: Event) => set((e as CustomEvent<number>).detail); addEventListener('cart', f); return () => removeEventListener('cart', f); }, []);
  return <Link href="/cart" className="icon-btn" aria-label={t(`السلة، ${c}`, `Cart, ${c}`)}><ShoppingCart size={21} strokeWidth={1.8} /><Count n={c} /></Link>;
}
export function LangButton() {
  const { locale } = useT(); const r = useRouter();
  return <button type="button" className="icon-btn !w-auto !grid-flow-col gap-1 px-2.5 text-sm font-medium" lang={locale === 'ar' ? 'en' : 'ar'} onClick={async () => { await setLocale(locale === 'ar' ? 'en' : 'ar'); r.refresh(); }}><Globe size={18} strokeWidth={1.8} />{locale === 'ar' ? 'EN' : 'ع'}</button>;
}
export const BellLink = ({ n }: { n: number }) => { const { t } = useT(); return <Link href="/account/notifications" className="icon-btn" aria-label={t(`الإشعارات، ${n} غير مقروء`, `Notifications, ${n} unread`)}><Bell size={21} strokeWidth={1.8} /><Count n={n} /></Link>; };
export const FavLink = () => { const { t } = useT(); return <Link href="/account/favorites" className="icon-btn max-sm:hidden" aria-label={t('المفضلة', 'Favourites')}><Heart size={21} strokeWidth={1.8} /></Link>; };

const LINKS = (t: (a: string, e: string) => string) => [['/explore', t('استكشف', 'Explore')], ['/explore?sort=best', t('الأكثر مبيعًا', 'Best sellers')], ['/explore?sort=new', t('وصل حديثًا', 'New')], ['/explore?sale=1', t('العروض', 'Deals')], ['/explore?free=1', t('مجاني', 'Free')], ['/stores', t('المتاجر', 'Stores')]];

export function HeaderNav({ cats }: { cats: NavCat[] }) {
  const { t } = useT(); const [open, setOpen] = useState(false); const [i, set] = useState(0); const [hide, setHide] = useState(false); const path = usePathname(); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { let y = scrollY; const f = () => { if (Math.abs(scrollY - y) > 12) { setHide(scrollY > y && scrollY > 220); y = scrollY; } }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { const f = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); document.addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { document.removeEventListener('pointerdown', f); removeEventListener('keydown', k); }; }, []);
  const c = cats[i];
  return (
    <div ref={ref} className={`hidden border-t transition-[max-height,opacity] duration-300 lg:block ${hide && !open ? 'max-h-0 overflow-hidden border-transparent opacity-0' : 'max-h-14'}`}>
      <div className="wrap relative flex h-13 items-center gap-1">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition ${open ? 'bg-primary text-white' : 'bg-tint text-primary'}`}>{open ? <X size={18} /> : <Menu size={18} />}{t('كل التصنيفات', 'All categories')}</button>
        <nav className="flex" aria-label={t('التنقل الرئيسي', 'Main')}>{LINKS(t).map(([h, l]) => <Link key={h} href={h} className="rounded-xl px-3.5 py-2 text-[15px] text-ink transition hover:bg-paper hover:text-primary">{l}</Link>)}</nav>
        {open && c && (
          <div className="rise absolute inset-x-6 top-full z-40 mt-2 grid grid-cols-[300px_1fr] overflow-hidden rounded-2xl border bg-white shadow-lift">
            <ul className="max-h-[540px] overflow-y-auto border-e bg-paper p-2">{cats.map((x, k) => <li key={x.slug}><Link href={`/explore?category=${x.slug}`} onMouseEnter={() => set(k)} onFocus={() => set(k)} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] ${k === i ? 'bg-white font-semibold text-primary shadow-soft' : 'text-ink'}`}><Icon name={x.icon} size={19} />{x.name}</Link></li>)}</ul>
            <div className="flex flex-col p-7">
              <div className="flex items-start gap-4"><span className="grid size-13 shrink-0 place-items-center rounded-2xl bg-tint text-primary"><Icon name={c.icon} size={25} /></span><div><h3 className="text-lg">{c.name}</h3><p className="text-[15px] text-muted">{c.desc}</p></div></div>
              {c.children.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{c.children.map((x) => <Link key={x.slug} href={`/explore?category=${x.slug}`} className="chip">{x.name}</Link>)}</div>}
              {c.featured.length > 0 ? <div className="mt-6 grid grid-cols-3 gap-4">{c.featured.map((p) => <Link key={p.slug} href={`/product/${p.slug}`} className="group"><div className="aspect-[4/3] overflow-hidden rounded-xl border">{p.image ? <img src={`/api/img/${p.image}?w=400`} alt="" className="size-full object-cover" /> : <Cover kind={p.cover} title={p.title} style={p.style} seed={p.slug} />}</div><p className="mt-2 line-clamp-1 text-sm font-medium text-ink group-hover:text-primary">{p.title}</p><p className="num text-[13px] text-muted">{p.price}</p></Link>)}</div> : <p className="mt-6 text-[15px] text-muted">{t('لا منتجات في هذا التصنيف بعد.', 'No products here yet.')}</p>}
              <Link href={`/explore?category=${c.slug}`} className="btn-soft mt-auto self-start">{t('عرض كل المنتجات', 'View all products')}</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** يخفي ما بداخله في صفحة المتجر نفسها (/اسم-المتجر)، فتبقى واجهة للزبون بلا أدوات البائع */
export function NotOnStore({ children }: { children: ReactNode }) {
  const p = usePathname(), { slug } = useParams();
  return slug && p.split('/').filter(Boolean).length === 1 ? null : children;
}
export function MobileMenu({ cats, user, sell }: { cats: NavCat[]; user: string | null; sell: ReactNode }) {
  const { t } = useT(); const [open, set] = useState(false); const path = usePathname();
  useEffect(() => set(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  const close = () => set(false);
  return (
    <>
      <button type="button" className="icon-btn lg:hidden" aria-label={t('القائمة', 'Menu')} aria-expanded={open} onClick={() => set(true)}><Menu size={22} /></button>
      {open && (
        <div className="fixed inset-0 z-[70] bg-ink/40 lg:hidden" onClick={close}>
          <div role="dialog" aria-modal="true" aria-label={t('القائمة', 'Menu')} className="absolute inset-y-0 start-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-4"><div className="flex items-center gap-3"><AppIcon size={36} /><b className="font-display font-semibold text-ink">{user ?? t('أهلًا بك', 'Welcome')}</b></div><button type="button" className="icon-btn" aria-label={t('إغلاق', 'Close')} onClick={close}><X size={21} /></button></div>
            <nav className="grid grid-cols-2 gap-2 p-4">{LINKS(t).map(([h, l]) => <Link key={h} href={h} onClick={close} className="rounded-xl bg-paper px-4 py-3 text-[15px] font-medium text-ink">{l}</Link>)}</nav>
            <p className="px-5 pt-2 text-[13px] text-muted">{t('التصنيفات', 'Categories')}</p>
            <ul className="px-3 py-1">{cats.map((c) => c.children.length ? <li key={c.slug}><details className="group"><summary className="flex min-h-12 items-center gap-3 rounded-xl px-2 text-[15px] text-ink"><Icon name={c.icon} className="text-primary" />{c.name}<span className="ms-auto text-lg text-muted transition group-open:rotate-45">+</span></summary><div className="flex flex-wrap gap-2 px-2 pb-3">{[{ slug: c.slug, name: t('الكل', 'All') }, ...c.children].map((x) => <Link key={x.slug} href={`/explore?category=${x.slug}`} onClick={close} className="chip">{x.name}</Link>)}</div></details></li> : <li key={c.slug}><Link href={`/explore?category=${c.slug}`} onClick={close} className="flex min-h-12 items-center gap-3 rounded-xl px-2 text-[15px] text-ink"><Icon name={c.icon} className="text-primary" />{c.name}</Link></li>)}</ul>
            <div className="mt-3 px-4" onClick={close}>{sell}</div>
          </div>
        </div>
      )}
    </>
  );
}
export function BottomNav({ user }: { user: boolean }) {
  const { t } = useT(); const p = usePathname();
  const items = [['/market', House, t('الرئيسية', 'Home')], ['/explore', Compass, t('استكشف', 'Explore')], ['/account/library', LibraryBig, t('مكتبتي', 'Library')], ['/account/favorites', Heart, t('المفضلة', 'Saved')], [user ? '/account' : '/login', User, t('حسابي', 'Account')]] as const;
  return <nav aria-label={t('التنقل السفلي', 'Bottom navigation')} className="no-print fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">{items.map(([h, I, l]) => { const on = h === '/market' ? p === '/market' : h === '/account' ? p === '/account' : p.startsWith(h); return <Link key={h} href={h} aria-current={on ? 'page' : undefined} className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-[12px] ${on ? 'font-semibold text-primary' : 'text-muted'}`}><I size={21} strokeWidth={on ? 2.2 : 1.8} />{l}</Link>; })}</nav>;
}
export function SideNav({ items, title }: { items: { href: string; label: string; icon: string; n?: number }[]; title: string }) {
  const p = usePathname(); const root = items[0].href;
  return (
    <nav aria-label={title} className="min-w-0 lg:sticky lg:top-28 lg:self-start">
      <div className="scroller !gap-2 lg:!block lg:space-y-1 lg:overflow-visible lg:rounded-2xl lg:border lg:bg-white lg:p-3">
        {items.map((x) => { const on = x.href === root ? p === root : p.startsWith(x.href); return <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-[15px] max-lg:border max-lg:bg-white ${on ? '!bg-tint font-semibold text-primary' : 'text-ink hover:bg-paper'}`}><Icon name={x.icon} size={18} />{x.label}{!!x.n && <span className="num ms-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">{x.n}</span>}</Link>; })}
      </div>
    </nav>
  );
}
