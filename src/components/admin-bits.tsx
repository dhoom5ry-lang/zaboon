import type { ReactNode } from 'react';
import type { State } from '@/lib/form';
import { ActionForm, Submit } from './client';
type Act = (p: State, fd: FormData) => Promise<State>;
export function Op({ action, data, label, cls = 'btn-line btn-sm', confirm }: { action: Act; data: Record<string, string>; label: ReactNode; cls?: string; confirm?: string }) {
  return <ActionForm action={action} inline confirm={confirm}>{Object.entries(data).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<Submit className={cls}>{label}</Submit></ActionForm>;
}
/** إجراء يتطلب كتابة سبب أو مرجع */
export function OpWithText({ action, data, label, field, placeholder, cls = 'btn-bad btn-sm', submit }: { action: Act; data: Record<string, string>; label: string; field: string; placeholder: string; cls?: string; submit: string }) {
  return <details className="group"><summary className={cls}>{label}</summary><ActionForm action={action} className="mt-2 flex min-w-64 gap-2">{Object.entries(data).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<input name={field} className="input" placeholder={placeholder} aria-label={placeholder} /><Submit className="btn-ink">{submit}</Submit></ActionForm></details>;
}
export const Tabs = ({ items }: { items: { href: string; label: string; on: boolean; n?: number }[] }) => <nav className="scroller mb-4 !gap-2">{items.map((i) => <a key={i.href} href={i.href} aria-current={i.on ? 'page' : undefined} className={`chip shrink-0 ${i.on ? 'chip-on' : ''}`}>{i.label}{i.n != null && <span className="num text-[13px] opacity-70">{i.n}</span>}</a>)}</nav>;
export const Find = ({ q, label, hidden }: { q?: string; label: string; hidden?: Record<string, string> }) => <form className="mb-4 flex max-w-md gap-2">{hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<input className="input" name="q" type="search" defaultValue={q} placeholder={label} aria-label={label} /><button className="btn-line">{label.split(' ')[0]}</button></form>;
