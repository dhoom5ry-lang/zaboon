import 'server-only';

/**
 * مزوّدو التحقق الرسمي. كل مزوّد يعيد حالة صريحة، ولا يُعتبر أي فحص «ناجحًا»
 * إلا إذا رد مصدر رسمي فعلًا. بدون مفاتيح: not_configured، ويبقى القرار للمراجعة البشرية.
 *
 * - identity: يقين / نفاذ عبر علم أو تحكّم (YAKEEN_URL + YAKEEN_KEY): غير مربوط الآن.
 * - face: مزوّد فحص الوجه الحي ومطابقته (FACE_PROVIDER_URL + FACE_PROVIDER_KEY): غير مربوط الآن.
 * - registry: واثق من وزارة التجارة (WATHQ_API_KEY، WATHQ_CR_BASE_URL اختياري).
 * - bank: التحقق من ملكية الآيبان (BANK_VERIFY_URL + BANK_VERIFY_KEY): غير مربوط الآن.
 */
export type Check = { status: 'not_configured' | 'passed' | 'failed' | 'error'; source: string; at: number; detail?: string; data?: Record<string, unknown> };
const nc = (source: string, detail: string): Check => ({ status: 'not_configured', source, at: Date.now(), detail });

export function providerStatus() {
  return {
    identity: !!(process.env.YAKEEN_URL && process.env.YAKEEN_KEY),
    face: !!(process.env.FACE_PROVIDER_URL && process.env.FACE_PROVIDER_KEY),
    registry: !!process.env.WATHQ_API_KEY,
    bank: !!(process.env.BANK_VERIFY_URL && process.env.BANK_VERIFY_KEY),
    sms: false,
  };
}

/** التحقق من الهوية من السجل المدني (يقين). يحتاج اشتراك منشأة عبر علم أو موزّع معتمد */
export async function checkIdentity(_: { idNumber: string; dob?: string | null }): Promise<Check> {
  if (!providerStatus().identity) return nc('yakeen', 'خدمة يقين غير مربوطة. يلزم اشتراك منشأة بسجل تجاري لدى علم أو موزّع معتمد.');
  // يُكمل عند استلام وثيقة الربط الرسمية من المزوّد، ولا نفترض شكل الرد قبلها
  return { status: 'error', source: 'yakeen', at: Date.now(), detail: 'الربط مضبوط لكن تنفيذه ينتظر وثيقة الواجهة الرسمية من المزوّد.' };
}

/** فحص الوجه الحي ومطابقته مع صورة الهوية. يحتاج مزوّدًا معتمدًا */
export async function checkFace(_: { selfie: Buffer; idPhoto: Buffer }): Promise<Check> {
  if (!providerStatus().face) return nc('face', 'لا يوجد مزوّد لفحص الوجه الحي ومطابقته. الصورة الشخصية محفوظة للمقارنة البشرية فقط.');
  return { status: 'error', source: 'face', at: Date.now(), detail: 'الربط مضبوط لكن تنفيذه ينتظر وثيقة الواجهة الرسمية من المزوّد.' };
}

/** الاستعلام عن السجل التجاري من «واثق». الحالة والاسم والمدراء من المصدر الرسمي */
export async function checkRegistry(cr: string, person: { idNumber?: string | null; name: string }): Promise<Check> {
  const key = process.env.WATHQ_API_KEY;
  if (!key) return nc('wathq', 'خدمة واثق غير مربوطة. يلزم اشتراك من developer.wathq.sa وإضافة المفتاح في إعدادات الخادم.');
  const base = (process.env.WATHQ_CR_BASE_URL || 'https://api.wathq.sa/v5/commercialregistration').replace(/\/$/, '');
  try {
    const get = async (p: string) => {
      const r = await fetch(`${base}/${p}/${encodeURIComponent(cr)}?language=ar`, { headers: { apiKey: key, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as Record<string, unknown>;
    };
    const info = await get('info');
    if (!info) return { status: 'failed', source: 'wathq', at: Date.now(), detail: 'السجل غير موجود في واثق.' };
    const st = String((info.status as { name?: string })?.name ?? '');
    const name = String(info.name ?? info.crName ?? '');
    const exp = String(info.expiryDate ?? '');
    let rep: boolean | null = null;
    try {
      const mg = await get('managers'), ow = await get('owners');
      const parties = [...(((mg?.parties ?? []) as { identity?: { id?: string }; name?: string }[])), ...(((ow?.parties ?? []) as { identity?: { id?: string }; name?: string }[]))];
      rep = parties.some((p) => (person.idNumber && p.identity?.id === person.idNumber));
    } catch { rep = null; }
    const active = /active|نشط|قائم/i.test(st);
    return { status: active ? 'passed' : 'failed', source: 'wathq', at: Date.now(), detail: active ? 'السجل قائم.' : `حالة السجل: ${st || 'غير معروفة'}`, data: { name, status: st, expiry: exp, representative: rep } };
  } catch (e) {
    return { status: 'error', source: 'wathq', at: Date.now(), detail: `تعذّر الاستعلام: ${(e as Error).message}`.slice(0, 200) };
  }
}

/** التحقق من أن الآيبان باسم صاحب المتجر. يحتاج خدمة بنكية أو بوابة دفع تدعمه */
export async function checkBankOwnership(_: { iban: string; name: string }): Promise<Check> {
  if (!providerStatus().bank) return nc('bank', 'لا توجد خدمة للتحقق من ملكية الحساب البنكي. المطابقة الآن بين الاسم المكتوب واسم الهوية الموثّقة، ثم مراجعة بشرية.');
  return { status: 'error', source: 'bank', at: Date.now(), detail: 'الربط مضبوط لكن تنفيذه ينتظر وثيقة الواجهة الرسمية من المزوّد.' };
}
