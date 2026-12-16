import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getLocale } from './i18n';
import { toHalalas } from './format';

export type State = { ok?: string; error?: string; go?: string; at?: number } | null;
export class FormError extends Error { constructor(public ar: string, public en: string) { super(en); } }
export const fail = (ar: string, en: string): never => { throw new FormError(ar, en); };

/** يوحّد معالجة الأخطاء والرسائل لكل عمليات النماذج */
export function action(fn: (fd: FormData, t: (ar: string, en: string) => string) => Promise<State | void>) {
  return async (_prev: State, fd: FormData): Promise<State> => {
    const l = await getLocale();
    const t = (ar: string, en: string) => (l === 'ar' ? ar : en);
    try { return { at: Date.now(), ...(await fn(fd, t)) }; } catch (e) {
      unstable_rethrow(e);
      if (e instanceof FormError) return { error: t(e.ar, e.en), at: Date.now() };
      console.error(e);
      return { error: t('تعذّر تنفيذ العملية. أعد المحاولة بعد قليل.', 'That did not go through. Try again shortly.'), at: Date.now() };
    }
  };
}
export function text(fd: FormData, k: string, o: { min?: number; max?: number; ar: string; en: string }) {
  const v = String(fd.get(k) ?? '').replace(/\r\n/g, '\n').trim();
  if (v.length < (o.min ?? 0)) fail(v ? `${o.ar}: أدخل ${o.min} أحرف على الأقل` : `${o.ar}: هذا الحقل مطلوب`, v ? `${o.en}: use at least ${o.min} characters` : `${o.en} is required`);
  if (v.length > (o.max ?? 200)) fail(`${o.ar}: الحد الأقصى ${o.max ?? 200} حرفًا`, `${o.en}: at most ${o.max ?? 200} characters`);
  return v;
}
export function email(fd: FormData, k = 'email') {
  const v = String(fd.get(k) ?? '').trim().toLowerCase();
  if (v.length > 190 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v)) fail('أدخل بريدًا إلكترونيًا صحيحًا', 'Enter a valid email address');
  return v;
}
export function money(fd: FormData, k: string, ar: string, en: string) {
  const v = toHalalas(fd.get(k));
  if (v == null) fail(`${ar}: أدخل مبلغًا صحيحًا بالريال`, `${en}: enter a valid SAR amount`);
  return v as number;
}
export const optMoney = (fd: FormData, k: string, ar: string, en: string) => (String(fd.get(k) ?? '').trim() ? money(fd, k, ar, en) : null);
export function int(fd: FormData, k: string, min: number, max: number, ar: string, en: string) {
  const v = Number(String(fd.get(k) ?? '').trim());
  if (!Number.isInteger(v) || v < min || v > max) fail(`${ar}: أدخل رقمًا بين ${min} و${max}`, `${en}: enter a number from ${min} to ${max}`);
  return v;
}
export const optInt = (fd: FormData, k: string, min: number, max: number, ar: string, en: string) => (String(fd.get(k) ?? '').trim() ? int(fd, k, min, max, ar, en) : null);
/** حقول datetime-local تُفهم بتوقيت الرياض */
export function when(fd: FormData, k: string) {
  const v = String(fd.get(k) ?? '');
  if (!v) return null;
  const d = new Date(`${v.slice(0, 16)}:00+03:00`);
  return Number.isNaN(d.getTime()) ? fail('تاريخ غير صحيح', 'Invalid date') : d;
}
export const id = (fd: FormData, k = 'id') => String(fd.get(k) ?? '');
export const bool = (fd: FormData, k: string) => ['on', '1', 'true'].includes(String(fd.get(k)));
export const lines = (fd: FormData, k: string, max = 20) => String(fd.get(k) ?? '').split(/\n|،|,/).map((s) => s.trim()).filter(Boolean).slice(0, max).map((s) => s.slice(0, 160));
export function safePath(v: unknown, fallback = '/') {
  const s = String(v ?? '');
  return /^\/(?![/\\])[^\s\\]*$/.test(s) ? s : fallback;
}
export function link(v: string) {
  if (/^\/(?![/\\])/.test(v)) return v;
  try { const u = new URL(v); return u.protocol === 'https:' ? u.href : fail('الرابط يجب أن يبدأ بـ https', 'Links must start with https'); } catch { return fail('رابط غير صحيح', 'Invalid link'); }
}
