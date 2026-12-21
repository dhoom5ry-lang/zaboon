'use client';
import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Columns2, Image as ImageIcon, LayoutPanelTop, Megaphone, Monitor, Smartphone, Sparkles, Trash2, Type, Upload, LoaderCircle } from 'lucide-react';
import type { Block, StorePage } from '@/lib/store-page';
import { StoreBar, StoreBlocks, StoreHero, storeBackground } from './store-sections';
import { Submit, upload, useT } from './client';

const IMG = 'image/png,image/jpeg,image/webp';
const uid = () => Math.random().toString(36).slice(2, 10);

/** زر يرفع صورة واحدة بجودتها الأصلية ويرجّع رقمها */
function Pick({ value, onChange, label, wide }: { value: string; onChange: (id: string) => void; label: string; wide?: boolean }) {
  const { t } = useT(); const ref = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(0); const [err, setErr] = useState('');
  const take = async (f?: File) => {
    if (!f) return; setErr(''); setBusy(1);
    try { onChange(await upload(f, 'STORE_IMAGE', (p) => setBusy(Math.max(1, p)))); } catch { setErr(t('ما انرفعت الصورة. جرّب صورة PNG أو JPG أصغر من 8MB.', 'Upload failed. Try a PNG or JPG under 8MB.')); }
    setBusy(0);
  };
  return <div>
    <button type="button" onClick={() => ref.current?.click()} className={`group relative grid w-full place-items-center overflow-hidden rounded-xl border-2 border-dashed bg-paper text-muted transition hover:border-primary hover:text-primary ${wide ? 'aspect-[21/8]' : 'aspect-[4/3]'}`}>
      {value && <img src={`/api/img/${value}?v=2&w=800`} alt="" className="absolute inset-0 size-full object-cover" />}
      <span className={`relative flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${value ? 'bg-black/55 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100' : ''}`}>{busy ? <><LoaderCircle size={16} className="animate-spin" />{busy > 1 ? `${busy}%` : ''}</> : <><Upload size={16} />{value ? t('تغيير الصورة', 'Change') : label}</>}</span>
    </button>
    <input ref={ref} type="file" accept={IMG} hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
    {err && <p className="mt-1 text-xs text-bad">{err}</p>}
  </div>;
}

const Seg = <T extends string>({ value, set, opts }: { value: T; set: (v: T) => void; opts: [T, string][] }) => (
  <div className="flex flex-wrap gap-1 rounded-xl bg-paper p-1">{opts.map(([v, l]) => <button key={v} type="button" onClick={() => set(v)} className={`min-h-9 flex-1 rounded-lg px-3 text-sm font-medium transition ${value === v ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{l}</button>)}</div>
);
const In = ({ label, value, set, area, ph, ltr }: { label: string; value: string; set: (v: string) => void; area?: boolean; ph?: string; ltr?: boolean }) => (
  <label className="block"><span className="label">{label}</span>{area ? <textarea className="input min-h-20" value={value} onChange={(e) => set(e.target.value)} placeholder={ph} /> : <input className="input" value={value} onChange={(e) => set(e.target.value)} placeholder={ph} dir={ltr ? 'ltr' : undefined} />}</label>
);
function Card({ title, icon, children, tools }: { title: string; icon: ReactNode; children: ReactNode; tools?: ReactNode }) {
  return <section className="card p-4"><div className="mb-3 flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-tint text-primary">{icon}</span><h3 className="flex-1 text-[15px] font-semibold text-ink">{title}</h3>{tools}</div><div className="space-y-3">{children}</div></section>;
}

/** محرّر صفحة المتجر: شريط علوي، واجهة كبيرة، خلفية، وأقسام يرتّبها البائع، مع معاينة حيّة */
export function StoreBuilder({ initial, accent, cover: c0, name, logo }: { initial: StorePage; accent: string; cover: string | null; name: string; logo: string | null }) {
  const { t } = useT(); const [p, setP] = useState<StorePage>(initial); const [cover, setCover] = useState(c0 ?? ''); const [view, setView] = useState<'phone' | 'desk'>('desk');
  const up = (f: (x: StorePage) => StorePage) => setP((x) => f(structuredClone(x)));
  const setBlock = (id: string, patch: Partial<Block>) => up((x) => ({ ...x, blocks: x.blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)) }));
  const move = (i: number, d: number) => up((x) => { const j = i + d; if (j < 0 || j >= x.blocks.length) return x; [x.blocks[i], x.blocks[j]] = [x.blocks[j], x.blocks[i]]; return x; });
  const add = (b: Block) => up((x) => { const at = x.blocks.findIndex((y) => y.type === 'products'); x.blocks.splice(at < 0 ? x.blocks.length : at, 0, b); return x; });
  const NAMES: Record<Block['type'], string> = { banner: t('بانر', 'Banner'), twin: t('بانرين جنب بعض', 'Two banners'), text: t('نص', 'Text'), featured: t('منتجات مميزة', 'Featured products'), products: t('كل المنتجات', 'All products') };
  const ICONS: Record<Block['type'], ReactNode> = { banner: <ImageIcon size={16} />, twin: <Columns2 size={16} />, text: <Type size={16} />, featured: <Sparkles size={16} />, products: <LayoutPanelTop size={16} /> };
  const ph = (n: number) => <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: n }, (_, i) => <div key={i} className="overflow-hidden rounded-xl border bg-white"><div className="aspect-[4/3] opacity-25" style={{ background: accent }} /><div className="space-y-1.5 p-2.5"><div className="h-2 w-4/5 rounded bg-[#EADBCB]" /><div className="h-2 w-2/5 rounded bg-[#EADBCB]" /></div></div>)}</div>;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[400px_1fr]">
      <input type="hidden" name="page" value={JSON.stringify(p)} /><input type="hidden" name="coverFileId" value={cover} />
      <div className="grid gap-4">
        <Card title={t('الشريط العلوي', 'Top bar')} icon={<Megaphone size={16} />}>
          <In label={t('النص', 'Text')} value={p.bar.text} set={(v) => up((x) => ({ ...x, bar: { ...x.bar, text: v } }))} ph={t('مثال: خصم 20% على كل القوالب لين نهاية الأسبوع', 'e.g. 20% off all templates this week')} />
          <In label={t('رابط (اختياري)', 'Link (optional)')} value={p.bar.href} set={(v) => up((x) => ({ ...x, bar: { ...x.bar, href: v } }))} ph="/product/..." ltr />
        </Card>
        <Card title={t('الواجهة الكبيرة', 'Hero')} icon={<Monitor size={16} />}>
          <Seg value={p.hero.size} set={(v) => up((x) => ({ ...x, hero: { ...x.hero, size: v } }))} opts={[['none', t('بدون', 'Off')], ['md', t('متوسطة', 'Medium')], ['lg', t('كبيرة', 'Large')], ['full', t('كامل الشاشة', 'Full')]]} />
          {p.hero.size !== 'none' && <>
            <div><span className="label">{t('صورة الخلفية', 'Background image')}</span><Pick value={cover} onChange={setCover} label={t('ارفع صورة عريضة', 'Upload a wide image')} wide /></div>
            <In label={t('العنوان', 'Headline')} value={p.hero.title} set={(v) => up((x) => ({ ...x, hero: { ...x.hero, title: v } }))} ph={name} />
            <In area label={t('النص تحته', 'Text')} value={p.hero.text} set={(v) => up((x) => ({ ...x, hero: { ...x.hero, text: v } }))} ph={t('جملة تعرّف بمتجرك', 'One line about your store')} />
            <In label={t('نص الزر (اختياري)', 'Button text (optional)')} value={p.hero.cta} set={(v) => up((x) => ({ ...x, hero: { ...x.hero, cta: v } }))} ph={t('تسوّق الآن', 'Shop now')} />
            <Seg value={p.hero.align} set={(v) => up((x) => ({ ...x, hero: { ...x.hero, align: v } }))} opts={[['center', t('بالوسط', 'Centre')], ['start', t('على الجنب', 'Side')]]} />
            <label className="block"><span className="label">{t('تعتيم الصورة', 'Darken image')} <span className="num text-muted">{p.hero.dim}%</span></span><input type="range" min={0} max={80} value={p.hero.dim} onChange={(e) => up((x) => ({ ...x, hero: { ...x.hero, dim: +e.target.value } }))} className="w-full accent-[var(--color-primary)]" /></label>
          </>}
        </Card>
        <Card title={t('خلفية الصفحة', 'Page background')} icon={<ImageIcon size={16} />}>
          <Pick value={p.bg.image} onChange={(id) => up((x) => ({ ...x, bg: { ...x.bg, image: id, dim: x.bg.dim || 70 } }))} label={t('ارفع صورة خلفية', 'Upload a background')} wide />
          <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm text-muted">{t('أو لون', 'or colour')}<input type="color" value={p.bg.color || '#f4e8d8'} onChange={(e) => up((x) => ({ ...x, bg: { ...x.bg, color: e.target.value } }))} className="h-9 w-14 cursor-pointer rounded-lg border bg-white p-1" /></label>{(p.bg.image || p.bg.color) && <button type="button" className="text-sm text-bad underline underline-offset-4" onClick={() => up((x) => ({ ...x, bg: { image: '', color: '', dim: 0 } }))}>{t('إزالة الخلفية', 'Remove background')}</button>}</div>
          {p.bg.image && <label className="block"><span className="label">{t('تفتيح الصورة عشان يبان النص', 'Lighten for readability')} <span className="num text-muted">{p.bg.dim}%</span></span><input type="range" min={0} max={90} value={p.bg.dim} onChange={(e) => up((x) => ({ ...x, bg: { ...x.bg, dim: +e.target.value } }))} className="w-full accent-[var(--color-primary)]" /></label>}
        </Card>
        <Card title={t('أقسام الصفحة', 'Page sections')} icon={<LayoutPanelTop size={16} />}>
          <p className="text-[13px] text-muted">{t('رتّبها بالأسهم. القسم الجديد ينضاف قبل «كل المنتجات»، وتقدر تحرّكه لأي مكان.', 'Reorder with the arrows. New sections go before "All products"; move them anywhere.')}</p>
          <ol className="space-y-2">{p.blocks.map((b, i) => (
            <li key={b.id} className="rounded-xl border bg-white">
              <div className="flex items-center gap-2 px-3 py-2"><span className="text-primary">{ICONS[b.type]}</span><b className="flex-1 text-sm font-semibold text-ink">{NAMES[b.type]}</b>
                <button type="button" aria-label={t('لفوق', 'Up')} disabled={!i} onClick={() => move(i, -1)} className="icon-btn !size-8 disabled:opacity-30"><ArrowUp size={16} /></button>
                <button type="button" aria-label={t('لتحت', 'Down')} disabled={i === p.blocks.length - 1} onClick={() => move(i, 1)} className="icon-btn !size-8 disabled:opacity-30"><ArrowDown size={16} /></button>
                {b.type !== 'products' && <button type="button" aria-label={t('حذف', 'Delete')} onClick={() => up((x) => ({ ...x, blocks: x.blocks.filter((y) => y.id !== b.id) }))} className="icon-btn !size-8 hover:text-bad"><Trash2 size={16} /></button>}
              </div>
              {b.type === 'banner' && <div className="space-y-3 border-t p-3"><Pick value={b.image} onChange={(id) => setBlock(b.id, { image: id })} label={t('صورة البانر', 'Banner image')} wide />
                <Seg value={b.shape} set={(v) => setBlock(b.id, { shape: v })} opts={[['wide', t('عريض', 'Wide')], ['tall', t('طويل', 'Tall')], ['square', t('مربع', 'Square')]]} />
                <In label={t('عنوان فوق الصورة (اختياري)', 'Title on image (optional)')} value={b.title ?? ''} set={(v) => setBlock(b.id, { title: v })} /><In label={t('نص صغير (اختياري)', 'Small text (optional)')} value={b.text ?? ''} set={(v) => setBlock(b.id, { text: v })} /><In label={t('رابط عند الضغط (اختياري)', 'Link (optional)')} value={b.href ?? ''} set={(v) => setBlock(b.id, { href: v })} ph="/product/..." ltr /></div>}
              {b.type === 'twin' && <div className="grid grid-cols-2 gap-2 border-t p-3">{[0, 1].map((k) => <div key={k} className="space-y-2"><Pick value={b.images[k]} onChange={(id) => setBlock(b.id, { images: (k ? [b.images[0], id] : [id, b.images[1]]) as [string, string] })} label={t('صورة', 'Image')} /><input className="input !min-h-9 text-sm" dir="ltr" placeholder={t('رابط', 'Link')} value={b.hrefs[k]} onChange={(e) => setBlock(b.id, { hrefs: (k ? [b.hrefs[0], e.target.value] : [e.target.value, b.hrefs[1]]) as [string, string] })} /></div>)}</div>}
              {b.type === 'text' && <div className="space-y-3 border-t p-3"><In label={t('العنوان', 'Title')} value={b.title} set={(v) => setBlock(b.id, { title: v })} /><In area label={t('النص', 'Text')} value={b.text} set={(v) => setBlock(b.id, { text: v })} /><Seg value={b.style} set={(v) => setBlock(b.id, { style: v })} opts={[['plain', t('بسيط', 'Plain')], ['card', t('بطاقة', 'Card')], ['accent', t('بلون المتجر', 'Accent')]]} /><Seg value={b.align} set={(v) => setBlock(b.id, { align: v })} opts={[['center', t('بالوسط', 'Centre')], ['start', t('على الجنب', 'Side')]]} /></div>}
            </li>))}</ol>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-line btn-sm" onClick={() => add({ id: uid(), type: 'banner', image: '', shape: 'wide' })}><ImageIcon size={16} />{t('بانر', 'Banner')}</button>
            <button type="button" className="btn-line btn-sm" onClick={() => add({ id: uid(), type: 'twin', images: ['', ''], hrefs: ['', ''] })}><Columns2 size={16} />{t('بانرين', 'Two banners')}</button>
            <button type="button" className="btn-line btn-sm" onClick={() => add({ id: uid(), type: 'text', title: '', text: '', style: 'card', align: 'center' })}><Type size={16} />{t('نص', 'Text')}</button>
            {!p.blocks.some((b) => b.type === 'featured') && <button type="button" className="btn-line btn-sm" onClick={() => add({ id: 'featured', type: 'featured' })}><Sparkles size={16} />{t('منتجات مميزة', 'Featured')}</button>}
          </div>
        </Card>
        <div className="sticky bottom-3 z-10"><Submit className="btn-primary w-full !min-h-13 shadow-lg">{t('احفظ تصميم المتجر', 'Save store design')}</Submit></div>
      </div>

      <figure className="xl:sticky xl:top-24">
        <div className="mb-2 flex items-center justify-between"><figcaption className="label !mb-0">{t('معاينة حيّة: هكذا يشوفه الزبون', 'Live preview: what buyers see')}</figcaption>
          <div className="flex gap-1 rounded-xl bg-paper p-1"><button type="button" aria-label={t('كمبيوتر', 'Desktop')} onClick={() => setView('desk')} className={`grid size-8 place-items-center rounded-lg ${view === 'desk' ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}><Monitor size={16} /></button><button type="button" aria-label={t('جوال', 'Phone')} onClick={() => setView('phone')} className={`grid size-8 place-items-center rounded-lg ${view === 'phone' ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}><Smartphone size={16} /></button></div></div>
        <div className={`preview-light mx-auto overflow-hidden rounded-[22px] border bg-[#F4E8D8] ${view === 'phone' ? 'max-w-[380px]' : ''}`}>
          <div className="max-h-[78vh] overflow-y-auto">
            <StoreBar page={p} accent={accent} />
            {p.hero.size !== 'none' ? <StoreHero preview page={p} accent={accent} cover={cover || null} name={name} logo={logo ? <img src={`/api/img/${logo}?v=2&w=160`} alt="" className="size-14 rounded-[18px] bg-white object-cover" /> : undefined} /> : <div className="h-24" style={{ background: accent }}>{cover && <img src={`/api/img/${cover}?v=2&w=800`} alt="" className="size-full object-cover" />}</div>}
            <div className="px-4 pb-6" style={storeBackground({ ...p, blocks: p.blocks.filter((b) => b.type !== 'banner' || b.image) })}>
              <p className="pt-4 font-display text-lg font-semibold text-ink">{name}</p>
              <StoreBlocks preview page={{ ...p, blocks: p.blocks.filter((b) => (b.type !== 'banner' || b.image) && (b.type !== 'twin' || (b.images[0] && b.images[1]))) }} accent={accent} slots={{ featured: <div className="mt-4"><p className="text-sm font-semibold text-ink">{t('منتجات مميزة', 'Featured')}</p>{ph(4)}</div>, products: <div className="mt-6"><p className="text-sm font-semibold text-ink">{t('كل المنتجات', 'All products')}</p>{ph(view === 'phone' ? 4 : 8)}</div> }} />
            </div>
          </div>
        </div>
      </figure>
    </div>
  );
}
