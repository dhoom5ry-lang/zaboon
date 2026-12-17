'use client';
import { useEffect, useState } from 'react';
import { slugify } from '@/lib/format';
import { linkFrom } from '@/lib/store-link';
import { FieldError } from './field-error';
import { useT } from './client';

/** يسأل الخادم إن كان الرابط متاحًا بعد توقف الكتابة */
function useFree(slug: string) {
  const [free, set] = useState<boolean | null>(null);
  useEffect(() => {
    set(null);
    if (slug.length < 2) return;
    const c = new AbortController();
    const id = setTimeout(() => fetch(`/api/store-name?q=${encodeURIComponent(slug)}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((d) => d && set(d.free)).catch(() => {}), 350);
    return () => { clearTimeout(id); c.abort(); };
  }, [slug]);
  return free;
}
function LinkPreview({ host, slug }: { host: string; slug: string }) {
  const { t } = useT(); const free = useFree(slug);
  return <p className="rounded-xl bg-paper px-4 py-3 text-[15px] sm:col-span-2" aria-live="polite">{t('رابط متجرك:', 'Your store link:')} <b dir="ltr" className="inline-block break-all font-semibold text-ink">{host}/{slug || '…'}</b>{free === true && <span className="ms-2 text-good">{t('متاح', 'Available')}</span>}{free === false && <span className="ms-2 text-bad">{t('محجوز، جرّب اسمًا آخر', 'Taken, try another')}</span>}</p>;
}
const linkInput = { className: 'input', name: 'slug', dir: 'ltr', placeholder: 'reem', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } as const;

/** اسم المتجر ورابطه: الرابط يتكوّن مع كتابة الاسم، ويتوقف عن التبدّل إن عدّله البائع بنفسه */
export function StoreNameFields({ name: n0, slug: s0, host }: { name: string; slug: string; host: string }) {
  const { t } = useT(); const [name, setName] = useState(n0), [own, setOwn] = useState(s0);
  return <>
    <label className="block"><span className="label">{t('اسم المتجر', 'Store name')}</span><input className="input" name="name" value={name} onChange={(e) => setName(e.target.value)} /><FieldError /></label>
    <label className="block"><span className="label">{t('رابط المتجر', 'Store link')}</span><input {...linkInput} value={own || linkFrom(name)} onChange={(e) => setOwn(e.target.value)} /><FieldError /></label>
    <LinkPreview host={host} slug={own ? slugify(own) : linkFrom(name)} />
  </>;
}
export function StoreLinkField({ slug: s0, host }: { slug: string; host: string }) {
  const { t } = useT(); const [v, set] = useState(s0);
  return <div className="grid gap-4"><label className="block"><span className="label">{t('رابط المتجر', 'Store link')}</span><input {...linkInput} value={v} onChange={(e) => set(e.target.value)} /><FieldError /></label><LinkPreview host={host} slug={slugify(v)} /></div>;
}
