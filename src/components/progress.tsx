'use client';
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** شريط أعلى الشاشة يظهر لحظة الضغط على أي رابط، ويختفي عند وصول الصفحة */
export function Progress() {
  const path = usePathname(), q = useSearchParams().toString(); const [on, set] = useState(false);
  useEffect(() => set(false), [path, q]);
  useEffect(() => {
    let stop: ReturnType<typeof setTimeout>;
    const start = () => { set(true); clearTimeout(stop); stop = setTimeout(() => set(false), 20_000); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || e.defaultPrevented && !a.href || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download') || a.origin !== location.origin || a.pathname.startsWith('/api/')) return;
      if (a.pathname + a.search !== location.pathname + location.search) start();
    };
    // نماذج GET والخروج تنتقل بالصفحة كاملة، أما نماذج العمليات فزرها يعرض حالته بنفسه
    const submit = (e: SubmitEvent) => { if (!e.defaultPrevented) start(); };
    addEventListener('click', click); addEventListener('submit', submit);
    return () => { clearTimeout(stop); removeEventListener('click', click); removeEventListener('submit', submit); };
  }, []);
  return on ? <div className="progress" role="progressbar" aria-label="جارٍ التحميل" /> : null;
}
