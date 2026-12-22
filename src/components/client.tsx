'use client';
import { createContext, useActionState, useContext, useEffect, useRef, useState, useTransition, startTransition, type FormEvent, type ReactNode } from 'react';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, CircleAlert, Heart, LoaderCircle, Share2, ShoppingCart, Star, UploadCloud, X } from 'lucide-react';
import type { Locale } from '@/lib/format';
import type { State } from '@/lib/form';
import { FieldErrors, markErrors } from './field-error';
import { buyNow, cartAdd, revealCode, toggleFavorite, toggleFollow } from '@/actions/shop';

const Ctx = createContext<Locale>('ar');
export const LocaleProvider = ({ locale, children }: { locale: Locale; children: ReactNode }) => <Ctx value={locale}>{children}</Ctx>;
export function useT() { const locale = useContext(Ctx); return { locale, t: (ar: string, en: string) => (locale === 'ar' ? ar : en) }; }

type Toast = { id: number; msg: string; kind: 'ok' | 'bad'; link?: { href: string; label: string } };
const bus = typeof window === 'undefined' ? null : new EventTarget();
export const toast = (msg: string, kind: Toast['kind'] = 'ok', link?: Toast['link']) => bus?.dispatchEvent(new CustomEvent('t', { detail: { id: Date.now() + Math.random(), msg, kind, link } }));
export function Toaster() {
  const [list, set] = useState<Toast[]>([]);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<Toast>).detail; set((l) => [...l.slice(-2), d]); setTimeout(() => set((l) => l.filter((x) => x.id !== d.id)), 5000); };
    bus!.addEventListener('t', on);
    return () => bus!.removeEventListener('t', on);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-8" role="status" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} className="rise pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lift">
          {x.kind === 'ok' ? <Check size={18} className="shrink-0 text-ok" /> : <CircleAlert size={18} className="shrink-0 text-[#ffb4ab]" />}
          <span>{x.msg}</span>
          {x.link && <Link href={x.link.href} className="shrink-0 font-semibold underline underline-offset-4">{x.link.label}</Link>}
        </div>
      ))}
    </div>
  );
}

type Act = (prev: State, fd: FormData) => Promise<State>;
/** نموذج موحّد: رسالة خطأ داخل النموذج، إشعار نجاح، ولا يمسح ما كتبه المستخدم عند الخطأ */
export function ActionForm({ action, children, className, reset, confirm, inline }: { action: Act; children: ReactNode; className?: string; reset?: boolean; confirm?: string; inline?: boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLFormElement>(null);
  // الرسائل تُعرض هنا لا في useEffect، لأن العنصر قد يختفي من القائمة فور نجاح العملية
  const [state, run, pending] = useActionState(async (prev: State, fd: FormData) => {
    const r = await action(prev, fd);
    if (r?.ok) toast(r.ok);
    if (r?.error && inline) toast(r.error, 'bad');
    if (r?.go) window.location.assign(r.go);
    if (r && !r.error && reset) ref.current?.reset();
    return r;
  }, null);
  // ينتقل إلى أول حقل خاطئ ويلوّنه، ويختفي اللون حالما يعدّله المستخدم
  const [errors, setErrors] = useState<Record<string, string>>({}), alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!ref.current || !state) return;
    const fields = state.error ? state.fields ?? {} : {}, first = markErrors(ref.current, fields)[0];
    setErrors(fields);
    if (!state.error) return;
    const to = first ?? alert.current, smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    to?.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    if (first) (first.matches('input,select,textarea') ? first : first.querySelector<HTMLElement>('input,select,textarea'))?.focus({ preventScroll: true });
  }, [state]);
  const fixed = (e: FormEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name;
    if (!name || !errors[name]) return;
    const rest = { ...errors }; delete rest[name];
    markErrors(e.currentTarget, rest); setErrors(rest);
  };
  const [ask, setAsk] = useState<FormData | null>(null);
  const go = (fd: FormData) => startTransition(() => run(fd));
  return (
    <form ref={ref} className={className} aria-busy={pending} data-pending={pending || undefined} noValidate onInput={fixed} onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      if (confirm) setAsk(fd); else go(fd);
    }}>
      <FieldErrors value={errors}><Pending value={pending}>{children}</Pending></FieldErrors>
      {state?.error && !inline && <p ref={alert} role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-bad/8 px-3.5 py-2.5 text-sm text-bad"><CircleAlert size={18} className="mt-0.5 shrink-0" />{state.error}</p>}
      {ask && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/40 p-4" onClick={() => setAsk(null)}>
          <div role="alertdialog" aria-modal="true" className="card rise w-full max-w-sm p-6 whitespace-normal" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-medium text-ink">{confirm}</p>
            <div className="mt-5 flex gap-2">
              <button type="button" autoFocus className="btn-primary flex-1" onClick={() => { go(ask); setAsk(null); }}>{t('نعم، تابع', 'Yes, continue')}</button>
              <button type="button" className="btn-line" onClick={() => setAsk(null)}>{t('تراجع', 'Cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
const PendingCtx = createContext(false);
const Pending = ({ value, children }: { value: boolean; children: ReactNode }) => <PendingCtx value={value}>{children}</PendingCtx>;
export function Submit({ children, className = 'btn-primary', ...p }: { children: ReactNode; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const pending = useContext(PendingCtx);
  return <button type="submit" className={className} {...p} disabled={pending || p.disabled}>{pending && <LoaderCircle size={17} className="animate-spin" />}{children}</button>;
}

export function FavButton({ id, on, className = '' }: { id: string; on: boolean; className?: string }) {
  const { t } = useT(); const r = useRouter();
  const [v, set] = useState(on); const [busy, start] = useTransition();
  return (
    <button type="button" aria-pressed={v} disabled={busy} aria-label={v ? t('إزالة من المفضلة', 'Remove from favourites') : t('إضافة للمفضلة', 'Add to favourites')}
      className={`grid size-10 place-items-center rounded-full border bg-white text-ink transition hover:text-primary ${className}`}
      onClick={(e) => { e.preventDefault(); start(async () => { const x = await toggleFavorite(id); if (x === 'login') r.push(`/login?next=${encodeURIComponent(location.pathname)}`); else { set(x); toast(x ? t('أُضيف للمفضلة', 'Added to favourites') : t('أُزيل من المفضلة', 'Removed from favourites'), 'ok', x ? { href: '/account/favorites', label: t('عرض', 'View') } : undefined); } }); }}>
      <Heart key={String(v)} size={18} className={v ? 'pop fill-primary text-primary' : ''} />
    </button>
  );
}
export function CartButton({ id, full, label }: { id: string; full?: boolean; label?: string }) {
  const { t } = useT(); const r = useRouter(); const [busy, start] = useTransition();
  const add = () => start(async () => {
    const x = await cartAdd(id);
    window.dispatchEvent(new CustomEvent('cart', { detail: x.count }));
    if (x.state === 'added') toast(t('أُضيف إلى السلة', 'Added to cart'), 'ok', { href: '/cart', label: t('إتمام الشراء', 'Checkout') });
    else if (x.state === 'owned') toast(t('هذا المنتج في مكتبتك', 'Already in your library'), 'ok', { href: '/account/library', label: t('فتح المكتبة', 'Open library') });
    else if (x.state === 'stock') toast(t('نفد المخزون', 'Out of stock'), 'bad');
    else toast(x.state === 'own' ? t('هذا منتج متجرك', 'This is your own product') : t('المنتج غير متاح الآن', 'Not available right now'), 'bad');
    r.refresh();
  });
  const I = busy ? LoaderCircle : ShoppingCart;
  return full
    ? <button type="button" className="btn-line w-full" disabled={busy} onClick={add}><I size={18} className={busy ? 'animate-spin' : ''} />{label ?? t('أضف للسلة', 'Add to cart')}</button>
    : <button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-primary transition hover:bg-primary hover:text-white" disabled={busy} aria-label={t('أضف للسلة', 'Add to cart')} onClick={add}><I size={18} className={busy ? 'animate-spin' : ''} /></button>;
}
export function BuyButton({ id, label }: { id: string; label: string }) {
  const [busy, start] = useTransition();
  return <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => start(() => buyNow(id))}>{busy && <LoaderCircle size={18} className="animate-spin" />}{label}</button>;
}
export function FollowButton({ id, on }: { id: string; on: boolean }) {
  const { t } = useT(); const r = useRouter(); const [v, set] = useState(on); const [busy, start] = useTransition();
  return <button type="button" aria-pressed={v} disabled={busy} className={v ? 'btn-line' : 'btn-primary'} onClick={() => start(async () => { const x = await toggleFollow(id); if (x === 'login') r.push(`/login?next=${encodeURIComponent(location.pathname)}`); else set(x); })}>{v ? <><Check size={17} />{t('تتابعه', 'Following')}</> : t('متابعة المتجر', 'Follow store')}</button>;
}
export function ShareButton({ title, className = 'btn-line', url }: { title: string; className?: string; url?: string }) {
  const { t } = useT();
  return <button type="button" className={className} onClick={async () => {
    const link = url ?? location.href.split('?')[0];
    try { if (navigator.share) await navigator.share({ title, url: link }); else { await navigator.clipboard.writeText(link); toast(t('نُسخ الرابط', 'Link copied')); } } catch { /* أغلق المستخدم نافذة المشاركة */ }
  }}><Share2 size={17} />{t('مشاركة', 'Share')}</button>;
}

export function Countdown({ to, dark }: { to: string; dark?: boolean }) {
  const { t } = useT(); const [now, set] = useState<number | null>(null);
  useEffect(() => { set(Date.now()); const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i); }, []);
  const s = now == null ? null : Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  const u: [number | null, string][] = [[s && Math.floor(s / 86400), t('يوم', 'd')], [s && Math.floor(s / 3600) % 24, t('ساعة', 'h')], [s && Math.floor(s / 60) % 60, t('دقيقة', 'm')], [s && s % 60, t('ثانية', 's')]];
  return <div className="flex gap-2" role="timer">{u.map(([n, l]) => <span key={l} className={`min-w-14 rounded-xl px-2 py-1.5 text-center ${dark ? 'bg-white/10 text-white' : 'bg-tint text-ink'}`}><b className="num block font-display text-lg leading-tight">{n == null ? '··' : String(n).padStart(2, '0')}</b><span className="text-xs opacity-75">{l}</span></span>)}</div>;
}

export function Hero({ slides }: { slides: ReactNode[] }) {
  const { t, locale } = useT(); const [i, set] = useState(0); const [hold, setHold] = useState(false); const x0 = useRef<number | null>(null);
  const n = slides.length; const go = (d: number) => set((v) => (v + d + n) % n);
  useEffect(() => {
    if (hold || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setTimeout(() => { if (!document.hidden) go(1); }, 7000);
    return () => clearTimeout(id);
  }, [i, hold, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const fwd = locale === 'ar' ? 1 : -1;
  return (
    <section aria-roledescription="carousel" aria-label={t('عروض زَبون', 'ZABOON highlights')} className="relative select-none" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { if (x0.current == null) return; const d = e.clientX - x0.current; x0.current = null; if (Math.abs(d) > 45) go(d > 0 ? fwd : -fwd); }} onPointerCancel={() => { x0.current = null; }} style={{ touchAction: 'pan-y' }}>
      <div className="grid overflow-hidden rounded-3xl">
        {slides.map((s, k) => <div key={k} inert={k !== i} aria-hidden={k !== i} className={`[grid-area:1/1] transition-[opacity,transform] duration-700 ease-out ${k === i ? 'opacity-100' : 'pointer-events-none opacity-0 ltr:translate-x-6 rtl:-translate-x-6'}`}>{s}</div>)}
      </div>
      {n > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <button type="button" className="icon-btn border bg-white" aria-label={t('السابق', 'Previous')} onClick={() => go(-1)}><ChevronRight size={20} className="ltr:rotate-180" /></button>
          {slides.map((_, k) => <button key={k} type="button" aria-label={`${k + 1} / ${n}`} aria-current={k === i} onClick={() => set(k)} className="grid h-11 place-items-center px-0.5"><span className={`block h-2 rounded-full transition-all ${k === i ? 'w-8 bg-primary' : 'w-2 bg-ink/20'}`} /></button>)}
          <button type="button" className="icon-btn border bg-white" aria-label={t('التالي', 'Next')} onClick={() => go(1)}><ChevronLeft size={20} className="ltr:rotate-180" /></button>
        </div>
      )}
    </section>
  );
}

export function Gallery({ items, children, title }: { items: string[]; children: ReactNode; title: string }) {
  const { t } = useT(); const [i, set] = useState(0); const [zoom, setZoom] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!items.length) return <div className="aspect-[4/3] overflow-hidden rounded-3xl border">{children}</div>;
  return (
    <div>
      <button type="button" className="block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-3xl border bg-white" onClick={() => setZoom(true)} aria-label={t('تكبير الصورة', 'Zoom image')}>
        <img src={`/api/img/${items[i]}?w=1200`} alt={title} className="size-full object-cover" />
      </button>
      {items.length > 1 && <div className="scroller mt-3 !gap-2">{items.map((x, k) => <button key={x} type="button" onClick={() => set(k)} aria-current={k === i} className={`aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-xl border-2 ${k === i ? 'border-primary' : 'border-transparent'}`}><img src={`/api/img/${x}?w=160`} alt="" className="size-full object-cover" /></button>)}</div>}
      {zoom && <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] grid place-items-center bg-ink/90 p-4" onClick={() => setZoom(false)}><img src={`/api/img/${items[i]}?w=1600`} alt={title} className="max-h-full max-w-full rounded-xl object-contain" /><button type="button" autoFocus className="icon-btn absolute end-4 top-4 bg-white" aria-label={t('إغلاق', 'Close')}><X size={20} /></button></div>}
    </div>
  );
}
export function RatingInput({ value = 0 }: { value?: number }) {
  const { t } = useT(); const [v, set] = useState(value);
  return <fieldset className="flex gap-1"><legend className="label">{t('تقييمك', 'Your rating')}</legend>{[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer p-1 has-focus-visible:outline-2"><input type="radio" name="rating" value={n} checked={v === n} onChange={() => set(n)} className="sr-only" aria-label={`${n} / 5`} /><Star size={28} className={n <= v ? 'fill-[#B85C38] text-[#B85C38]' : 'text-[#c3ccdc]'} /></label>)}</fieldset>;
}

const ERR: Record<string, [string, string]> = {
  type: ['نوع الملف لا يطابق امتداده أو غير مسموح', 'File type is not allowed or does not match its extension'], size: ['الملف أكبر من الحد المسموح', 'File is over the size limit'], empty: ['الملف فارغ', 'File is empty'],
  malware: ['رُفض الملف لأسباب أمنية', 'File rejected for security reasons'], scan: ['تعذّر فحص الملف. أعد المحاولة.', 'Could not scan the file. Try again.'], login: ['سجّل الدخول أولًا', 'Sign in first'], rate: ['ملفات كثيرة خلال وقت قصير', 'Too many uploads'], forbidden: ['لا تملك صلاحية الرفع', 'You cannot upload here'],
};
/** رفع مجزّأ: ينقطع الاتصال فيكمل من آخر جزء وصل، حتى بعد تحديث الصفحة */
async function upload(file: File, purpose: string, onProgress: (p: number) => void): Promise<string> {
  const memo = `up:${purpose}:${file.name}:${file.size}:${file.lastModified}`;
  type Session = { id: string; partSize: number; received: number[]; status?: string };
  const resume = async (): Promise<Session | null> => {
    try { const id = localStorage.getItem(memo); const r = id ? await fetch(`/api/uploads/${id}`) : null; const j = r?.ok ? ((await r.json()) as Session) : null; return j?.status === 'UPLOADING' ? j : null; } catch { return null; }
  };
  let s = await resume();
  if (!s) {
    const r = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: file.name, size: file.size, purpose }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error);
    s = j as Session; try { localStorage.setItem(memo, s.id); } catch { /* اختياري */ }
  }
  const count = Math.ceil(file.size / s.partSize); const got = new Set(s.received);
  for (let p = 0; p < count; p++) {
    if (!got.has(p)) {
      for (let a = 0; ; a++) {
        try { const r = await fetch(`/api/uploads/${s.id}?part=${p}`, { method: 'PUT', body: file.slice(p * s.partSize, (p + 1) * s.partSize) }); if (r.ok) break; if (r.status < 500) throw new Error('fatal'); throw new Error('retry'); }
        catch (e) { if (a >= 5 || (e as Error).message === 'fatal') throw new Error('network'); await new Promise((ok) => setTimeout(ok, 800 * 2 ** a)); }
      }
    }
    onProgress(Math.round(((p + 1) / count) * 95));
  }
  const r = await fetch(`/api/uploads/${s.id}`, { method: 'POST' });
  try { localStorage.removeItem(memo); } catch { /* اختياري */ }
  if (!r.ok) throw new Error((await r.json()).error);
  onProgress(100);
  return s.id;
}
export function Uploader({ purpose, accept, multiple, label, hint, name, onDone, preview, min }: { min?: number; purpose: string; accept: string; multiple?: boolean; label: string; hint?: string; name?: string; onDone?: (id: string) => Promise<boolean>; preview?: string | null }) {
  const { t } = useT(); const r = useRouter();
  const [jobs, set] = useState<{ n: string; p: number; e?: string }[]>([]); const [ids, setIds] = useState<string[]>([]); const input = useRef<HTMLInputElement>(null);
  const [small, setSmall] = useState('');
  const take = async (files: File[]) => {
    setSmall('');
    if (min && files[0]) createImageBitmap(files[0]).then((b) => { if (b.width < min) setSmall(`${b.width}×${b.height}`); b.close(); }).catch(() => {});
    for (const f of files.slice(0, multiple ? 20 : 1)) {
      const upd = (x: object) => set((l) => l.map((j) => (j.n === f.name ? { ...j, ...x } : j)));
      set((l) => [...l.filter((j) => j.n !== f.name), { n: f.name, p: 1 }]);
      try {
        const id = await upload(f, purpose, (p) => upd({ p }));
        if (onDone && !(await onDone(id))) throw new Error('forbidden');
        setIds((l) => (multiple ? [...l, id] : [id]));
        if (onDone) { set((l) => l.filter((j) => j.n !== f.name)); r.refresh(); }
      } catch (e) { const m = ERR[(e as Error).message]; upd({ e: m ? t(...m) : t('انقطع الرفع. اختر الملف نفسه ليكمل من حيث توقف.', 'Upload stopped. Pick the same file to resume.') }); }
    }
  };
  const shown = !onDone && ids.length ? ids.at(-1) : preview;
  return (
    <div>
      <div className="relative flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#c9d5ee] bg-paper px-4 py-6 text-center transition hover:border-primary/50" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take([...e.dataTransfer.files]); }}>
        {shown ? <img src={`/api/img/${shown}?w=400`} alt="" className="max-h-28 rounded-lg object-contain" /> : <UploadCloud size={26} className="text-primary" />}
        <button type="button" className="btn-soft btn-sm" onClick={() => input.current?.click()}>{label}</button>
        {hint && <p className="text-[13px] text-muted">{hint}</p>}
        <input ref={input} type="file" accept={accept} multiple={multiple} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { take([...(e.target.files ?? [])]); e.target.value = ''; }} />
        {name && <input type="hidden" name={name} value={ids.join(',')} />}
      </div>
      {small && <p role="status" className="mt-2 rounded-xl bg-tint px-3.5 py-2.5 text-sm text-ink">{t(`مقاس صورتك ${small}، وقد تظهر غير حادة على الشاشات الكبيرة. ارفع نسخة عرضها ${min} بكسل أو أكثر لأعلى جودة.`, `Your image is ${small} and may look soft on large screens. Upload one at least ${min}px wide for best quality.`)}</p>}
      {jobs.map((j) => <div key={j.n} className="mt-2 rounded-xl border bg-white px-3.5 py-2.5 text-sm"><div className="flex justify-between gap-3"><span className="truncate" dir="auto">{j.n}</span><span className="num shrink-0 text-muted">{j.e ? '' : j.p >= 100 ? t('اكتمل', 'Done') : j.p >= 95 ? t('يُفحص', 'Checking') : `${j.p}%`}</span></div>{j.e ? <p role="alert" className="mt-1 text-bad">{j.e}</p> : <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tint"><div className="h-full bg-primary transition-all" style={{ width: `${j.p}%` }} /></div>}</div>)}
    </div>
  );
}
export function AttachUploader({ productId, kind, attach, ...p }: { productId: string; kind: 'image' | 'file'; attach: (pid: string, fid: string) => Promise<boolean>; accept: string; label: string; hint: string }) {
  return <Uploader {...p} multiple purpose={kind === 'image' ? 'PRODUCT_IMAGE' : 'PRODUCT_FILE'} onDone={(id) => attach(productId, id)} />;
}
export function PrintButton() { const { t } = useT(); return <button type="button" className="btn-line no-print" onClick={() => print()}>{t('طباعة أو حفظ PDF', 'Print or save PDF')}</button>; }
/** يحدّث صفحة النتيجة حتى يصل تأكيد الدفع */
export function Poll() { const r = useRouter(); useEffect(() => { let n = 0; const i = setInterval(() => { if (++n > 20) clearInterval(i); else r.refresh(); }, 3000); return () => clearInterval(i); }, [r]); return null; }
export function RevealCode({ id }: { id: string }) {
  const { t } = useT(); const [v, set] = useState<string | null>(null); const [busy, start] = useTransition();
  if (v) return <div className="flex flex-wrap items-center gap-2"><code className="num rounded-xl border border-dashed border-[#a9b5ce] bg-paper px-4 py-2 text-base font-bold break-all text-ink" dir="ltr">{v}</code><CopyText text={v} /></div>;
  return <button type="button" className="btn-primary btn-sm" disabled={busy} onClick={() => start(async () => { const x = await revealCode(id); if (x) set(x); else toast(t('تعذّر إظهار الكود', 'Could not show the code'), 'bad'); })}>{t('إظهار الكود', 'Show code')}</button>;
}
export function CopyText({ text }: { text: string }) { const { t } = useT(); return <button type="button" className="btn-soft btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(text); toast(t('نُسخ', 'Copied')); } catch { toast(text); } }}>{t('نسخ', 'Copy')}</button>; }

/** يولّد رابط استعادة ويعرضه للنسخ مرة واحدة */
export function ResetLink({ id, action }: { id: string; action: Act }) {
  const { t } = useT();
  const [state, run, pending] = useActionState(async (prev: State, fd: FormData) => { const r = await action(prev, fd); if (r?.error) toast(r.error, 'bad'); return r; }, null);
  return <form action={run} className="mt-1"><input type="hidden" name="id" value={id} />
    {state?.link ? <div className="rounded-xl bg-paper p-3"><p className="text-[13px] text-text">{t('تأكد أنه صاحب الحساب، ثم أرسل له الرابط على انفراد. صالح ساعة ولمرة واحدة.', 'Confirm they own the account, then send it privately. Valid for one hour, one use.')}</p><div className="mt-2 flex items-center gap-2"><input readOnly dir="ltr" value={state.link} onFocus={(e) => e.target.select()} className="input num min-w-0 flex-1 text-[13px]" aria-label={t('رابط الاستعادة', 'Reset link')} /><CopyText text={state.link} /></div></div>
      : <button disabled={pending} className="inline-flex min-h-9 items-center text-[13px] text-primary">{t('رابط استعادة كلمة المرور', 'Password reset link')}</button>}
  </form>;
}
