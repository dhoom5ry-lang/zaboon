import 'server-only';
import { env, smsReady } from './env';

/** يرسل رسالة نصية لرقم سعودي بصيغة 9665XXXXXXXX. يرجّع true إذا قبلها المزوّد. */
export async function sendSms(to: string, body: string): Promise<boolean> {
  const s = env.sms;
  if (!smsReady()) return false;
  try {
    if (s.provider === 'log') { console.info(`[sms] ${to}: ${body}`); return true; }
    if (s.provider === 'taqnyat') {
      const r = await fetch('https://api.taqnyat.sa/v1/messages', { method: 'POST', headers: { Authorization: `Bearer ${s.taqnyatToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipients: [to], body, sender: s.sender }), signal: AbortSignal.timeout(10000) });
      return r.ok;
    }
    if (s.provider === 'twilio') {
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${s.twilioSid}/Messages.json`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${s.twilioSid}:${s.twilioToken}`).toString('base64') }, body: new URLSearchParams({ To: `+${to}`, From: s.twilioFrom, Body: body }), signal: AbortSignal.timeout(10000) });
      return r.ok;
    }
  } catch (e) { console.error('[sms] failed', e); }
  return false;
}

/** «5XXXXXXXX» أو «05…» أو «+9665…» ← «9665XXXXXXXX»، وإلا null */
export function saPhone(v: string) {
  const d = v.replace(/[^\d]/g, '').replace(/^00/, '');
  const m = d.match(/^(?:966|0)?(5\d{8})$/);
  return m ? `966${m[1]}` : null;
}

/** هل يحتاج المشتري يسجّل جواله قبل الشراء؟ إذا رسائل الجوال مفعّلة لازم يتحقق بالرمز، وإلا يكفي الرقم. */
export const needsPhone = (u: { phone: string | null; phoneVerifiedAt: Date | null }) => (smsReady() ? !u.phoneVerifiedAt : !u.phone);
