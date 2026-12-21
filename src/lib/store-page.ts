/** تصميم صفحة المتجر كما يحفظه المحرّر. يُقرأ في الخادم والمتصفح، فلا يستورد شيئًا من الخادم. */
export type Banner = { id: string; type: 'banner'; image: string; href?: string; title?: string; text?: string; shape: 'wide' | 'tall' | 'square' };
export type Twin = { id: string; type: 'twin'; images: [string, string]; hrefs: [string, string] };
export type TextBlock = { id: string; type: 'text'; title: string; text: string; style: 'plain' | 'card' | 'accent'; align: 'start' | 'center' };
export type Block = Banner | Twin | TextBlock | { id: string; type: 'featured' } | { id: string; type: 'products' };
export type StorePage = {
  bar: { text: string; href: string };
  hero: { size: 'none' | 'md' | 'lg' | 'full'; title: string; text: string; cta: string; align: 'start' | 'center'; dim: number };
  bg: { image: string; color: string; dim: number };
  blocks: Block[];
};

export const EMPTY_PAGE: StorePage = {
  bar: { text: '', href: '' },
  hero: { size: 'none', title: '', text: '', cta: '', align: 'center', dim: 35 },
  bg: { image: '', color: '', dim: 0 },
  blocks: [{ id: 'featured', type: 'featured' }, { id: 'products', type: 'products' }],
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');
const pick = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const num = (v: unknown, min: number, max: number, d: number) => (typeof v === 'number' && isFinite(v) ? Math.round(Math.min(max, Math.max(min, v))) : d);
const fileId = (v: unknown) => (typeof v === 'string' && /^[\w-]{10,40}$/.test(v) ? v : '');
/** روابط داخلية تبدأ بـ / أو https فقط */
export const safeHref = (v: unknown) => { const s = str(v, 300); return /^\/(?!\/)[^\s]*$/.test(s) || /^https:\/\/[^\s]+$/.test(s) ? s : ''; };

/** يقرأ أي قيمة محفوظة أو مرسلة ويرجّع تصميمًا سليمًا بحدود واضحة */
export function readPage(raw: unknown): StorePage {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const blocks: Block[] = [];
  const seen = new Set<string>();
  // متجر ما فتح المحرّر: نفس ترتيبه القديم (المميزة ثم كل المنتجات)
  for (const b of Array.isArray(r.blocks) ? r.blocks.slice(0, 24) : EMPTY_PAGE.blocks) {
    if (!b || typeof b !== 'object') continue;
    const id = /^[\w-]{1,30}$/.test(b.id) && !seen.has(b.id) ? b.id : Math.random().toString(36).slice(2, 10);
    if (b.type === 'banner') { const image = fileId(b.image); if (image) blocks.push({ id, type: 'banner', image, href: safeHref(b.href), title: str(b.title, 80), text: str(b.text, 200), shape: pick(b.shape, ['wide', 'tall', 'square'] as const, 'wide') }); }
    else if (b.type === 'twin') { const a = fileId(b.images?.[0]), c = fileId(b.images?.[1]); if (a && c) blocks.push({ id, type: 'twin', images: [a, c], hrefs: [safeHref(b.hrefs?.[0]), safeHref(b.hrefs?.[1])] }); }
    else if (b.type === 'text') { const title = str(b.title, 100), text = str(b.text, 1200); if (title || text) blocks.push({ id, type: 'text', title, text, style: pick(b.style, ['plain', 'card', 'accent'] as const, 'plain'), align: pick(b.align, ['start', 'center'] as const, 'center') }); }
    else if ((b.type === 'featured' || b.type === 'products') && !blocks.some((x) => x.type === b.type)) blocks.push({ id: b.type, type: b.type });
    seen.add(blocks.at(-1)?.id ?? '');
  }
  if (!blocks.some((b) => b.type === 'products')) blocks.push({ id: 'products', type: 'products' });
  const h = r.hero ?? {}, g = r.bg ?? {}, bar = r.bar ?? {};
  return {
    bar: { text: str(bar.text, 120), href: safeHref(bar.href) },
    hero: { size: pick(h.size, ['none', 'md', 'lg', 'full'] as const, 'none'), title: str(h.title, 80), text: str(h.text, 220), cta: str(h.cta, 30), align: pick(h.align, ['start', 'center'] as const, 'center'), dim: num(h.dim, 0, 80, 35) },
    bg: { image: fileId(g.image), color: /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : '', dim: num(g.dim, 0, 90, 0) },
    blocks,
  };
}

/** صور التصميم كلها، للتحقق أنها ملك البائع */
export const pageImages = (p: StorePage) => [p.bg.image, ...p.blocks.flatMap((b) => (b.type === 'banner' ? [b.image] : b.type === 'twin' ? b.images : []))].filter(Boolean);
