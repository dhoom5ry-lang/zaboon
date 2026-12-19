import Link from '@/components/link';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { can, getSession, requireUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { dateTime, sar } from '@/lib/format';
import { changePassword, revokeSession, saveProfile } from '@/actions/auth';
import { ActionForm, CopyText, Submit } from '@/components/client';
import { Field, PageTitle, Panel, Tag, Toggle } from '@/components/ui';
const device = (ua: string | null) => { const s = ua ?? ''; const os = /iPad/.test(s) ? 'iPad' : /iPhone/.test(s) ? 'iPhone' : /Android/.test(s) ? 'Android' : /Mac/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : '—'; const b = /Edg/.test(s) ? 'Edge' : /Chrome|CriOS/.test(s) ? 'Chrome' : /Firefox/.test(s) ? 'Firefox' : /Safari/.test(s) ? 'Safari' : ''; return [b, os].filter(Boolean).join(' · '); };
export default async function Account() {
  const u = await requireUser(); const cur = (await getSession())!; const { t, locale: l } = await getT(); const s = await getSettings();
  const [sessions, friends, coupons] = await Promise.all([db.session.findMany({ where: { userId: u.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: 'desc' } }), db.user.count({ where: { referredById: u.id } }), db.coupon.findMany({ where: { userId: u.id, active: true, usedCount: 0 } })]);
  return <><PageTitle title={t(`أهلًا ${u.name.split(' ')[0]}`, `Hello ${u.name.split(' ')[0]}`)} sub={u.email} />
    <div className="grid gap-5 [&>*]:min-w-0">
      {(u.store || can(u.role, 'stats')) && <div className="flex flex-wrap gap-2 lg:hidden">{u.store && <Link href="/seller" className="btn-ink">{t('لوحة البائع', 'Seller dashboard')}</Link>}{can(u.role, 'stats') && <Link href="/admin" className="btn-ink">{t('لوحة الإدارة', 'Admin')}</Link>}</div>}
      <Panel title={t('بياناتي', 'My details')}><ActionForm action={saveProfile} className="grid gap-4 sm:grid-cols-2"><Field label={t('الاسم', 'Name')}><input className="input" name="name" defaultValue={u.name} autoComplete="name" /></Field><Field label={t('الجوال (اختياري)', 'Phone (optional)')}><input className="input" name="phone" defaultValue={u.phone ?? ''} autoComplete="tel" inputMode="tel" dir="ltr" /></Field><div className="sm:col-span-2"><Toggle name="marketing" on={u.marketingOptIn} label={t('أرسلوا لي العروض على البريد', 'Email me offers')} /></div><div><Submit>{t('حفظ', 'Save')}</Submit></div></ActionForm></Panel>
      <Panel title={t('ادعُ صديقًا', 'Refer a friend')}><p className="text-[15px] text-muted">{t(`عند أول عملية شراء مدفوعة لصديقك تحصل على كوبون بقيمة ${sar(s.referralReward, 'ar')}.`, `Get a ${sar(s.referralReward, 'en')} coupon when a friend makes a first paid purchase.`)}</p><div className="mt-3 flex min-w-0 items-center gap-2"><code className="input min-w-0 flex-1 truncate" dir="ltr">{env.appUrl}/?ref={u.referralCode}</code><CopyText text={`${env.appUrl}/?ref=${u.referralCode}`} /></div><p className="num mt-2 text-sm text-muted">{t('انضم عن طريقك:', 'Joined through you:')} {friends}</p>{coupons.map((c) => <p key={c.id} className="num mt-2 text-sm"><Tag tone="good">{c.code}</Tag> {sar(c.value, l)}</p>)}</Panel>
      <Panel title={t('كلمة المرور', 'Password')}><ActionForm action={changePassword} reset className="grid gap-4 sm:grid-cols-2"><Field label={t('الحالية', 'Current')}><input className="input" type="password" name="current" autoComplete="current-password" dir="ltr" /></Field><Field label={t('الجديدة', 'New')} hint={t('10 أحرف على الأقل', 'At least 10 characters')}><input className="input" type="password" name="password" autoComplete="new-password" dir="ltr" /></Field><div><Submit>{t('تغيير كلمة المرور', 'Change password')}</Submit></div></ActionForm></Panel>
      <Panel title={t('الأجهزة والجلسات', 'Devices and sessions')}><ul className="divide-y">{sessions.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-[15px]"><b className="font-medium text-ink" dir="ltr">{device(x.userAgent)}</b>{x.id === cur.id ? <Tag tone="good">{t('هذا الجهاز', 'This device')}</Tag> : <span className="num text-[13px] text-muted">{dateTime(x.lastSeenAt, l)}</span>}{x.id !== cur.id && <ActionForm action={revokeSession} inline className="ms-auto"><input type="hidden" name="id" value={x.id} /><Submit className="btn-line btn-sm">{t('تسجيل الخروج', 'Sign out')}</Submit></ActionForm>}</li>)}</ul></Panel>
      <form action="/logout" method="post"><button className="btn-bad">{t('تسجيل الخروج', 'Sign out')}</button></form>
    </div></>;
}
