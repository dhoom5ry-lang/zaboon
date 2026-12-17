import { slugify } from './format';

/** متجر البائع يظهر على /اسمه مباشرة، فلا يجوز أن يأخذ اسم صفحة من صفحات الموقع */
const PAGES = new Set(['account', 'admin', 'api', 'apple-icon', 'cart', 'checkout', 'collection', 'contact', 'denied', 'explore', 'favicon', 'fonts', 'forgot', 'icon', 'login', 'logout', 'manifest', 'market', 'page', 'product', 'register', 'report', 'reset', 'robots', 'sandbox', 'sell', 'seller', 'sitemap', 'store', 'stores', 'unsubscribe', 'verify', 'new', 'support', 'help', 'zaboon', 'about', 'terms', 'privacy', 'blog', 'app', 'www', 'mail', 'dashboard', 'pay', 'payment', 'orders', 'search', 'home', 'index', 'plans', 'pricing']);
// proxy.ts يستثني كل مسار يبدأ بهذه الكلمات، فلا يصلح أن يبدأ بها اسم متجر
export const reserved = (s: string) => s.length < 3 || PAGES.has(s) || /^(api|icon|apple-icon|favicon|manifest|robots|sitemap|_)/.test(s);

const LATIN: Record<string, string> = { ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'th', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ة: 'a', ى: 'a', أ: 'a', إ: 'e', آ: 'a', ؤ: 'w', ئ: 'y', ء: '' };
/** يحوّل الاسم إلى أحرف لاتينية، لأن الرابط العربي يتحول إلى رموز طويلة عند نسخه */
export function linkFrom(name: string) {
  const short = name.trim().replace(/^(متجر|محل|store|shop)\s+/i, '');
  return slugify([...slugify(short)].map((c) => LATIN[c] ?? c).join('')).replace(/[^a-z0-9-]/g, '').slice(0, 40);
}
