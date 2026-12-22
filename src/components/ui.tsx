import { FieldError } from './field-error';
import Link from '@/components/link';
import { BadgeCheck, ChevronLeft, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { currentPrice, num, salesLabel, sar, type Locale } from '@/lib/format';
import { getT } from '@/lib/i18n';
import type { CardProduct } from '@/lib/catalog';
import { Cover } from './cover';
import { Icon } from './icons';
import { CartButton, FavButton } from './client';

export const titleOf = (p: { title: string; titleEn: string | null }, l: Locale) => (l === 'en' && p.titleEn ? p.titleEn : p.title);

export function ProductArt({ p, w = 400, className = '' }: { p: CardProduct; w?: number; className?: string }) {
  const img = p.images[0]?.fileId;
  return img ? <img src={`/api/img/${img}?w=${w}`} alt={p.title} loading="lazy" className={`size-full object-cover ${className}`} /> : <Cover kind={p.category.cover} title={p.title} style={p.coverStyle} seed={p.id} className={className} />;
}
export function Stars({ value, n, size = 15 }: { value: number; n?: number; size?: number }) {
  return <span className="num inline-flex items-center gap-1 text-[13px] text-text" aria-label={`${value.toFixed(1)} / 5`}><Star size={size} className="fill-primary text-primary" /><b className="font-semibold">{value.toFixed(1)}</b>{n != null && <span className="text-muted">({num(n)})</span>}</span>;
}
export function Price({ p, l, size = 'text-[17px]' }: { p: Parameters<typeof currentPrice>[0]; l: Locale; size?: string }) {
  const c = currentPrice(p);
  return <span className="num inline-flex flex-wrap items-baseline gap-x-2"><b className={`font-display font-semibold text-ink ${size}`}>{c.price === 0 ? (l === 'ar' ? 'مجاني' : 'Free') : sar(c.price, l)}</b>{c.was != null && <s className="text-[13px] text-muted">{sar(c.was, l)}</s>}</span>;
}

export async function ProductCard({ p, fav, rank, className = '' }: { p: CardProduct; fav: boolean; rank?: number; className?: string }) {
  const { locale: l } = await getT();
  const c = currentPrice(p), href = `/product/${p.slug}`;
  return (
    <article className={`group card relative flex flex-col overflow-hidden transition duration-300 hover:border-primary/50 ${className}`}>
      <div className="relative aspect-[4/3] overflow-hidden bg-tint">
        <div className="size-full transition duration-500 group-hover:scale-[1.035]"><ProductArt p={p} /></div>
        {c.off > 0 && <span className="num badge absolute start-3 top-3 bg-white font-semibold text-bad">{l === 'ar' ? `خصم ${c.off}%` : `${c.off}% off`}</span>}
        {rank && <span className="num absolute start-3 bottom-3 grid size-9 place-items-center rounded-xl bg-ink font-display text-base font-semibold text-white">{rank}</span>}
        <FavButton id={p.id} on={fav} className="absolute end-3 top-3 z-10" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="flex items-center gap-1.5 text-[13px] text-muted"><Icon name={p.category.icon} size={15} />{l === 'ar' ? p.category.nameAr : p.category.nameEn}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.7em] text-[15px]"><Link href={href} className="after:absolute after:inset-0">{titleOf(p, l)}</Link></h3>
        <p className="mt-1 flex items-center gap-1 truncate text-[13px] text-muted">{p.store.name}{p.store.verifiedAt && <BadgeCheck size={15} className="shrink-0 text-primary" aria-label={l === 'ar' ? 'بائع موثّق' : 'Verified seller'} />}</p>
        <div className="mt-2 flex items-center gap-2.5 text-[13px] text-muted">{p.ratingCount > 0 && <Stars value={p.ratingAvg} n={p.ratingCount} />}<span className="num truncate">{salesLabel(p.salesCount, l)}</span></div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3"><Price p={p} l={l} /><span className="relative z-10"><CartButton id={p.id} /></span></div>
      </div>
    </article>
  );
}
export async function ProductRow({ p }: { p: CardProduct }) {
  const { locale: l } = await getT();
  return (
    <article className="card group relative flex items-center gap-4 p-3 transition hover:border-primary/40">
      <div className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl"><ProductArt p={p} /></div>
      <div className="min-w-0 flex-1"><h3 className="line-clamp-2 text-[15px]"><Link href={`/product/${p.slug}`} className="after:absolute after:inset-0">{titleOf(p, l)}</Link></h3><p className="truncate text-[13px] text-muted">{p.store.name}</p><div className="mt-1 flex items-center gap-3"><Price p={p} l={l} size="text-[15px]" />{p.ratingCount > 0 && <Stars value={p.ratingAvg} />}</div></div>
      <span className="relative z-10"><CartButton id={p.id} /></span>
    </article>
  );
}
export const Grid = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 ${className}`}>{children}</div>;
export function SectionHead({ title, sub, href, more, dark }: { title: string; sub?: string; href?: string; more?: string; dark?: boolean }) {
  return <div className="mb-5 flex items-end justify-between gap-4 sm:mb-7"><div><h2 className={`text-xl sm:text-[26px] ${dark ? '!text-white' : ''}`}>{title}</h2>{sub && <p className={`mt-1 max-w-[60ch] text-[15px] ${dark ? 'text-white/75' : 'text-muted'}`}>{sub}</p>}</div>{href && <Link href={href} className={`inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold ${dark ? 'text-white' : 'text-primary'}`}>{more}<ChevronLeft size={17} className="ltr:rotate-180" /></Link>}</div>;
}
export function Empty({ icon = 'Package', title, text, children }: { icon?: string; title: string; text?: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center px-6 py-14 text-center"><span className="grid size-14 place-items-center rounded-2xl bg-tint text-primary"><Icon name={icon} size={26} /></span><h2 className="mt-4 text-lg">{title}</h2>{text && <p className="mt-1 max-w-md text-[15px] text-muted">{text}</p>}{children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}</div>;
}
export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="label">{label}</span>{children}<FieldError />{hint && <span className="hint block">{hint}</span>}</label>;
}
export function Toggle({ name, label, on, hint }: { name: string; label: ReactNode; on?: boolean; hint?: string }) {
  return <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5"><input type="checkbox" name={name} defaultChecked={on} className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]" /><span className="text-[15px]">{label}{hint && <span className="hint block">{hint}</span>}<FieldError name={name} /></span></label>;
}
export const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => <div className="card p-4 sm:p-5"><p className="text-[13px] text-muted">{label}</p><p className="num mt-1 font-display text-xl font-semibold text-ink sm:text-2xl">{value}</p>{sub && <div className="mt-1 text-[13px] text-muted">{sub}</div>}</div>;
export const Panel = ({ title, children, action, className = '' }: { title?: string; children: ReactNode; action?: ReactNode; className?: string }) => <section className={`card p-5 sm:p-6 ${className}`}>{(title || action) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="text-lg">{title}</h2>}{action}</div>}{children}</section>;
export const PageTitle = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl sm:text-[30px]">{title}</h1>{sub && <p className="mt-1 max-w-[65ch] text-[15px] text-muted">{sub}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>;
export const TableBox = ({ children }: { children: ReactNode }) => <div className="card overflow-x-auto"><table className="tbl">{children}</table></div>;

const TONE: Record<string, string> = { good: 'bg-[#e8f8f3] text-good', bad: 'bg-[#fdecec] text-bad', warn: 'bg-[#fff4e0] text-warn', info: 'bg-tint text-primary', mute: 'bg-paper text-muted' };
const STATUS: Record<string, [string, string, string]> = {
  DRAFT: ['مسودة', 'Draft', 'mute'], PENDING: ['بانتظار المراجعة', 'In review', 'warn'], APPROVED: ['منشور', 'Live', 'good'], REJECTED: ['مرفوض', 'Rejected', 'bad'], PAUSED: ['متوقف مؤقتًا', 'Paused', 'mute'], SUSPENDED: ['موقوف', 'Suspended', 'bad'], DELETED: ['محذوف', 'Deleted', 'mute'],
  O_PENDING: ['بانتظار الدفع', 'Awaiting payment', 'warn'], O_PAID: ['مدفوع', 'Paid', 'good'], O_FAILED: ['فشل الدفع', 'Payment failed', 'bad'], O_CANCELLED: ['ملغي', 'Cancelled', 'mute'], O_PARTIALLY_REFUNDED: ['مسترد جزئيًا', 'Partly refunded', 'info'], O_REFUNDED: ['مسترد', 'Refunded', 'info'],
  W_REQUESTED: ['قيد المراجعة', 'In review', 'warn'], W_PAID: ['حُوِّل', 'Transferred', 'good'], W_REJECTED: ['مرفوض', 'Declined', 'bad'],
  T_OPEN: ['مفتوحة', 'Open', 'warn'], T_ANSWERED: ['تم الرد', 'Answered', 'good'], T_CLOSED: ['مغلقة', 'Closed', 'mute'],
  S_APPROVED: ['نشط', 'Active', 'good'], S_PENDING: ['طلب جديد', 'New', 'warn'], S_REJECTED: ['مرفوض', 'Rejected', 'bad'], S_SUSPENDED: ['موقوف', 'Suspended', 'bad'],
};
export function Status({ s, l }: { s: string; l: Locale }) { const x = STATUS[s] ?? [s, s, 'mute']; return <span className={`badge ${TONE[x[2]]}`}><i className={`size-2 rounded-full ${x[2] === 'good' ? 'bg-ok' : 'bg-current'}`} />{l === 'ar' ? x[0] : x[1]}</span>; }
export const Tag = ({ tone = 'mute', children }: { tone?: string; children: ReactNode }) => <span className={`badge ${TONE[tone]}`}>{children}</span>;

export function StoreLogo({ s, size = 56 }: { s: { name: string; accent: string; logoFileId: string | null }; size?: number }) {
  return s.logoFileId ? <img src={`/api/img/${s.logoFileId}?s=${size > 56 ? 400 : 160}`} alt="" width={size} height={size} className="shrink-0 rounded-2xl border border-white bg-white object-cover" style={{ width: size, height: size }} /> : <span className="grid shrink-0 place-items-center rounded-2xl font-display font-semibold text-white" style={{ width: size, height: size, background: s.accent, fontSize: size * 0.42 }} aria-hidden>{s.name.replace(/^(متجر|استوديو|دار|ال)\s*/, '').trim()[0]}</span>;
}
/** مخطط أعمدة بسيط بلا مكتبات: قيمة واحدة لكل يوم أو شهر */
export function BarChart({ data, fmt, label }: { data: { k: string; v: number }[]; fmt: (n: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <figure aria-label={label}>
      <div className="flex h-48 items-end gap-[3px] border-b" dir="ltr">
        {data.map((d) => <div key={d.k} className="group relative flex h-full flex-1 items-end" tabIndex={0} aria-label={`${d.k}: ${fmt(d.v)}`}><div className="w-full rounded-t-[4px] bg-primary transition group-hover:brightness-75" style={{ height: d.v ? `${Math.max(2, (d.v / max) * 100)}%` : 0 }} /><span className="num pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 translate-y-6 rounded-lg bg-ink px-2.5 py-1 text-xs whitespace-nowrap text-white group-hover:block group-focus:block">{d.k} · {fmt(d.v)}</span></div>)}
      </div>
      <figcaption className="num mt-2 flex justify-between text-xs text-muted" dir="ltr"><span>{data[0]?.k}</span><span>{data[Math.floor(data.length / 2)]?.k}</span><span>{data.at(-1)?.k}</span></figcaption>
    </figure>
  );
}
export function Pager({ page, pages, href, l }: { page: number; pages: number; href: (n: number) => string; l: Locale }) {
  if (pages < 2) return null;
  const list = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages);
  return <nav className="num mt-8 flex justify-center gap-1.5" aria-label={l === 'ar' ? 'الصفحات' : 'Pages'}>{list.map((n, i) => <span key={n} className="flex items-center gap-1.5">{i > 0 && n - list[i - 1] > 1 && <span className="text-muted">…</span>}<Link href={href(n)} aria-current={n === page ? 'page' : undefined} className={`chip min-w-11 justify-center ${n === page ? 'chip-on' : ''}`}>{n}</Link></span>)}</nav>;
}
