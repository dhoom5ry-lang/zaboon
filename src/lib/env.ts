import 'server-only';
import { APP_URL, DB_FILE_LIMIT } from './host';

const secret = process.env.APP_SECRET ?? '';
if (process.env.NODE_ENV === 'production' && secret.length < 32 && process.env.NEXT_PHASE !== 'phase-production-build') {
  throw new Error('APP_SECRET must be set to at least 32 characters');
}

export const env = {
  appUrl: APP_URL,
  secret,
  paymentProvider: (process.env.PAYMENT_PROVIDER || 'sandbox') as 'sandbox' | 'moyasar',
  moyasarKey: process.env.MOYASAR_SECRET_KEY || '',
  moyasarWebhookSecret: process.env.MOYASAR_WEBHOOK_SECRET || '',
  storage: (process.env.STORAGE_DRIVER || 'db') as 'db' | 's3',
  s3: {
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'auto',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  },
  smtpUrl: process.env.SMTP_URL || '',
  brevoKey: (process.env.BREVO_API_KEY || '').trim(),
  brevoUrl: process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email',
  gmailUrl: (process.env.GMAIL_SCRIPT_URL || '').trim(),
  gmailKey: (process.env.GMAIL_SCRIPT_KEY || '').trim(),
  mailFrom: process.env.MAIL_FROM || `زَبون <${process.env.ADMIN_EMAIL || 'no-reply@localhost'}>`,
  /** رسائل الجوال: taqnyat (تقنيات) أو twilio، و log للتجربة فقط (يكتب الرمز في السجل ويعرضه في الصفحة) */
  sms: {
    provider: (process.env.SMS_PROVIDER || '').trim() as '' | 'taqnyat' | 'twilio' | 'log',
    taqnyatToken: (process.env.TAQNYAT_TOKEN || '').trim(),
    sender: (process.env.SMS_SENDER || 'ZABOON').trim(),
    twilioSid: (process.env.TWILIO_ACCOUNT_SID || '').trim(),
    twilioToken: (process.env.TWILIO_AUTH_TOKEN || '').trim(),
    twilioFrom: (process.env.TWILIO_FROM || '').trim(),
  },
  clamHost: process.env.CLAMAV_HOST || '',
  clamPort: Number(process.env.CLAMAV_PORT || 3310),
};

export const smsReady = () => env.sms.provider === 'log' || (env.sms.provider === 'taqnyat' && !!env.sms.taqnyatToken) || (env.sms.provider === 'twilio' && !!env.sms.twilioSid && !!env.sms.twilioToken && !!env.sms.twilioFrom);
export const emailReady = () => !!((env.gmailUrl && env.gmailKey) || env.brevoKey || env.smtpUrl);

/** ما الذي ينقص قبل التشغيل التجاري؟ يظهر في لوحة الإدارة. */
export function integrationStatus() {
  return [
    { key: 'payments', ar: 'بوابة الدفع', en: 'Payment gateway', ok: env.paymentProvider === 'moyasar' && !!env.moyasarKey && !!env.moyasarWebhookSecret, vars: 'PAYMENT_PROVIDER=moyasar, MOYASAR_SECRET_KEY, MOYASAR_WEBHOOK_SECRET', noteAr: 'تعمل الآن بوابة اختبار لا تسحب أموالًا حقيقية.', noteEn: 'A sandbox gateway is active. No real money moves.' },
    { key: 'storage', ar: 'تخزين الملفات السحابي', en: 'Cloud file storage', ok: env.storage === 's3' && !!env.s3.bucket, vars: 'STORAGE_DRIVER=s3, S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY', noteAr: `الملفات محفوظة داخل قاعدة البيانات بحد ${DB_FILE_LIMIT} ميجابايت للملف.`, noteEn: `Files are kept in the database, capped at ${DB_FILE_LIMIT} MB each.` },
    { key: 'sms', ar: 'رسائل الجوال (رمز التحقق)', en: 'SMS codes', ok: smsReady() && env.sms.provider !== 'log', vars: 'SMS_PROVIDER=taqnyat + TAQNYAT_TOKEN + SMS_SENDER (أو twilio + TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM)', noteAr: 'بدونها يكتب المشتري رقم جواله قبل الشراء بدون رمز تحقق.', noteEn: 'Without it buyers enter a phone number before buying, without a code.' },
    { key: 'email', ar: 'البريد الإلكتروني', en: 'Email', ok: emailReady(), vars: 'GMAIL_SCRIPT_URL + GMAIL_SCRIPT_KEY (أو BREVO_API_KEY أو SMTP_URL)', noteAr: 'الرسائل تُسجَّل ولا تُرسل، واستعادة كلمة المرور معطّلة.', noteEn: 'Messages are logged but not sent. Password reset is off.' },
    { key: 'antivirus', ar: 'فحص البرمجيات الضارة', en: 'Malware scanning', ok: !!env.clamHost, vars: 'CLAMAV_HOST, CLAMAV_PORT', noteAr: 'يعمل فحص النوع والبصمات الأساسية فقط، دون محرك ClamAV.', noteEn: 'Only type and basic signature checks run, without ClamAV.' },
  ];
}
