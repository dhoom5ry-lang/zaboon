import type { ReactNode } from 'react';
import type { Coupon } from '@/generated/prisma/client';
import type { State } from '@/lib/form';
import { date, num, sar } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { ActionForm, Submit } from './client';
import { Field, Panel, TableBox, Tag, Toggle } from './ui';
type Act = (p: State, fd: FormData) => Promise<State>;
export async function CouponForm({ action, children }: { action: Act; children?: ReactNode }) {
  const { t } = await getT();
  return <Panel title={t('كوبون جديد', 'New coupon')}><ActionForm action={action} reset className="grid gap-4 sm:grid-cols-3"><Field label={t('الرمز', 'Code')}><input className="input uppercase" name="code" dir="ltr" placeholder="EID20" /></Field><Field label={t('نوع الخصم', 'Type')}><select className="input" name="type"><option value="PERCENT">{t('نسبة %', 'Percent %')}</option><option value="FIXED">{t('مبلغ ثابت ر.س', 'Fixed SAR')}</option></select></Field><Field label={t('القيمة', 'Value')}><input className="input num" name="value" inputMode="decimal" dir="ltr" /></Field><Field label={t('حد أدنى للشراء', 'Minimum order')}><input className="input num" name="min" inputMode="decimal" dir="ltr" /></Field><Field label={t('عدد الاستخدامات', 'Max uses')}><input className="input num" name="maxUses" inputMode="numeric" dir="ltr" /></Field><Field label={t('اسم الحملة', 'Campaign')}><input className="input" name="campaign" /></Field><Field label={t('يبدأ', 'Starts')}><input className="input" type="datetime-local" name="startsAt" /></Field><Field label={t('ينتهي', 'Ends')}><input className="input" type="datetime-local" name="endsAt" /></Field><div className="self-end"><Toggle name="once" on label={t('مرة لكل عميل', 'Once per customer')} /></div>{children}<div className="sm:col-span-3"><Submit>{t('إنشاء الكوبون', 'Create coupon')}</Submit></div></ActionForm></Panel>;
}
export async function CouponTable({ cs, toggle }: { cs: (Coupon & { _sum?: number })[]; toggle: Act }) {
  const { t, locale: l } = await getT();
  return <TableBox><thead><tr>{[t('الرمز', 'Code'), t('الخصم', 'Discount'), t('الحملة', 'Campaign'), t('الاستخدام', 'Uses'), t('إجمالي الخصم', 'Discount given'), t('ينتهي', 'Ends'), ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{cs.length ? cs.map((c) => <tr key={c.id}><td className="font-semibold" dir="ltr">{c.code}</td><td className="num">{c.type === 'PERCENT' ? `${c.value}%` : sar(c.value, l)}</td><td>{c.campaign ?? '—'}</td><td className="num">{num(c.usedCount)}{c.maxUses ? ` / ${num(c.maxUses)}` : ''}</td><td className="num">{sar(c._sum ?? 0, l)}</td><td className="num">{c.endsAt ? date(c.endsAt, l) : '—'}</td><td><div className="flex items-center justify-end gap-2"><Tag tone={c.active ? 'good' : 'mute'}>{c.active ? t('فعّال', 'Active') : t('متوقف', 'Off')}</Tag><ActionForm action={toggle} inline><input type="hidden" name="id" value={c.id} /><Submit className="btn-line btn-sm">{c.active ? t('إيقاف', 'Stop') : t('تفعيل', 'Start')}</Submit></ActionForm></div></td></tr>) : <tr><td colSpan={7} className="text-center text-muted">{t('لا كوبونات بعد', 'No coupons yet')}</td></tr>}</tbody></TableBox>;
}
