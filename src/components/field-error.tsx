'use client';
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
export const FieldErrors = createContext<Record<string, string>>({});
/** رسالة الخطأ تحت الحقل نفسه. دون name يتعرّف على أول حقل داخل نفس الـ label */
export function FieldError({ name }: { name?: string }) {
  const errors = useContext(FieldErrors), ref = useRef<HTMLSpanElement>(null), [own, setOwn] = useState(name);
  useLayoutEffect(() => { if (!name) setOwn(ref.current?.closest('label')?.querySelector<HTMLInputElement>('[name]')?.name); }, [name, errors]);
  const msg = own ? errors[own] : undefined;
  return <span ref={ref} className={msg ? 'field-error' : 'hidden'}>{msg}</span>;
}
/** يلوّن الحقول الخاطئة بالأحمر وينقل المستخدم إلى أولها حسب ترتيبها في الصفحة */
export function markErrors(form: HTMLFormElement, errors: Record<string, string>) {
  const bad = new Set<HTMLElement>();
  for (const name of Object.keys(errors)) {
    const group = form.querySelector<HTMLElement>(`[data-field="${CSS.escape(name)}"]`);
    const el = group ?? [...form.elements].find((e) => (e as HTMLInputElement).name === name && (e as HTMLInputElement).type !== 'hidden') as HTMLElement | undefined;
    if (el) bad.add(el);
  }
  for (const el of form.querySelectorAll('[aria-invalid]')) if (!bad.has(el as HTMLElement)) el.removeAttribute('aria-invalid');
  for (const el of bad) { el.setAttribute('aria-invalid', 'true'); for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true; }
  return [...bad].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}
