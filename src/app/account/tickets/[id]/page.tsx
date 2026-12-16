import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { replyTicket } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
import { PageTitle, Status } from '@/components/ui';
import { Thread } from '@/components/thread';
export default async function T({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(); const { t, locale: l } = await getT(); const k = await db.ticket.findFirst({ where: { id: (await params).id, userId: u.id }, include: { messages: { orderBy: { createdAt: 'asc' } } } }); if (!k) notFound();
  return <><PageTitle title={k.subject} sub={`#${k.number}`}><Status s={`T_${k.status}`} l={l} /></PageTitle><Thread ms={k.messages} l={l} who={t('أنت', 'You')} />{k.status !== 'CLOSED' && <ActionForm action={replyTicket} reset className="card mt-5 space-y-3 p-4"><input type="hidden" name="id" value={k.id} /><textarea className="input min-h-24" name="body" placeholder={t('اكتب ردك', 'Write a reply')} aria-label={t('ردك', 'Reply')} /><Submit>{t('إرسال', 'Send')}</Submit></ActionForm>}</>;
}
