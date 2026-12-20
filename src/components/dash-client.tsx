'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Moon, Sun, X } from 'lucide-react';
import Link from './link';
import { Icon } from './icons';
import { useT } from './client';

export type DashItem = { href: string; label: string; icon: string; n?: number; exact?: boolean; dot?: boolean };
export type DashGroup = { title?: string; items: DashItem[] };

/** روابط الشريط الجانبي مقسّمة إلى مجموعات بعناوين ملوّنة، مثل رمز */
export function DashNav({ groups }: { groups: DashGroup[] }) {
  const p = usePathname();
  return <nav>{groups.map((g, i) => <div key={i}>{g.title && <p className="side-title">{g.title}</p>}<ul className="space-y-0.5">{g.items.map((x) => {
    const on = x.exact ? p === x.href : p === x.href || p.startsWith(x.href + '/');
    return <li key={x.href}><Link href={x.href} aria-current={on ? 'page' : undefined} className="side-link"><Icon name={x.icon} size={18} className={on ? 'text-primary' : 'text-muted'} /><span className="flex-1 truncate">{x.label}</span>{x.dot && <span className="size-2 rounded-full bg-bad" aria-hidden />}{!!x.n && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{x.n}</span>}</Link></li>;
  })}</ul></div>)}</nav>;
}

/** القائمة الجانبية على الجوال */
export function DashMenu({ children, label }: { children: ReactNode; label: string }) {
  const [open, set] = useState(false); const p = usePathname();
  useEffect(() => set(false), [p]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  return <>
    <button type="button" className="icon-btn lg:hidden" aria-label={label} aria-expanded={open} onClick={() => set(true)}><Menu size={22} /></button>
    {/* داخل .dash لا داخل الرأس: تمويه الرأس يحبس العناصر الثابتة داخله */}
    {open && createPortal(<div className="fixed inset-0 z-50 lg:hidden"><button type="button" aria-label="×" className="absolute inset-0 bg-black/60" onClick={() => set(false)} /><div className="rise absolute inset-y-0 start-0 w-[min(300px,86vw)] border-e bg-white"><button type="button" className="icon-btn absolute end-2 top-2.5 z-10" aria-label="×" onClick={() => set(false)}><X size={20} /></button>{children}</div></div>, document.querySelector('.dash') ?? document.body)}
  </>;
}

/** تبديل الوضع الغامق والفاتح، ويُحفظ في الجهاز */
export function ThemeToggle({ theme }: { theme: 'dark' | 'light' }) {
  const { t } = useT(); const r = useRouter(); const [v, set] = useState(theme);
  const flip = () => {
    const next = v === 'dark' ? 'light' : 'dark'; set(next);
    document.cookie = `zb_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector('.dash')?.setAttribute('data-theme', next); r.refresh();
  };
  return <button type="button" className="icon-btn" onClick={flip} aria-label={v === 'dark' ? t('الوضع الفاتح', 'Light mode') : t('الوضع الغامق', 'Dark mode')}>{v === 'dark' ? <Sun size={19} strokeWidth={1.8} /> : <Moon size={19} strokeWidth={1.8} />}</button>;
}

/** شريط الإعلان الملوّن أعلى اللوحة، يُخفى بعد إغلاقه */
export function DashBanner({ text, href, cta }: { text: string; href: string; cta: string }) {
  const [shown, set] = useState(false);
  useEffect(() => { try { set(localStorage.getItem('zb_banner') !== text); } catch { set(true); } }, [text]);
  if (!shown) return null;
  return <div className="px-4 pt-4 sm:px-6 lg:px-8"><div className="flex items-center gap-3 rounded-2xl bg-primary px-4 py-2.5 text-[14px] font-medium text-white"><p className="flex-1">{text} <Link href={href} className="font-bold underline underline-offset-4">{cta}</Link></p><button type="button" aria-label="×" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/15" onClick={() => { set(false); try { localStorage.setItem('zb_banner', text); } catch {} }}><X size={17} /></button></div></div>;
}

/** قصاصات احتفال تنزل مرة واحدة */
export function Confetti({ pieces = 90 }: { pieces?: number }) {
  const [list, setList] = useState<{ l: number; c: string; t: number; d: number; dx: number; r: number; w: number }[]>([]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const C = ['#B85C38', '#E18A54', '#F0C9AE', '#10B981', '#FBBF24', '#FFF4E9', '#60A5FA'];
    setList(Array.from({ length: pieces }, () => ({ l: Math.random() * 100, c: C[Math.floor(Math.random() * C.length)], t: 2.4 + Math.random() * 2.2, d: Math.random() * 0.8, dx: (Math.random() - 0.5) * 220, r: (Math.random() - 0.5) * 1440, w: 6 + Math.random() * 6 })));
    const id = setTimeout(() => setList([]), 6000); return () => clearTimeout(id);
  }, [pieces]);
  if (!list.length) return null;
  return <div className="confetti" aria-hidden>{list.map((x, i) => <i key={i} style={{ left: `${x.l}%`, background: x.c, width: x.w, '--t': `${x.t}s`, '--d': `${x.d}s`, '--dx': `${x.dx}px`, '--r': `${x.r}deg` } as React.CSSProperties} />)}</div>;
}

/** حاسبة الرسوم: كم يوصلك من كل بيعة */
export function FeeCalc({ pct, label }: { pct: number; label: string }) {
  const { t } = useT(); const [v, set] = useState('100'); const n = Math.max(0, Number(v) || 0), fee = Math.round(n * pct) / 100;
  return <details className="card group"><summary className="flex min-h-14 items-center gap-3 px-4"><span className="grid size-9 place-items-center rounded-xl bg-tint text-primary"><Icon name="Banknote" size={18} /></span><span className="flex-1"><b className="block text-[15px] font-semibold text-ink">{label}</b><span className="block text-xs text-muted">{t(`عمولة المنصة ${pct}%`, `${pct}% platform fee`)}</span></span><span className="text-muted transition group-open:rotate-180">⌄</span></summary>
    <div className="border-t p-4"><label className="block"><span className="label">{t('سعر المنتج', 'Product price')}</span><input className="input num" inputMode="decimal" value={v} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ''))} dir="ltr" /></label>
      <dl className="num mt-3 space-y-1.5 text-sm"><div className="flex justify-between"><dt className="text-muted">{t('العمولة', 'Fee')}</dt><dd className="text-ink">{fee.toFixed(2)} {t('ر.س', 'SAR')}</dd></div><div className="flex justify-between font-semibold"><dt className="text-ink">{t('يوصلك', 'You get')}</dt><dd className="text-good">{(n - fee).toFixed(2)} {t('ر.س', 'SAR')}</dd></div></dl></div></details>;
}
