import type { ReactNode } from 'react';
import type { StorePage } from '@/lib/store-page';

/** يرسم صفحة المتجر من تصميم البائع. يُستخدم في صفحة المتجر وفي معاينة المحرّر، فلا يستورد شيئًا من الخادم. */
const img = (id: string, w: number) => `/api/img/${id}?v=2&w=${w}`;
const HERO_H = { none: '', md: 'min-h-[320px] sm:min-h-[420px]', lg: 'min-h-[440px] sm:min-h-[580px]', full: 'min-h-[78svh]' } as const;
const SHAPE = { wide: 'aspect-[21/8]', tall: 'aspect-[4/5] sm:aspect-[16/9]', square: 'aspect-square sm:aspect-[2/1]' } as const;

const Go = ({ href, children, className, style }: { href?: string; children: ReactNode; className?: string; style?: React.CSSProperties }) => (href ? <a href={href} className={className} style={style} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>{children}</a> : <div className={className} style={style}>{children}</div>);

export function StoreBar({ page, accent }: { page: StorePage; accent: string }) {
  if (!page.bar.text) return null;
  return <Go href={page.bar.href || undefined} className="block px-4 py-2.5 text-center text-[14px] font-semibold text-white" style={{ background: accent }}>{page.bar.text}</Go>;
}

/** الواجهة الكبيرة: صورة الغلاف بعرض الشاشة، تعتيم، عنوان ونص وزر */
export function StoreHero({ page, accent, cover, logo, name, preview }: { page: StorePage; accent: string; cover: string | null; logo?: ReactNode; name: string; preview?: boolean }) {
  const h = page.hero;
  if (h.size === 'none') return null;
  const center = h.align === 'center';
  return (
    <section className={`relative isolate flex overflow-hidden ${preview ? 'min-h-[260px]' : HERO_H[h.size]} ${center ? 'items-center justify-center text-center' : 'items-end'}`} style={{ background: accent }}>
      {cover && <img src={img(cover, 1600)} alt="" className="absolute inset-0 -z-10 size-full object-cover" />}
      <span className="absolute inset-0 -z-10" style={{ background: `linear-gradient(to top, rgb(0 0 0 / ${Math.min(0.92, h.dim / 100 + 0.2)}), rgb(0 0 0 / ${h.dim / 100}))` }} aria-hidden />
      <div className={`w-full max-w-[1180px] px-5 py-12 text-white sm:px-8 mx-auto`}>
        <div className={`max-w-2xl ${center ? 'mx-auto' : ''}`}>
          {logo && <div className={`mb-5 inline-block rounded-[22px] ring-4 ring-white/25`}>{logo}</div>}
          <h2 className={`font-display font-bold leading-[1.1] !text-white ${preview ? 'text-2xl' : 'text-[34px] sm:text-[56px]'}`}>{h.title || name}</h2>
          {h.text && <p className={`mt-3 whitespace-pre-line text-white/85 ${preview ? 'text-sm' : 'text-[17px] sm:text-xl'}`}>{h.text}</p>}
          {h.cta && <a href="#products" className={`mt-7 inline-flex min-h-12 items-center rounded-full bg-white px-7 font-semibold transition hover:bg-white/90 ${preview ? 'mt-4 min-h-10 px-5 text-sm' : 'text-[16px]'}`} style={{ color: accent }}>{h.cta}</a>}
        </div>
      </div>
    </section>
  );
}

/** الأقسام بالترتيب الذي اختاره البائع. featured و products يمرّران جاهزين من الصفحة */
export function StoreBlocks({ page, accent, slots, preview }: { page: StorePage; accent: string; slots: { featured: ReactNode; products: ReactNode }; preview?: boolean }) {
  return <>{page.blocks.map((b) => {
    if (b.type === 'featured') return slots.featured ? <div key={b.id}>{slots.featured}</div> : null;
    if (b.type === 'products') return <div key={b.id} id="products" className="scroll-mt-28">{slots.products}</div>;
    if (b.type === 'banner') return (
      <section key={b.id} className={preview ? 'mt-4' : 'mt-10'}>
        <Go href={b.href || undefined} className={`group relative block overflow-hidden rounded-[22px] ${SHAPE[b.shape]}`}>
          <img src={img(b.image, 1600)} alt={b.title ?? ''} className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.03]" loading="lazy" />
          {(b.title || b.text) && <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 via-black/10 to-transparent p-5 sm:p-8"><div className="text-white"><p className={`font-display font-bold ${preview ? 'text-lg' : 'text-2xl sm:text-[34px]'}`}>{b.title}</p>{b.text && <p className="mt-1 max-w-xl text-white/85 sm:text-lg">{b.text}</p>}</div></div>}
        </Go>
      </section>
    );
    if (b.type === 'twin') return (
      <section key={b.id} className={`grid gap-4 sm:grid-cols-2 ${preview ? 'mt-4 grid-cols-2' : 'mt-10'}`}>
        {b.images.map((im, i) => <Go key={i} href={b.hrefs[i] || undefined} className="group relative block aspect-[4/3] overflow-hidden rounded-[22px]"><img src={img(im, 1200)} alt="" className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.03]" loading="lazy" /></Go>)}
      </section>
    );
    if (b.type === 'text') {
      const box = b.style === 'card' ? 'rounded-[22px] border bg-white p-6 sm:p-10' : b.style === 'accent' ? 'rounded-[22px] p-6 text-white sm:p-10' : 'py-2';
      return (
        <section key={b.id} className={`${preview ? 'mt-4' : 'mt-10'} ${box} ${b.align === 'center' ? 'text-center' : ''}`} style={b.style === 'accent' ? { background: accent } : undefined}>
          {b.title && <h2 className={`font-display font-bold ${preview ? 'text-lg' : 'text-2xl sm:text-[34px]'} ${b.style === 'accent' ? 'text-white' : 'text-ink'}`}>{b.title}</h2>}
          {b.text && <p className={`mt-2 whitespace-pre-line ${b.align === 'center' ? 'mx-auto' : ''} max-w-3xl ${preview ? 'text-sm' : 'text-[16px] sm:text-lg'} ${b.style === 'accent' ? 'text-white/85' : 'text-muted'}`}>{b.text}</p>}
        </section>
      );
    }
    return null;
  })}</>;
}

/** خلفية الصفحة: صورة ثابتة أو لون، مع تفتيح حتى تبقى البطاقات مقروءة */
export function storeBackground(page: StorePage): React.CSSProperties | undefined {
  const g = page.bg;
  if (g.image) return { backgroundImage: `linear-gradient(rgb(255 255 255 / ${g.dim / 100}), rgb(255 255 255 / ${g.dim / 100})), url(${img(g.image, 1600)})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' };
  if (g.color) return { background: g.color };
  return undefined;
}
