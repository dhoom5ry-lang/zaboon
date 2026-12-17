'use client';
import { useEffect, useState } from 'react';
import { slugify } from '@/lib/format';
import { linkFrom } from '@/lib/store-link';
import { FieldError } from './field-error';
import { useT } from './client';

/** اسم المتجر ورابطه: الرابط يتكوّن مع كتابة الاسم، ويتوقف عن التبدّل إن عدّله البائع بنفسه */
export function StoreNameFields({ name: n0, slug: s0, host }: { name: string; slug: string; host: string }) {
  const { t } = useT();
  const [name, setName] = useState(n0), [own, setOwn] = useState(s0), [free, setFree] = useState<boolean | null>(null);
  const slug = own ? slugify(own) : linkFrom(name);
  useEffect(() => {
    setFree(null);
    if (slug.length < 2) return;
    const c = new AbortController();
    const id = setTimeout(() => fetch(`/api/store-name?q=${encodeURIComponent(slug)}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setFree(d.free)).catch(() => {}), 350);
    return () => { clearTimeout(id); c.abort(); };
  }, [slug]);
  return <>
    <label className="block"><span className="label">{t('اسم المتجر', 'Store name')}</span><input className="input" name="name" value={name} onChange={(e) => setName(e.target.value)} /><FieldError /></label>
    <label className="block"><span className="label">{t('رابط المتجر', 'Store link')}</span><input className="input" name="slug" value={own || linkFrom(name)} onChange={(e) => setOwn(e.target.value)} dir="ltr" placeholder="reem" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><FieldError /></label>
    <p className="rounded-xl bg-paper px-4 py-3 text-[15px] sm:col-span-2" aria-live="polite">{t('رابط متجرك:', 'Your store link:')} <b dir="ltr" className="inline-block break-all font-semibold text-ink">{host}/{slug || '…'}</b>{free === true && <span className="ms-2 text-good">{t('متاح', 'Available')}</span>}{free === false && <span className="ms-2 text-bad">{t('محجوز، جرّب اسمًا آخر', 'Taken, try another')}</span>}</p>
  </>;
}
