'use client';
import { useState } from 'react';
import { CreditCard, Wallet } from 'lucide-react';
import { FieldError } from './field-error';
import { useT } from './client';

/** من يستقبل فلوس الزبون: حساب البائع في ميسر، أو زَبون ثم محفظته */
export function GatewayChoice({ own: own0, pub, live, fee, hold, sandbox }: { own: boolean; pub: string | null; live: boolean; fee: number; hold: number; sandbox: boolean }) {
  const { t } = useT(); const [own, set] = useState(own0), [edit, setEdit] = useState(!pub);
  const opt = (v: boolean, Icon: typeof Wallet, title: string, text: string) => <label className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 p-4 transition ${own === v ? 'border-primary bg-tint/50' : 'hover:border-primary/30'}`}><input type="radio" name="mode" value={v ? 'own' : 'platform'} checked={own === v} onChange={() => set(v)} className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]" /><span className="min-w-0 flex-1"><b className="flex items-center gap-2 font-semibold text-ink"><Icon size={19} className="text-primary" />{title}</b><span className="mt-1 block text-[14px] text-muted">{text}</span></span></label>;
  return <div className="grid gap-3">
    {opt(true, CreditCard, t('أضف بوابة الدفع الخاصة بي', 'Use my own gateway'), t(`فلوس الزبون تدخل حسابك في ميسر مباشرة، وميسر يحوّلها إلى بنكك. عمولة زَبون ${fee}% تُسجَّل عليك.`, `Payments go straight to your Moyasar account, which pays out to your bank. The ${fee}% ZABOON fee is recorded as owed.`))}
    {own && <div className="rounded-2xl border p-4 sm:p-5">
      {pub && !edit ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 text-[15px]"><span className="block text-muted">{t('مفاتيح ميسر محفوظة', 'Moyasar keys saved')}</span><b dir="ltr" className="num break-all text-ink">{pub.slice(0, 12)}••••{pub.slice(-4)}</b></p><button type="button" className="btn-line btn-sm" onClick={() => setEdit(true)}>{t('تغيير المفاتيح', 'Change keys')}</button></div> : <div className="grid gap-4">
        <ol className="list-decimal space-y-1.5 ps-5 text-[14px]"><li>{t('افتح حسابك في', 'Open your')} <a href="https://dashboard.moyasar.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">{t('لوحة ميسر', 'Moyasar dashboard')}</a></li><li>{t('ادخل الإعدادات، ثم مفاتيح API', 'Go to Settings, then API Keys')}</li><li>{t('انسخ المفتاح العام والمفتاح السري والصقهما هنا', 'Copy the publishable and secret keys here')}</li></ol>
        <label className="block"><span className="label">{t('المفتاح العام', 'Publishable key')}</span><input className="input" name="pk" dir="ltr" placeholder="pk_live_..." autoComplete="off" autoCapitalize="none" spellCheck={false} /><FieldError /></label>
        <label className="block"><span className="label">{t('المفتاح السري (الخاص)', 'Secret key')}</span><input className="input" type="password" name="sk" dir="ltr" placeholder="sk_live_..." autoComplete="off" /><FieldError /><span className="hint block">{t('نحفظه مشفّرًا ولا يظهر لأحد بعد الحفظ', 'Stored encrypted and never shown again')}</span></label>
        <label className="block"><span className="label">{t('كلمة مرور حسابك في زَبون', 'Your ZABOON password')}</span><input className="input" type="password" name="password" autoComplete="current-password" /><FieldError /></label>
      </div>}
      {pub && !live && <p className="mt-4 rounded-xl bg-[#fff4e0] px-4 py-3 text-[14px] text-warn">{sandbox ? t('هذه مفاتيح تجريبية: لا تُسحب مبالغ حقيقية. ضع مفاتيح live لتستقبل الفلوس.', 'These are test keys: no real money moves. Add live keys to get paid.') : t('هذه مفاتيح تجريبية فلن تُستخدم. ضع مفاتيح live، وحتى ذلك يستقبل زَبون الدفع عنك.', 'Test keys are not used. Until you add live keys, ZABOON collects for you.')}</p>}
    </div>}
    {opt(false, Wallet, t('زَبون يستقبل الدفع عني', 'ZABOON collects for me'), t(`ما تحتاج حساب في ميسر. نصيبك بعد عمولة ${fee}% يدخل محفظتك، وتسحبه لبنكك بعد ${hold} أيام من البيع.`, `No Moyasar account needed. Your share, after the ${fee}% fee, lands in your wallet and can be withdrawn ${hold} days after a sale.`))}
    {!own && sandbox && <p className="rounded-xl bg-[#fff4e0] px-4 py-3 text-[14px] text-warn">{t('بوابة زَبون تجريبية الآن ولا تُسحب مبالغ حقيقية.', 'The ZABOON gateway is in test mode. No real money moves.')}</p>}
  </div>;
}
