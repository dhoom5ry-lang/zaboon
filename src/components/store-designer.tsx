'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Uploader, useT } from './client';

const COLORS = ['#B85C38', '#292421', '#2457E6', '#0E7C66', '#7A3FF2', '#B4235A', '#C2571A', '#8A6A1F', '#111827'];
const IMG = 'image/png,image/jpeg,image/webp';
/** الشعار والغلاف واللون مع معاينة تتغير فورًا قبل الحفظ */
export function StoreDesigner({ name, text, logo: l0, cover: c0, accent: a0 }: { name: string; text: string; logo: string | null; cover: string | null; accent: string }) {
  const { t } = useT(); const [logo, setLogo] = useState(l0), [cover, setCover] = useState(c0), [accent, setAccent] = useState(a0.toUpperCase());
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <figure className="lg:order-last lg:sticky lg:top-28 lg:self-start"><figcaption className="label">{t('هكذا يراه الزبون', 'What buyers see')}</figcaption>
        <div className="overflow-hidden rounded-2xl border bg-paper">
          <div className="h-28" style={{ background: accent }}>{cover && <img src={`/api/img/${cover}?w=1600`} alt="" className="size-full object-cover" />}</div>
          <div className="px-4 pb-5">
            <div className="relative -mt-8 size-16 overflow-hidden rounded-2xl border-4 border-paper">{logo ? <img src={`/api/img/${logo}?s=400`} alt="" className="size-full bg-white object-cover" /> : <span className="grid size-full place-items-center font-display text-2xl font-semibold text-white" style={{ background: accent }}>{name.replace(/^(متجر|استوديو|دار|ال)\s*/, '').trim()[0]}</span>}</div>
            <p className="mt-2 font-display text-lg font-semibold text-ink">{name}</p><p className="line-clamp-2 text-[13px] text-muted">{text || t('وصف متجرك يظهر هنا', 'Your description appears here')}</p>
            <div className="mt-4 grid grid-cols-2 gap-3" aria-hidden>{[0, 1].map((i) => <div key={i} className="overflow-hidden rounded-xl border bg-white"><div className="aspect-[4/3] opacity-20" style={{ background: accent }} /><div className="space-y-1.5 p-3"><div className="h-2.5 w-4/5 rounded bg-[#EADBCB]" /><div className="h-2.5 w-2/5 rounded bg-[#EADBCB]" /></div></div>)}</div>
          </div>
        </div>
      </figure>
      <div className="grid gap-5">
        <div><p className="label">{t('الشعار', 'Logo')}</p><Uploader purpose="STORE_IMAGE" accept={IMG} name="logoFileId" preview={logo} onDone={async (id) => { setLogo(id); return true; }} label={t('اختيار صورة', 'Choose image')} min={400} hint={t('مربعة، 1000×1000 أو أكبر، حتى 16 م.ب', 'Square, 1000×1000 or larger, up to 16 MB')} /></div>
        <div><p className="label">{t('الغلاف (اختياري)', 'Cover (optional)')}</p><Uploader purpose="STORE_IMAGE" accept={IMG} name="coverFileId" preview={cover} onDone={async (id) => { setCover(id); return true; }} label={t('اختيار صورة', 'Choose image')} min={2400} hint={t('عريضة، 3840×960 لأعلى جودة، حتى 16 م.ب', 'Wide, 3840×960 for best quality, up to 16 MB')} /></div>
        <fieldset><legend className="label">{t('لون المتجر', 'Store colour')}</legend><div className="flex flex-wrap items-center gap-2.5">
          {COLORS.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={accent === c} onClick={() => setAccent(c)} className="grid size-11 place-items-center rounded-full text-white" style={{ background: c }}>{accent === c && <Check size={20} strokeWidth={3} />}</button>)}
          <label className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-white ps-2 pe-4 text-sm text-ink"><input type="color" value={accent} onChange={(e) => setAccent(e.target.value.toUpperCase())} className="size-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />{t('لون آخر', 'Other')}</label>
        </div><input type="hidden" name="accent" value={accent} /></fieldset>
      </div>
    </div>
  );
}
