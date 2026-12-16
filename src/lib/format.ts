export type Locale = 'ar' | 'en';

/** تطبيع النص العربي للبحث: إزالة التشكيل وتوحيد الألف والهاء والياء. */
export function normalize(s: string) {
  return s.toLowerCase().normalize('NFKC')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKC').replace(/[ً-ٰٟـ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
export const sar = (h: number, l: Locale) =>
  `${(h / 100).toLocaleString('en-US', { minimumFractionDigits: h % 100 ? 2 : 0, maximumFractionDigits: 2 })} ${l === 'ar' ? 'ر.س' : 'SAR'}`;
export const num = (n: number) => n.toLocaleString('en-US');
export const date = (d: Date | string, l: Locale) =>
  new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(new Date(d));
export const dateTime = (d: Date | string, l: Locale) =>
  new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(d));
export function bytes(n: number, l: Locale) {
  const u = l === 'ar' ? ['بايت', 'ك.ب', 'م.ب', 'ج.ب'] : ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < 3) { n /= 1024; i++; }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
}
/** المعدود العربي: 1 منتج، 2 منتجان، 3 منتجات، 11 منتجًا */
export function count(n: number, l: Locale, ar: [string, string, string, string], en: [string, string]) {
  if (l === 'en') return `${num(n)} ${n === 1 ? en[0] : en[1]}`;
  if (n === 1) return ar[0];
  if (n === 2) return ar[1];
  const m = n % 100;
  return `${num(n)} ${m >= 3 && m <= 10 ? ar[2] : ar[3]}`;
}
export const salesLabel = (n: number, l: Locale) => n === 0 ? (l === 'ar' ? 'جديد' : 'New') : count(n, l, ['عملية بيع واحدة', 'عمليتا بيع', 'عمليات بيع', 'عملية بيع'], ['sale', 'sales']);
export const productsLabel = (n: number, l: Locale) => n === 0 ? (l === 'ar' ? 'لا منتجات' : 'No products') : count(n, l, ['منتج واحد', 'منتجان', 'منتجات', 'منتجًا'], ['product', 'products']);

export type Priced = { price: number; salePrice: number | null; saleStartsAt: Date | null; saleEndsAt: Date | null };
export function currentPrice(p: Priced, now = new Date()) {
  const on = p.salePrice != null && (!p.saleStartsAt || p.saleStartsAt <= now) && (!p.saleEndsAt || p.saleEndsAt > now);
  const price = on ? p.salePrice! : p.price;
  return { price, was: on ? p.price : null, off: on && p.price ? Math.round((1 - price / p.price) * 100) : 0, endsAt: on ? p.saleEndsAt : null };
}
/** يحوّل نص السعر بالريال إلى هللات، أو null إن كان غير صالح */
export function toHalalas(v: unknown) {
  const s = String(v ?? '').trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}
