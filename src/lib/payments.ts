import 'server-only';
import { env } from './env';
import { decrypt, hmac, safeEqual } from './crypto';

export type PayResult = { ref: string; payId?: string; status: 'PAID' | 'FAILED' | 'PENDING'; amount: number; currency: string; method?: string; reason?: string };
export type Gateway = {
  name: string;
  create(p: { id: string; amount: number; description: string; returnUrl: string; backUrl: string }): Promise<{ ref: string; url: string }>;
  /** يتحقق من مصدر الإشعار ويعيد هويته، أو null إن لم يكن موثوقًا */
  verifyWebhook(raw: string, headers: Headers): Promise<{ eventId: string; type: string; ref: string | null; payload: object } | null>;
  /** يسأل المزود مباشرة عن الحالة. هذه النتيجة وحدها تُعتمد. */
  fetch(ref: string): Promise<PayResult>;
  refund(p: { payId: string; amount: number }): Promise<void>;
};

const API = process.env.MOYASAR_API_URL || 'https://api.moyasar.com/v1';
async function moyasarCall(key: string, path: string, body?: object) {
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${Buffer.from(key + ':').toString('base64')}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(20_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Moyasar ${r.status}: ${j.message ?? 'error'}`);
  return j;
}

/** ميسر: صفحة دفع مستضافة (مدى، فيزا، ماستركارد، Apple Pay، STC Pay بحسب تفعيل الحساب). لا تمر بيانات البطاقة بخوادمنا. */
const moyasarWith = (key: string): Gateway => ({
  name: 'moyasar',
  async create(p) {
    const j = await moyasarCall(key, '/invoices', {
      amount: p.amount, currency: 'SAR', description: p.description,
      callback_url: `${env.appUrl}/api/webhooks/moyasar`, success_url: p.returnUrl, back_url: p.backUrl, metadata: { payment_id: p.id },
    });
    return { ref: j.id, url: j.url };
  },
  async verifyWebhook(raw) {
    let j; try { j = JSON.parse(raw); } catch { return null; }
    if (j?.secret_token !== undefined) {
      if (!env.moyasarWebhookSecret || !safeEqual(String(j.secret_token), env.moyasarWebhookSecret)) return null;
      const { secret_token: _drop, ...payload } = j;
      return { eventId: String(j.id), type: String(j.type), ref: j.data?.invoice_id ?? null, payload };
    }
    // إشعار الفاتورة لا يحمل سرًا. نقبله كتنبيه فقط، والحالة تُجلب من ميسر مباشرة.
    if (typeof j?.id === 'string' && 'status' in j) return { eventId: `invoice:${j.id}:${j.status}`, type: 'invoice', ref: j.id, payload: { id: j.id, status: j.status } };
    return null;
  },
  async fetch(ref) {
    const j = await moyasarCall(key, `/invoices/${encodeURIComponent(ref)}`);
    const paid = (j.payments ?? []).find((x: { status: string }) => x.status === 'paid' || x.status === 'captured');
    const last = (j.payments ?? []).at(-1);
    const dead = ['canceled', 'expired', 'voided', 'failed'].includes(j.status);
    return {
      ref: j.id, payId: paid?.id, status: j.status === 'paid' && paid ? 'PAID' : dead ? 'FAILED' : 'PENDING',
      amount: paid?.amount ?? j.amount, currency: j.currency, method: paid?.source?.company ?? paid?.source?.type, reason: last?.source?.message ?? (dead ? j.status : undefined),
    };
  },
  async refund(p) { await moyasarCall(key, `/payments/${encodeURIComponent(p.payId)}/refund`, { amount: p.amount }); },
});
const moyasar = moyasarWith(env.moyasarKey);

/** بوابة اختبار: تمر بنفس مسار الإشعار الموقّع والتحقق من الخادم، دون أموال حقيقية. */
const sandbox: Gateway = {
  name: 'sandbox',
  async create(p) { return { ref: `sbx_${p.id}`, url: `/sandbox/pay/${p.id}` }; },
  async verifyWebhook(raw, headers) {
    if (!safeEqual(headers.get('x-sandbox-signature') ?? '', hmac('sandbox-webhook', raw))) return null;
    const j = JSON.parse(raw);
    return { eventId: j.id, type: j.type, ref: j.ref, payload: j };
  },
  async fetch(ref) {
    const { db } = await import('./db');
    const p = await db.payment.findUniqueOrThrow({ where: { providerRef: ref } });
    const ev = await db.paymentEvent.findFirst({ where: { provider: 'sandbox-ledger', eventId: ref } });
    const o = ev?.payload as { outcome?: string; method?: string } | undefined;
    return { ref, payId: `pay_${p.id}`, status: o?.outcome === 'paid' ? 'PAID' : o?.outcome === 'failed' ? 'FAILED' : 'PENDING', amount: p.amount, currency: 'SAR', method: o?.method, reason: o?.outcome === 'failed' ? 'رُفضت العملية (اختبار)' : undefined };
  },
  async refund() {},
};

export const gateways: Record<string, Gateway> = { moyasar, sandbox };
export const gateway = () => gateways[env.paymentProvider] ?? sandbox;

type Keys = { payEnabled: boolean; payLive: boolean; paySecretEncrypted: string | null };
/** هل يدفع الزبون لحساب البائع مباشرة؟ المفاتيح التجريبية لا تُستخدم إلا ما دام الموقع كله تجريبيًا، وإلا حصل المشتري على المنتج بلا مقابل. */
export const ownGateway = (s: Keys) => s.payEnabled && !!s.paySecretEncrypted && (s.payLive || env.paymentProvider === 'sandbox');
export const storeGateway = (s: Keys) => moyasarWith(decrypt(s.paySecretEncrypted!));
/** البوابة التي أُنشئت بها هذه الدفعة: حساب البائع أو حساب المنصة */
export async function gatewayFor(pay: { provider: string; payeeStoreId: string | null }): Promise<Gateway> {
  if (!pay.payeeStoreId) return gateways[pay.provider];
  const { db } = await import('./db');
  const s = await db.store.findUniqueOrThrow({ where: { id: pay.payeeStoreId }, select: { payEnabled: true, payLive: true, paySecretEncrypted: true } });
  if (!s.paySecretEncrypted) throw new Error('store gateway keys are missing');
  return storeGateway(s);
}
/** يجرّب المفتاح السري مع ميسر قبل حفظه */
export async function checkMoyasarKey(key: string): Promise<'ok' | 'wrong' | 'down'> {
  try {
    const r = await fetch(`${API}/invoices?page=1`, { headers: { Authorization: `Basic ${Buffer.from(key + ':').toString('base64')}` }, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    return r.ok ? 'ok' : r.status === 401 || r.status === 403 ? 'wrong' : 'down';
  } catch { return 'down'; }
}
