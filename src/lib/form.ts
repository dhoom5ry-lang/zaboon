import 'server-only';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { getLocale } from './i18n';
import { toHalalas } from './format';
import { recordError } from './monitor';

export type State = { ok?: string; error?: string; fields?: Record<string, string>; go?: string; link?: string; at?: number } | null;
export class FormError extends Error { constructor(public ar: string, public en: string, public field?: string, public all: FormError[] = []) { super(en); } }
/** field: اسم الحقل الذي سبّب الخطأ، لينتقل المستخدم إليه ويُلوَّن بالأحمر */
export const fail = (ar: string, en: string, field?: string): never => { throw new FormError(ar, en, field); };
/** يفحص كل الحقول ويجمع أخطاءها لتظهر معًا، بدل خطأ واحد في كل محاولة */
export function checkAll(...checks: (() => unknown)[]) {
  const all: FormError[] = [];
  for (const c of checks) try { c(); } catch (e) { if (e instanceof FormError) all.push(e); else throw e; }
  if (all.length === 1) throw all[0];
  if (all.length) throw new FormError(`راجع الحقول المعلّمة بالأحمر (${all.length})`, `Check the ${all.length} fields marked in red`, undefined, all);
}

/** يوحّد معالجة الأخطاء والرسائل لكل عمليات النماذج */
export function action(fn: (fd: FormData, t: (ar: string, en: string) => string) => Promise<State | void>) {
  return async (_prev: State, fd: FormData): Promise<State> => {
    const l = await getLocale();
    const t = (ar: string, en: string) => (l === 'ar' ? ar : en);
    try { return { at: Date.now(), ...(await fn(fd, t)) }; } catch (e) {
      unstable_rethrow(e);
      if (e instanceof FormError) {
        const marked = [e, ...e.all].filter((x) => x.field).reverse();
        return { error: t(e.ar, e.en), fields: Object.fromEntries(marked.map((x) => [x.field, t(x.ar, x.en)])), at: Date.now() };
      }
      console.error(e);
      await recordError(e, (await headers()).get('x-path'));
      return { error: t('تعذّر تنفيذ العملية. أعد المحاولة بعد قليل.', 'That did not go through. Try again shortly.'), at: Date.now() };
    }
  };
}
export function text(fd: FormData, k: string, o: { min?: number; max?: number; ar: string; en: string }) {
  const v = String(fd.get(k) ?? '').replace(/\r\n/g, '\n').trim();
  if (v.length < (o.min ?? 0)) fail(v ? `${o.ar}: أدخل ${o.min} أحرف على الأقل` : `${o.ar}: هذا الحقل مطلوب`, v ? `${o.en}: use at least ${o.min} characters` : `${o.en} is required`, k);
  if (v.length > (o.max ?? 200)) fail(`${o.ar}: الحد الأقصى ${o.max ?? 200} حرفًا`, `${o.en}: at most ${o.max ?? 200} characters`, k);
  return v;
}
export function email(fd: FormData, k = 'email') {
  const v = String(fd.get(k) ?? '').trim().toLowerCase();
  if (v.length > 190 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v)) fail('أدخل بريدًا إلكترونيًا صحيحًا', 'Enter a valid email address', k);
  return v;
}
export function money(fd: FormData, k: string, ar: string, en: string) {
  const v = toHalalas(fd.get(k));
  if (v == null) fail(`${ar}: أدخل مبلغًا صحيحًا بالريال`, `${en}: enter a valid SAR amount`, k);
  return v as number;
}
export const optMoney = (fd: FormData, k: string, ar: string, en: string) => (String(fd.get(k) ?? '').trim() ? money(fd, k, ar, en) : null);
export function int(fd: FormData, k: string, min: number, max: number, ar: string, en: string) {
  const v = Number(String(fd.get(k) ?? '').trim());
  if (!Number.isInteger(v) || v < min || v > max) fail(`${ar}: أدخل رقمًا بين ${min} و${max}`, `${en}: enter a number from ${min} to ${max}`, k);
  return v;
}
export const optInt = (fd: FormData, k: string, min: number, max: number, ar: string, en: string) => (String(fd.get(k) ?? '').trim() ? int(fd, k, min, max, ar, en) : null);
/** حقول datetime-local تُفهم بتوقيت الرياض */
export function when(fd: FormData, k: string) {
  const v = String(fd.get(k) ?? '');
  if (!v) return null;
  const d = new Date(`${v.slice(0, 16)}:00+03:00`);
  return Number.isNaN(d.getTime()) ? fail('تاريخ غير صحيح', 'Invalid date', k) : d;
}
export const id = (fd: FormData, k = 'id') => String(fd.get(k) ?? '');
export const bool = (fd: FormData, k: string) => ['on', '1', 'true'].includes(String(fd.get(k)));
export const lines = (fd: FormData, k: string, max = 20) => String(fd.get(k) ?? '').split(/\n|،|,/).map((s) => s.trim()).filter(Boolean).slice(0, max).map((s) => s.slice(0, 160));
export function safePath(v: unknown, fallback = '/') {
  const s = String(v ?? '');
  return /^\/(?![/\\])[^\s\\]*$/.test(s) ? s : fallback;
}
export function link(v: string, k?: string) {
  if (/^\/(?![/\\])/.test(v)) return v;
  let u: URL; try { u = new URL(v); } catch { return fail('رابط غير صحيح', 'Invalid link', k); }
  return u.protocol === 'https:' ? u.href : fail('الرابط يجب أن يبدأ بـ https', 'Links must start with https', k);
}
