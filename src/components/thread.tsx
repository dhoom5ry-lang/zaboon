import { dateTime, type Locale } from '@/lib/format';
export function Thread({ ms, l, who }: { ms: { id: string; staff: boolean; body: string; createdAt: Date }[]; l: Locale; who: string }) {
  return <ul className="space-y-3">{ms.map((m) => <li key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-3 ${m.staff ? 'ms-auto bg-tint' : 'border bg-white'}`}><p className="num text-[13px] text-muted"><b className="text-ink">{m.staff ? (l === 'ar' ? 'فريق زَبون' : 'ZABOON team') : who}</b> · {dateTime(m.createdAt, l)}</p><p className="mt-1 text-[15px] whitespace-pre-line" dir="auto">{m.body}</p></li>)}</ul>;
}
