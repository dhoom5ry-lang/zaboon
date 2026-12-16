import 'server-only';

const secret = process.env.APP_SECRET ?? '';
if (process.env.NODE_ENV === 'production' && secret.length < 32 && process.env.NEXT_PHASE !== 'phase-production-build') {
  throw new Error('APP_SECRET must be set to at least 32 characters');
}

export const env = {
  appUrl: (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/$/, ''),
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
  clamHost: process.env.CLAMAV_HOST || '',
  clamPort: Number(process.env.CLAMAV_PORT || 3310),
};

export const emailReady = () => !!((env.gmailUrl && env.gmailKey) || env.brevoKey || env.smtpUrl);

/** ما الذي ينقص قبل التشغيل التجاري؟ يظهر في لوحة الإدارة. */
export function integrationStatus() {
  return [
    { key: 'payments', ar: 'بوابة الدفع', en: 'Payment gateway', ok: env.paymentProvider === 'moyasar' && !!env.moyasarKey && !!env.moyasarWebhookSecret, vars: 'PAYMENT_PROVIDER=moyasar, MOYASAR_SECRET_KEY, MOYASAR_WEBHOOK_SECRET', noteAr: 'تعمل الآن بوابة اختبار لا تسحب أموالًا حقيقية.', noteEn: 'A sandbox gateway is active. No real money moves.' },
    { key: 'storage', ar: 'تخزين الملفات السحابي', en: 'Cloud file storage', ok: env.storage === 's3' && !!env.s3.bucket, vars: 'STORAGE_DRIVER=s3, S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY', noteAr: 'الملفات محفوظة داخل قاعدة البيانات بحد 50 ميجابايت للملف.', noteEn: 'Files are kept in the database, capped at 50 MB each.' },
    { key: 'email', ar: 'البريد الإلكتروني', en: 'Email', ok: emailReady(), vars: 'GMAIL_SCRIPT_URL + GMAIL_SCRIPT_KEY (أو BREVO_API_KEY أو SMTP_URL)', noteAr: 'الرسائل تُسجَّل ولا تُرسل، واستعادة كلمة المرور معطّلة.', noteEn: 'Messages are logged but not sent. Password reset is off.' },
    { key: 'antivirus', ar: 'فحص البرمجيات الضارة', en: 'Malware scanning', ok: !!env.clamHost, vars: 'CLAMAV_HOST, CLAMAV_PORT', noteAr: 'يعمل فحص النوع والبصمات الأساسية فقط، دون محرك ClamAV.', noteEn: 'Only type and basic signature checks run, without ClamAV.' },
  ];
}
