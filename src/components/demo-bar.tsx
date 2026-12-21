'use client';
import { usePathname } from 'next/navigation';

/** شريط «نسخة عرض» يظهر في صفحات التصفّح العامة فقط، ولا يراه زبون داخل متجر بائع أو منتج أو سلة أو دفع. */
const BROWSE = /^\/(market|explore|stores|collection|q|sell)(\/|$)/;
export function DemoBar({ text }: { text: string }) {
  const p = usePathname();
  if (!BROWSE.test(p)) return null;
  return <p className="no-print bg-ink px-4 py-2 text-center text-[13px] text-white">{text}</p>;
}
