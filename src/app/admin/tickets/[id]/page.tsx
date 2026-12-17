import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { can, requirePerm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { answerTicket } from '@/actions/admin';
import { ActionForm, Submit } from '@/components/client';
import { Op } from '@/components/admin-bits';
import { Thread } from '@/components/thread';
import { PageTitle, Status } from '@/components/ui';
export default async function K({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePerm('tickets'); const { t, locale: l } = await getT(); const k = await db.ticket.findUnique({ where: { id: (await params).id }, include: { messages: { orderBy: { createdAt: 'asc' } } } }); if (!k) notFound(); const o = k.orderId ? await db.order.findUnique({ where: { id: k.orderId } }) : null;
  return <><PageTitle title={k.subject} sub={`#${k.number} · ${k.email}`}><Status s={`T_${k.status}`} l={l} />{o && can(me.role, 'finance') && <Link className="btn-line btn-sm" href={`/admin/orders?q=${o.number}`}>{t('الطلب', 'Order')} <span dir="ltr">{o.number}</span></Link>}{k.status !== 'CLOSED' && <Op action={answerTicket} data={{ id: k.id, op: 'close' }} label={t('إغلاق التذكرة', 'Close ticket')} />}</PageTitle><Thread ms={k.messages} l={l} who={k.email} /><ActionForm action={answerTicket} reset className="card mt-5 space-y-3 p-4"><input type="hidden" name="id" value={k.id} /><textarea className="input min-h-28" name="body" aria-label={t('الرد', 'Reply')} placeholder={t('اكتب الرد', 'Write a reply')} /><Submit>{t('إرسال الرد', 'Send reply')}</Submit></ActionForm></>;
}
