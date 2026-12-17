import { db } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { bankName } from '@/lib/banks';
import { walletOf } from '@/lib/orders';
import { getT } from '@/lib/i18n';
import { dateTime, sar } from '@/lib/format';
import { decidePayout, revealIban } from '@/actions/admin';
import { Op, OpWithText } from '@/components/admin-bits';
import { Empty, PageTitle, Status } from '@/components/ui';
export default async function W() {
  await requirePerm('finance'); const { t, locale: l } = await getT(); const ws = await db.withdrawal.findMany({ orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 100, include: { store: true } });
  const wl = new Map(await Promise.all([...new Set(ws.filter((w) => w.status === 'REQUESTED').map((w) => w.storeId))].map(async (id) => [id, await walletOf(id)] as const)));
  return <><PageTitle title={t('السحوبات', 'Withdrawals')} sub={t('حوّل المبلغ من حسابك البنكي، ثم سجّل رقم المرجع هنا ليُغلق الطلب.', 'Send the bank transfer first, then record its reference here.')} />{ws.length ? <ul className="grid gap-3">{ws.map((w) => <li key={w.id} className="card p-5"><div className="flex flex-wrap items-center gap-x-5 gap-y-1"><b className="num font-display text-xl text-ink">{sar(w.amount, l)}</b><span className="flex-1">{w.store.name}</span><Status s={`W_${w.status}`} l={l} /></div><p className="num mt-1 text-sm text-muted">{dateTime(w.createdAt, l)} · {bankName(w.bank, l) && `${bankName(w.bank, l)} · `}{w.ibanName ?? w.store.ibanName} · •••• {w.ibanLast4}{wl.get(w.storeId) && ` · ${t('الرصيد المتبقي', 'Remaining balance')} ${sar(wl.get(w.storeId)!.balance, l)}`}{(w.reference || w.note) && ` · ${w.reference ?? w.note}`}</p>{w.status === 'REQUESTED' && <div className="mt-4 flex flex-wrap items-start gap-2 border-t pt-4"><Op action={revealIban} data={{ id: w.storeId, withdrawal: w.id }} label={t('إظهار الآيبان', 'Show IBAN')} /><OpWithText action={decidePayout} data={{ id: w.id, op: 'approve' }} label={t('تم التحويل', 'Mark transferred')} cls="btn-primary btn-sm" field="reference" placeholder={t('رقم مرجع التحويل', 'Transfer reference')} submit={t('تأكيد', 'Confirm')} /><OpWithText action={decidePayout} data={{ id: w.id, op: 'reject' }} label={t('رفض', 'Decline')} field="reason" placeholder={t('سبب الرفض', 'Reason')} submit={t('رفض', 'Decline')} /></div>}</li>)}</ul> : <Empty icon="Wallet" title={t('لا طلبات سحب', 'No withdrawals')} />}</>;
}
