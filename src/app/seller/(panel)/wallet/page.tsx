import { db } from '@/lib/db';
import { requireSeller } from '@/lib/auth';
import { walletOf } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { date, sar } from '@/lib/format';
import { bankName, bankOfIban } from '@/lib/banks';
import { decrypt } from '@/lib/crypto';
import { ownGateway } from '@/lib/payments';
import { BankFields } from '@/components/bank-fields';
import { withdraw } from '@/actions/seller';
import { ActionForm, Submit } from '@/components/client';
import { Field, PageTitle, Panel, Stat, Status, TableBox } from '@/components/ui';
export default async function Wallet() {
  const { store } = await requireSeller(); const { t, locale: l } = await getT(); const s = await getSettings();
  const [w, ws, led] = await Promise.all([walletOf(store.id), db.withdrawal.findMany({ where: { storeId: store.id }, orderBy: { createdAt: 'desc' }, take: 50 }), db.ledgerEntry.findMany({ where: { storeId: store.id }, orderBy: { createdAt: 'desc' }, take: 40 })]);
  const N: Record<string, string> = { SALE: t('بيع', 'Sale'), REFUND: t('استرداد', 'Refund'), WITHDRAWAL: t('سحب', 'Withdrawal'), WITHDRAWAL_REVERSAL: t('إعادة مبلغ سحب', 'Withdrawal returned'), ADJUSTMENT: t('عمولة أو تسوية', 'Fee or adjustment') };
  return <><PageTitle title={t('المحفظة', 'Wallet')} />{ownGateway(store) && <p className="mb-5 rounded-xl bg-tint px-4 py-3 text-[15px] text-ink">{t('فلوس مبيعاتك تدخل حسابك في ميسر مباشرة، وميسر يحوّلها إلى بنكك. هذه المحفظة للمبيعات التي استقبلها زَبون عنك.', 'Your sales are paid into your Moyasar account, which pays out to your bank. This wallet covers sales ZABOON collected for you.')}</p>}{w.dues > 0 && <p className="mb-5 rounded-xl bg-[#fff4e0] px-4 py-3 text-[15px] text-warn">{t(`عليك عمولة مستحقة لزَبون ${sar(w.dues, 'ar')}، وتُخصم تلقائيًا من أي رصيد يدخل محفظتك.`, `You owe ZABOON ${sar(w.dues, 'en')} in fees. It is taken from any balance that reaches your wallet.`)}</p>}<div className="grid grid-cols-2 gap-3 lg:grid-cols-3"><Stat label={t('متاح للسحب', 'Available')} value={sar(w.available, l)} /><Stat label={t('معلّق', 'Pending')} value={sar(w.pending, l)} sub={t(`يصبح متاحًا بعد ${s.payoutHoldDays} أيام من البيع`, `Clears ${s.payoutHoldDays} days after a sale`)} /><Stat label={t('إجمالي المبيعات', 'Gross sales')} value={sar(w.gross, l)} /><Stat label={t('عمولة المنصة', 'Platform fee')} value={sar(w.commission, l)} /><Stat label={t('صافي مستحقاتك', 'Net earnings')} value={sar(w.net, l)} /><Stat label={t('ما حُوِّل إليك', 'Transferred')} value={sar(w.withdrawn, l)} /></div>
    <Panel title={t('طلب سحب', 'Request a withdrawal')} className="mt-5"><ActionForm action={withdraw} reset className="grid gap-4"><Field label={t('المبلغ (ر.س)', 'Amount (SAR)')} hint={`${t('أقل مبلغ', 'Minimum')} ${sar(s.minWithdrawal, l)}`}><input className="input num max-w-xs" name="amount" inputMode="decimal" dir="ltr" /></Field>
      <p className="rounded-xl bg-paper px-4 py-3 text-[15px]">{t('يتحوّل إلى', 'Sent to')} <b className="text-ink">{bankName(store.bank ?? bankOfIban(decrypt(store.ibanEncrypted)), l)}</b> <span dir="ltr" className="num">•••• {store.ibanLast4}</span> · {store.ibanName}</p>
      <details className="rounded-xl border"><summary className="px-4 py-3 text-[15px] font-semibold text-primary">{t('السحب إلى بنك آخر', 'Withdraw to another bank')}</summary><div className="border-t p-4"><BankFields /></div></details>
      <div><Submit disabled={w.available < s.minWithdrawal}>{t('طلب السحب', 'Withdraw')}</Submit></div></ActionForm></Panel>
    {ws.length > 0 && <section className="mt-6"><h2 className="mb-3 text-lg">{t('سجل السحوبات', 'Withdrawals')}</h2><TableBox><thead><tr><th>{t('التاريخ', 'Date')}</th><th>{t('المبلغ', 'Amount')}</th><th>{t('الحالة', 'Status')}</th><th>{t('المرجع أو السبب', 'Reference or reason')}</th></tr></thead><tbody>{ws.map((x) => <tr key={x.id}><td className="num">{date(x.createdAt, l)}</td><td className="num font-semibold">{sar(x.amount, l)}</td><td><Status s={`W_${x.status}`} l={l} /></td><td>{x.reference ?? x.note ?? '—'}</td></tr>)}</tbody></TableBox></section>}
    <section className="mt-6"><h2 className="mb-3 text-lg">{t('حركة الرصيد', 'Balance activity')}</h2><TableBox><thead><tr><th>{t('التاريخ', 'Date')}</th><th>{t('النوع', 'Type')}</th><th>{t('البيان', 'Details')}</th><th>{t('المبلغ', 'Amount')}</th><th>{t('متاح من', 'Available from')}</th></tr></thead><tbody>{led.length ? led.map((x) => <tr key={x.id}><td className="num whitespace-nowrap">{date(x.createdAt, l)}</td><td>{N[x.type]}</td><td className="min-w-44">{x.note ?? '—'}</td><td className={`num font-semibold whitespace-nowrap ${x.amount < 0 ? 'text-bad' : 'text-good'}`}>{x.amount > 0 ? '+' : '−'}{sar(Math.abs(x.amount), l)}</td><td className="num whitespace-nowrap">{date(x.availableAt, l)}</td></tr>) : <tr><td colSpan={5} className="text-center text-muted">{t('لا حركات بعد', 'No activity yet')}</td></tr>}</tbody></TableBox></section></>;
}
