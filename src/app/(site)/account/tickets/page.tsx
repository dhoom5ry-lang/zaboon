import Link from '@/components/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { dateTime } from '@/lib/format';
import { openTicket } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
import { Field, PageTitle, Panel, Status, Tag } from '@/components/ui';
export default async function Tickets() {
  const u = await requireUser('/account/tickets'); const { t, locale: l } = await getT(); const ks = await db.ticket.findMany({ where: { userId: u.id }, orderBy: { updatedAt: 'desc' } });
  return <><PageTitle title={t('الدعم', 'Support')} sub={t('لمشكلة في طلب محدد، افتح الطلب نفسه ليصلنا برقمه.', 'For an order problem, open that order so we get its number.')} />{ks.length > 0 && <ul className="card mb-5 divide-y">{ks.map((k) => <li key={k.id}><Link href={`/account/tickets/${k.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-paper"><span className="num text-sm text-muted">#{k.number}</span><b className="min-w-0 flex-1 truncate font-medium text-ink">{k.subject}</b>{k.kind === 'DISPUTE' && <Tag tone="warn">{t('نزاع', 'Dispute')}</Tag>}<Status s={`T_${k.status}`} l={l} /><span className="num text-[13px] text-muted">{dateTime(k.updatedAt, l)}</span></Link></li>)}</ul>}<Panel title={t('تذكرة جديدة', 'New ticket')}><ActionForm action={openTicket} className="space-y-4"><Field label={t('الموضوع', 'Subject')}><input className="input" name="subject" /></Field><Field label={t('الرسالة', 'Message')}><textarea className="input min-h-32" name="body" /></Field><Submit>{t('فتح التذكرة', 'Open ticket')}</Submit></ActionForm></Panel></>;
}
