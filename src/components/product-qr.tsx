'use client';
import { useState } from 'react';
import { Check, Download, Share2 } from 'lucide-react';
import { toast, useT } from './client';

/** معاينة رمز المنتج بالألوان، ثم تحميله صورة أو مشاركته مباشرة */
export function ProductQr({ id, title, colors, live }: { id: string; title: string; colors: string[]; live: boolean }) {
  const { t } = useT(); const [color, set] = useState(colors[0]), [busy, setBusy] = useState(false);
  const src = `/api/qr/${id}?color=${color.slice(1)}`, png = `${src}&type=png`;
  const share = async () => {
    setBusy(true);
    try {
      const file = new File([await (await fetch(png)).blob()], 'zaboon-qr.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title }); else { toast(t('متصفحك لا يدعم مشاركة الصور. حمّلها ثم انشرها', 'Your browser cannot share images. Download it instead'), 'bad'); }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast(t('تعذّرت المشاركة. جرّب التحميل', 'Could not share. Try downloading'), 'bad'); }
    setBusy(false);
  };
  return <div className="grid items-center gap-5 sm:grid-cols-[220px_1fr]">
    <img src={src} alt={t(`رمز QR لمنتج ${title}`, `QR code for ${title}`)} width={220} height={220} className="mx-auto aspect-square w-full max-w-[260px] rounded-2xl border bg-white" />
    <div className="grid gap-4"><p className="text-[15px]">{t('حمّله وانشره في حساباتك أو اطبعه. من يصوّره بجواله تفتح له صفحة المنتج، وتشوف زياراته في لوحتك.', 'Post or print it. Scanning opens the product page, and visits show in your dashboard.')}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('لون الرمز', 'Code colour')}>{colors.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={c === color} onClick={() => set(c)} className="grid size-11 place-items-center rounded-full text-white" style={{ background: c }}>{c === color && <Check size={19} strokeWidth={3} />}</button>)}</div>
      {!live && <p className="rounded-xl bg-[#fff4e0] px-4 py-3 text-[14px] text-warn">{t('المنتج غير منشور الآن. انشر الرمز بعد ما يصير المنتج معروضًا للزبائن.', 'This product is not live yet. Share the code once it is.')}</p>}
      <div className="flex flex-wrap gap-2"><a href={png} download className="btn-primary"><Download size={18} />{t('تحميل الصورة', 'Download image')}</a><button type="button" className="btn-line" disabled={busy} onClick={share}><Share2 size={18} />{t('مشاركة', 'Share')}</button></div>
    </div>
  </div>;
}
