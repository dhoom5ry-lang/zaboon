'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX, Image as Img, LoaderCircle, MessageCircle, Store as StoreIcon, X } from 'lucide-react';
import { slugify } from '@/lib/format';
import { linkFrom } from '@/lib/store-link';
import { ACTIVITY_LIST } from '@/lib/activities';
import { FieldError } from './field-error';
import { Icon } from './icons';
import { Submit, Uploader, useT } from './client';

type Init = { name: string; slug: string; description: string; phone: string; legalName: string; entityType: string; registrationNo: string; ibanName: string; activities: string[]; logo: string | null; accent: string; instagram: string; x: string };

/** يسأل الخادم إن كان الرابط متاحًا بعد توقف الكتابة */
function useFree(slug: string) {
  const [free, set] = useState<boolean | null>(null);
  useEffect(() => {
    set(null); if (slug.length < 2) return;
    const c = new AbortController();
    const id = setTimeout(() => fetch(`/api/store-name?q=${encodeURIComponent(slug)}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((d) => d && set(d.free)).catch(() => {}), 350);
    return () => { clearTimeout(id); c.abort(); };
  }, [slug]);
  return free;
}

/** قائمة الأنشطة: تفتح تحت الحقل، وتختار منها أكثر من نشاط */
function Activities({ init }: { init: string[] }) {
  const { t } = useT(); const [on, set] = useState<string[]>(init); const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, []);
  const list = ACTIVITY_LIST.filter((a) => !q || a[1].includes(q) || a[2].toLowerCase().includes(q.toLowerCase()));
  const flip = (k: string) => set((v) => (v.includes(k) ? v.filter((x) => x !== k) : v.length >= 8 ? v : [...v, k]));
  return <div ref={box} className="relative">
    {on.map((k) => <input key={k} type="hidden" name="activities" value={k} />)}
    <div className={`input flex min-h-12 flex-wrap items-center gap-1.5 !py-1.5 ${open ? 'border-primary ring-3 ring-primary/15' : ''}`} onClick={() => setOpen(true)}>
      <Icon name="Layers" size={18} className="shrink-0 text-primary" />
      {on.map((k) => { const a = ACTIVITY_LIST.find((x) => x[0] === k)!; return <span key={k} className="inline-flex items-center gap-1 rounded-lg bg-tint px-2 py-0.5 text-[13px] font-medium text-primary">{t(a[1], a[2])}<button type="button" aria-label={t('إزالة', 'Remove')} onClick={(e) => { e.stopPropagation(); flip(k); }}><X size={13} /></button></span>; })}
      <input className="min-w-28 flex-1 bg-transparent py-1 text-[15px] outline-none placeholder:text-muted" placeholder={on.length ? '' : t('اختر أنشطة متجرك', 'Choose what your store sells')} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} aria-label={t('أنشطة المتجر', 'Store activities')} />
      <ChevronDown size={18} className={`shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`} />
    </div>
    {open && <div className="rise absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border bg-white p-1.5 shadow-2xl shadow-black/30"><p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-muted">{t('المنتجات', 'Products')}</p>
      {list.map((a) => { const sel = on.includes(a[0]); return <button key={a[0]} type="button" onClick={() => flip(a[0])} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-[15px] transition hover:bg-paper ${sel ? 'font-semibold text-ink' : 'text-text'}`}><Icon name={a[3]} size={17} className={sel ? 'text-primary' : 'text-muted'} /><span className="flex-1">{t(a[1], a[2])}</span>{sel && <Check size={17} className="text-primary" />}</button>; })}
      {!list.length && <p className="px-3 py-4 text-center text-sm text-muted">{t('ما فيه نتائج', 'No matches')}</p>}</div>}
  </div>;
}

/** معالج فتح المتجر بثلاث خطوات مثل رمز: البيانات، الشعار، التواصل والتوثيق */
export function StoreWizard({ init, host, terms }: { init: Init; host: string; terms: React.ReactNode }) {
  const { t } = useT(); const [step, setStep] = useState(0); const root = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(init.name), [own, setOwn] = useState(init.slug), slug = own ? slugify(own) : linkFrom(name), free = useFree(slug);
  const [logo, setLogo] = useState(init.logo), [phone, setPhone] = useState(init.phone.replace(/^\+966/, '')), [err, setErr] = useState('');
  const steps = [[t('بيانات المتجر', 'Store details'), t('المعلومات الأساسية', 'The basics'), 'Store'], [t('شعار المتجر', 'Store logo'), t('هوية متجرك', 'Your identity'), 'Image'], [t('التواصل والتوثيق', 'Contact and checks'), t('طرق التواصل', 'How to reach you'), 'MessageCircle']] as const;

  // إن رجع خطأ من الخادم في حقل بخطوة أخرى، ننتقل لتلك الخطوة
  useEffect(() => {
    const el = root.current; if (!el) return;
    const mo = new MutationObserver(() => { const bad = el.querySelector('[aria-invalid="true"]'); const s = bad?.closest('[data-step]')?.getAttribute('data-step'); if (s != null) setStep(Number(s)); });
    mo.observe(el, { attributes: true, subtree: true, attributeFilter: ['aria-invalid'] }); return () => mo.disconnect();
  }, []);
  const next = () => {
    setErr('');
    if (step === 0) { if (name.trim().length < 2) return setErr(t('اكتب اسم متجرك', 'Enter your store name')); if (slug.length < 2) return setErr(t('اكتب رابطًا لمتجرك', 'Enter a store link')); if (free === false) return setErr(t('الرابط محجوز، جرّب اسمًا آخر', 'That link is taken')); }
    setStep((s) => Math.min(2, s + 1)); root.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  return <div ref={root} className="mx-auto max-w-[620px]" onKeyDown={(e) => { if (e.key === 'Enter' && step < 2 && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); next(); } }}>
    <ol className="mb-8 flex items-start justify-between">{steps.map(([a, b, ic], i) => <li key={i} className="relative flex flex-1 flex-col items-center text-center">
      {i < 2 && <span className={`absolute top-6 h-0.5 w-[calc(100%-56px)] ltr:start-[calc(50%+28px)] rtl:start-[calc(50%+28px)] ${i < step ? 'bg-primary' : 'bg-line'}`} aria-hidden />}
      <button type="button" disabled={i > step} onClick={() => setStep(i)} className={`relative grid size-12 place-items-center rounded-full border-2 transition ${i === step ? 'border-primary bg-primary text-white shadow-[0_0_0_6px_rgb(234_88_12_/_0.18)]' : i < step ? 'border-primary bg-primary/15 text-primary' : 'border-line bg-white text-muted'}`} aria-current={i === step ? 'step' : undefined}>{i < step ? <Check size={20} strokeWidth={3} /> : <Icon name={ic} size={20} />}</button>
      <b className={`mt-2 text-[13px] font-semibold sm:text-sm ${i <= step ? 'text-ink' : 'text-muted'}`}>{a}</b><span className="text-[11px] text-muted sm:text-xs">{b}</span></li>)}</ol>

    <div className="card p-5 sm:p-8">
      <section data-step="0" hidden={step !== 0} className="step-in space-y-4">
        <div className="mb-6 text-center"><h2 className="text-xl">{t('أخبرنا عن متجرك', 'Tell us about your store')}</h2><p className="mt-1 text-sm text-muted">{t('هذه المعلومات ستظهر للعملاء في صفحة متجرك', 'Buyers will see this on your store page')}</p></div>
        <label className="block"><span className="sr-only">{t('اسم المتجر', 'Store name')}</span><span className="relative block"><StoreIcon size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-primary" /><input className="input min-h-12 ps-11" name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('اسم المتجر', 'Store name')} maxLength={50} /></span><FieldError /></label>
        <label className="block"><span className="sr-only">{t('رابط المتجر', 'Store link')}</span><span className="flex overflow-hidden rounded-xl border border-[#C5CCDA] bg-white focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15" dir="ltr"><span className="grid shrink-0 place-items-center bg-paper px-3 text-sm text-muted">{host}/</span><input className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none" name="slug" value={own || linkFrom(name)} onChange={(e) => setOwn(e.target.value)} placeholder="my-store" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></span><FieldError /></label>
        <div aria-live="polite">{slug.length >= 2 && (free === true ? <p className="rise flex items-center gap-2 rounded-xl bg-[#e8f8f3] px-4 py-2.5 text-sm font-semibold text-good"><CircleCheck size={18} />{t('متاح', 'Available')} <span dir="ltr" className="font-normal opacity-80">{host}/{slug}</span></p> : free === false ? <p className="rise flex items-center gap-2 rounded-xl bg-[#fdecec] px-4 py-2.5 text-sm font-semibold text-bad"><CircleX size={18} />{t('محجوز، جرّب اسمًا آخر', 'Taken, try another')}</p> : <p className="flex items-center gap-2 px-1 py-2.5 text-sm text-muted"><LoaderCircle size={16} className="animate-spin" />{t('نتأكد من الرابط…', 'Checking…')}</p>)}</div>
        <Activities init={init.activities} />
        <label className="block"><span className="label">{t('وصف قصير (اختياري)', 'Short description (optional)')}</span><textarea className="input min-h-24" name="description" defaultValue={init.description} maxLength={600} placeholder={t('مثال: قوالب عروض وجداول جاهزة لأصحاب المشاريع', 'e.g. ready-made slides and sheets for small businesses')} /><FieldError /></label>
      </section>

      <section data-step="1" hidden={step !== 1} className="step-in">
        <div className="mb-6 text-center"><h2 className="text-xl">{t('شعار متجرك', 'Your store logo')}</h2><p className="mt-1 text-sm text-muted">{t('يظهر في صفحة متجرك وجنب كل منتج. تقدر تغيّره بعدين.', 'Shown on your store and next to every product. You can change it later.')}</p></div>
        <div className="flex flex-col items-center gap-5">
          <span className="grid size-28 place-items-center overflow-hidden rounded-[28px] border-2 border-dashed bg-paper text-muted">{logo ? <img src={`/api/img/${logo}?s=400`} alt="" className="size-full object-cover" /> : <span className="grid place-items-center gap-1 text-xs"><Img size={28} />{t('بدون شعار', 'No logo')}</span>}</span>
          <div className="w-full max-w-sm"><Uploader purpose="STORE_IMAGE" accept="image/png,image/jpeg,image/webp" name="logoFileId" preview={null} label={t('ارفع الشعار', 'Upload logo')} min={400} hint={t('مربع، 1000×1000 أو أكبر، حتى 16 م.ب', 'Square, 1000×1000 or larger, up to 16 MB')} onDone={async (id) => { setLogo(id); return true; }} /></div>
        </div>
      </section>

      <section data-step="2" hidden={step !== 2} className="step-in space-y-4">
        <div className="mb-6 text-center"><h2 className="text-xl">{t('طرق التواصل', 'How buyers reach you')}</h2><p className="mt-1 text-sm text-muted">{t('رقمك ما يظهر للعملاء إلا إذا فعّلت واتساب. بيانات التوثيق نراجعها نحن فقط.', 'Your number is only shown if you turn on WhatsApp. We alone review the checks.')}</p></div>
        <label className="block"><span className="label">{t('رقم الجوال', 'Mobile number')}</span><span className="flex overflow-hidden rounded-xl border border-[#C5CCDA] bg-white focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15" dir="ltr"><span className="grid shrink-0 place-items-center gap-1 bg-paper px-3 text-sm font-medium text-ink">🇸🇦 +966</span><input className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none" name="phone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, '').replace(/^0/, '').slice(0, 9))} inputMode="tel" placeholder="5XXXXXXXX" /></span><FieldError /></label>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4"><MessageCircle size={19} className="text-good" /><span className="flex-1 text-[15px] text-ink">{t('اعرض زر واتساب في متجري بنفس الرقم', 'Show a WhatsApp button with this number')}</span><input type="checkbox" name="whatsapp" className="size-5 accent-[var(--color-primary)]" /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="label">Instagram</span><input className="input" name="instagram" defaultValue={init.instagram} dir="ltr" placeholder="username" autoCapitalize="none" /><FieldError /></label><label className="block"><span className="label">X</span><input className="input" name="x" defaultValue={init.x} dir="ltr" placeholder="username" autoCapitalize="none" /><FieldError /></label></div>
        <details className="group rounded-xl border" open><summary className="flex min-h-12 items-center gap-2 px-4 text-[15px] font-semibold text-ink"><Icon name="ShieldCheck" size={18} className="text-primary" />{t('التوثيق واستلام الأرباح', 'Verification and payouts')}<ChevronDown size={18} className="ms-auto text-muted transition group-open:rotate-180" /></summary>
          <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
            <label className="block"><span className="label">{t('صفة البائع', 'Seller type')}</span><select className="input" name="entityType" defaultValue={init.entityType}><option value="individual">{t('فرد', 'Individual')}</option><option value="freelance">{t('عمل حر بوثيقة', 'Freelancer')}</option><option value="company">{t('منشأة بسجل تجاري', 'Registered business')}</option></select></label>
            <label className="block"><span className="label">{t('رقم السجل أو الوثيقة', 'Registration number')}</span><input className="input" name="registrationNo" defaultValue={init.registrationNo} dir="ltr" /><FieldError /><span className="hint block">{t('للمنشآت والعمل الحر', 'For businesses and freelancers')}</span></label>
            <label className="block sm:col-span-2"><span className="label">{t('الاسم النظامي الكامل', 'Full legal name')}</span><input className="input" name="legalName" defaultValue={init.legalName} /><FieldError /></label>
            <label className="block"><span className="label">{t('رقم الآيبان', 'IBAN')}</span><input className="input num" name="iban" dir="ltr" placeholder="SA00 0000 0000 0000 0000 0000" /><FieldError /><span className="hint block">{t('يُخزَّن مشفّرًا', 'Stored encrypted')}</span></label>
            <label className="block"><span className="label">{t('اسم صاحب الحساب', 'Account holder')}</span><input className="input" name="ibanName" defaultValue={init.ibanName} /><FieldError /></label>
          </div></details>
        <div>{terms}</div>
      </section>

      {err && <p role="alert" className="mt-4 rounded-xl bg-[#fdecec] px-4 py-2.5 text-sm font-medium text-bad">{err}</p>}
      <div className="mt-7 flex items-center justify-between gap-3 border-t pt-5">
        {step > 0 ? <button type="button" onClick={() => setStep(step - 1)} className="btn-line btn-sm"><ChevronRight size={17} className="ltr:rotate-180" />{t('السابق', 'Back')}</button> : <span />}
        {step < 2 ? <div className="flex items-center gap-2">{step === 1 && !logo && <button type="button" onClick={next} className="btn-sm px-3 text-sm font-medium text-muted hover:text-ink">{t('تخطّي', 'Skip')}</button>}<button type="button" onClick={next} className="btn-primary min-w-32">{t('التالي', 'Next')}<ChevronLeft size={17} className="ltr:rotate-180" /></button></div> : <Submit className="btn-primary min-w-40">{t('إنشاء المتجر', 'Create store')}</Submit>}
      </div>
    </div>
  </div>;
}
