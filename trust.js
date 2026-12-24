'use strict';
/* trust.js: ربط زَبون بمركز التحقق والأمان في الخادم.
   - طلب التوثيق: صورة المستند وصورة الوجه ترسل مشفّرة للخادم، ولا يشوفها إلا مسؤول التوثيق.
   - الأمان: التحقق بخطوتين، الجلسات والأجهزة، تغيير كلمة المرور (كلها من الخادم، ما فيه شي محلي شكلي).
   - المال: الحساب البنكي وطلبات السحب في الخادم، مع حماية التغيير ومنع التكرار.
   - الإدارة: مركز التحقق والتوثيق، مركز الأمان، السحوبات، الموظفون والصلاحيات، سجل التدقيق. */
{
Object.assign(LU, {
  'scan-face': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
  'key-round': '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
  'shield-alert': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  'user-cog': '<path d="M10 15H6a4 4 0 0 0-4 4v2"/><path d="m14.305 16.53.923-.382"/><path d="m15.228 13.852-.923-.383"/><path d="m16.852 12.228-.383-.923"/><path d="m16.852 17.772-.383.924"/><path d="m19.148 12.228.383-.923"/><path d="m19.53 18.696-.382-.924"/><path d="m20.772 13.852.924-.383"/><path d="m20.772 16.148.924.383"/><circle cx="18" cy="15" r="3"/><circle cx="9" cy="7" r="4"/>',
  'scroll-text': '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
  'landmark': '<path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  'eye': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'
});
const SRV = () => !ONC && R.on && !!R.tk;
const tq = (op, b = {}) => wapi(op, b);
const ST = { new: ['جديد', 'b1'], review: ['قيد المراجعة', 'w1'], more: ['يحتاج استكمال', 'w1'], hold: ['معلّق', 'w1'], escalated: ['مصعّد', 'r1'], suspicious: ['مشبوه', 'r1'], approved: ['مقبول', 'g'], rejected: ['مرفوض', 'r1'], replaced: ['استُبدل', ''] };
const WST1 = { review: ['قيد المراجعة', 'w1'], approved: ['معتمد، جاري التحويل', 'b1'], paid: ['تم التحويل', 'g'], rejected: ['مرفوض', 'r1'], cancelled: ['ملغي', ''] };
const LVL = { none: ['غير موثّق', ''], pending: ['طلب التوثيق قيد المراجعة', 'w1'], id: ['موثّق الهوية', 'g'], biz: ['موثّق تجاريًا', 'g'], id_biz: ['موثّق الهوية والمنشأة', 'g'], suspended: ['موقوف مؤقتًا', 'r1'], revoked: ['ملغي التوثيق', 'r1'] };
const sb = (x, m) => { const v = m[x] || [x, '']; return `<span class="sb ${v[1]}">${esc(v[0])}</span>`; };
const hm = t => t ? new Date(t).toLocaleString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
const uaName = u => { u = String(u || ''); const b = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'متصفح'; const o = /iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac OS/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'جهاز'; return b + ' على ' + o; };
const devIc = u => /Mobi|Android|iPhone/.test(u || '') ? 'smartphone' : 'monitor';
const errBox = id => `<p role="alert" class="bad" id="${id}"></p>`;
const fail = (id, m) => { const x = $('#' + id); if (x) x.textContent = m; };
const busy = (b, t) => { if (!b) return () => {}; const l = b.innerHTML; b.disabled = true; b.textContent = t || 'لحظة…'; return () => { b.disabled = false; b.innerHTML = l; }; };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '');

/* ---------- معرّف الجهاز والخطوة الثانية في الدخول ---------- */
const DEV = () => { let d = ''; try { d = localStorage.getItem('zaboon-dev') || ''; if (!d) { d = uid(); localStorage.setItem('zaboon-dev', d); } } catch { d = 'nostore-' + uid(); } return d; };
window.DEV = DEV;
window.MFA = (d, email) => {
  open(`<form id="mf" novalidate><div style="display:grid;place-items:center;margin-bottom:8px">${IL('key-round', 44)}</div><h2 style="text-align:center">التحقق بخطوتين</h2><p class="mu" style="text-align:center">اكتب الرمز من تطبيق المصادقة، أو رمز استرداد.</p><label for="mc">الرمز</label><input id="mc" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="12" style="text-align:center;font-size:22px;letter-spacing:4px">${errBox('mer')}<div class="row"><button class="bt bl">تأكيد الدخول</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`, 'mfa');
  $('#mc').focus();
  $('#mf').onsubmit = async e => {
    e.preventDefault();
    const code = $('#mc').value.replace(/\s/g, ''); if (code.length < 6) return fail('mer', 'اكتب الرمز كامل.');
    const done = busy($('#mf .bt.bl'));
    try { const r = await api('login2', { mfa: d.mfa, code, dev: DEV() }); D.close(); enter(r.email || email, r); }
    catch (x) { fail('mer', x.message); done(); }
  };
};

/* ---------- حالة الأمان والتوثيق من الخادم ---------- */
let TS = null, TSL = 0, TSAT = 0;
let TSAGAIN = 0;
const tsLoad = async (force) => {
  if (TSL && force) { TSAGAIN = 1; return TS; }
  if (!SRV() || TSL || (!force && TS && Date.now() - TSAT < 20000)) return TS;
  TSL = 1; TSAGAIN = 0;
  try { TS = await tq('sec', { slugs: R.stores.map(s => s.store.slug) }); TSAT = Date.now(); mirror(); }
  catch (x) { if (x.st == 401) { R.tk = null; save(); } }
  TSL = 0;
  if (TSAGAIN) return tsLoad(true);
  if (/^(verify|me|pay|payouts|tx|dash)$/.test(cur) && !(D.open && /^(twofa|bank|wd|selfie|kycsend|idv|sms)$/.test(D.dataset.k))) app(cur);
  return TS;
};
window.TSLOAD = tsLoad;
/* نسخة الحساب البنكي والسحوبات من الخادم إلى العرض الحالي، بدل البيانات المحلية */
const WAR = { review: 'قيد المراجعة', approved: 'معتمد', paid: 'مكتمل', rejected: 'مرفوض', cancelled: 'ملغي' };
const mirror = () => {
  if (!TS || !S) return;
  S.banks = TS.bank ? [{ id: 'srv', b: TS.bank.bank, n: TS.bank.holder, l: TS.bank.last4, srv: 1 }] : [];
  S.payouts = (TS.withdrawals || []).map(w => ({ id: w.id, amt: w.amount / 100, b: TS.bank?.bank || 'حساب بنكي', l: TS.bank?.last4 || '', at: new Date(w.at).getTime(), st: WAR[w.status] || w.status, srv: 1 }));
};

/* ---------- طلب التوثيق: صورة المستند + صورة الوجه + الإرسال المشفّر ---------- */
const jpeg = (src, max = 1800, q = .88) => {
  const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height;
  const s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  const u = c.toDataURL('image/jpeg', q); c.width = c.height = 0; return u;
};
IDV.jpeg = jpeg;
IDV.P = {};
const fileImg = file => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); }; im.src = u; });
const CH = ['ابتسم ابتسامة خفيفة', 'لف راسك شوي لليمين', 'لف راسك شوي لليسار', 'ارفع حواجبك'];
let fstream = null;
const fstop = () => { if (fstream) { fstream.getTracks().forEach(t => t.stop()); fstream = null; } };
document.addEventListener('close', e => { if (e.target && e.target.id == 'dlg' && D.dataset.k == 'selfie') fstop(); }, true);
/* بعد تأكيد بيانات الوثيقة: في موقع زَبون نكمل بصورة الوجه ثم الإرسال، وغيره (داخل Claude) يبقى المسار القديم */
IDV.after = level => { if (!SRV()) return IDV.sms(); level == 'id' ? IDV.selfie() : IDV.submit('biz'); };
IDV.selfie = () => {
  const ch = CH[Math.floor(Math.random() * CH.length)];
  const live = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  open(`<h2>صورة وجهك</h2><p class="mu">يقارنها مسؤول التوثيق بصورة الهوية. وجهك كامل داخل الدائرة، بدون نظارة شمسية أو كمامة.</p>
    <div class="idcam fc" id="fs-cam" style="margin-top:14px;aspect-ratio:3/4;max-height:52vh">${live ? '<video id="fs-v" playsinline muted autoplay style="transform:scaleX(-1)"></video>' : `<span class="idph">${IL('scan-face', 48)}<b>استخدم الكاميرا الأمامية</b></span>`}</div>
    <p class="ckl" style="margin-top:10px">${IL('scan-face', 18)} <b>${ch}</b> ثم التقط الصورة.</p>
    <p class="mu" id="fs-m" style="font-size:14px">${live ? 'نشغّل الكاميرا الأمامية…' : 'اضغط الزر وصوّر نفسك بالكاميرا الأمامية.'}</p>
    <input type="file" id="fs-f" accept="image/*" capture="user" hidden>
    <div class="row">${live ? `<button class="bt bl" id="fs-snap" disabled>${IL('camera', 18)}التقاط</button>` : `<button class="bt bl" id="fs-open">${IL('camera', 18)}افتح الكاميرا</button>`}<button class="bt dl" data-x>إلغاء</button></div>
    <p class="mu" style="font-size:13px;margin-top:12px">${IL('lock', 14)} الفحص الآلي للوجه الحي ومطابقته يحتاج مزوّدًا معتمدًا وما هو مربوط للحين، فالمطابقة الآن يسويها مسؤول التوثيق بنفسه.</p>`, 'selfie');
  const fi = $('#fs-f');
  const take = src => { IDV.P.selfie = jpeg(src, 1280, .9); IDV.P.challenge = ch; fstop(); IDV.submit('id'); };
  fi.onchange = async () => { const f = fi.files && fi.files[0]; if (!f) return; try { take(await fileImg(f)); } catch { toast('ما قدرنا نفتح الصورة'); } };
  if (!live) { $('#fs-open').onclick = () => fi.click(); return; }
  const v = $('#fs-v');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false }).then(s => {
    fstream = s; v.srcObject = s; v.onloadedmetadata = () => { $('#fs-snap').disabled = false; $('#fs-m').textContent = 'جاهز. نفّذ المطلوب واضغط التقاط.'; };
  }).catch(() => { $('#fs-m').textContent = 'ما قدرنا نفتح الكاميرا. اسمح للمتصفح بالكاميرا أو صوّر من الجوال.'; const b = $('#fs-snap'); b.disabled = false; b.onclick = () => fi.click(); });
  $('#fs-snap').onclick = () => { if (fstream) take(v); };
};
IDV.submit = async level => {
  const v = S.ver, P = IDV.P;
  open(`<div style="text-align:center"><div style="display:grid;place-items:center;margin-bottom:10px">${IL('lock', 44)}</div><h2>نرسل طلبك مشفّرًا…</h2><p class="mu">نتحقق من وضوح الصور وصحة البيانات. لا تقفل الصفحة.</p></div>`, 'kycsend');
  let body;
  if (level == 'id') {
    if (!P.front || !P.selfie || !P.id) return IDV.start();
    body = { slug: S.store.slug, docType: v.doc, fullName: P.id.nm, nameEn: P.id.en, idNumber: P.id.no, dob: P.id.dob, expiry: P.id.ex, phoneMask: typeof v.phone == 'string' ? v.phone : '', ocr: { no: P.id.ocr?.no || '', name: P.id.ocr?.ar || '', exp: P.id.ocr?.exp || '' }, docs: [{ part: 'front', b64: P.front }, { part: 'selfie', b64: P.selfie }] };
  } else {
    if (!P.biz) return IDV.doc();
    body = { slug: S.store.slug, docType: v.doc, crNumber: P.biz.no, crName: P.biz.nm, crExpiry: P.biz.ex, repRole: P.biz.rep, fullName: prof().name || '', docs: [{ part: 'cr', b64: P.biz.img }, ...(P.biz.extra ? [{ part: 'extra', b64: P.biz.extra }] : [])] };
  }
  try {
    const r = await tq('kyc.submit', body);
    v.kyc = { id: r.id, st: r.status, at: now(), level };
    IDV.P = {};
    save();
    tsLoad(true);
    IDV.sms();
  } catch (x) {
    open(`<h2>ما وصل الطلب</h2><p class="mu">${esc(x.message)}</p><div class="row"><button class="bt bl" id="ks-re">${level == 'id' ? IL('camera', 18) + 'تصوير من جديد' : IL('pencil', 18) + 'تعديل البيانات'}</button><button class="bt dl" id="ks-try">إعادة الإرسال</button><button class="bt dl" data-x>إغلاق</button></div>`);
    $('#ks-re').onclick = () => (level == 'id' ? IDV.start() : IDV.doc());
    $('#ks-try').onclick = () => IDV.submit(level);
  }
};

/* صفحة التوثيق: حالة الطلب من الخادم فوق الصفحة الحالية */
{
  const _V = V.verify, _W = W.verify;
  V.verify = () => {
    let h = _V();
    if (!SRV()) return h;
    if (!TS) { tsLoad(); return h; }
    const L = TS.levels?.[S.store.slug] || { level: 'none' }, ks = (TS.kyc || []).filter(k => k.slug == S.store.slug || k.level == 'id').slice(0, 4);
    const lv = LVL[L.level] || LVL.none;
    const card = `<div class="pan idsum"><div class="hdr"><h2>مستوى توثيق متجرك</h2><span class="sb ${lv[1]}">${lv[0]}</span></div>
      ${L.since ? `<p class="mu">منذ ${when(L.since)}</p>` : ''}
      ${ks.map(k => `<div class="li">${IL(k.level == 'id' ? 'id-card' : 'building-2', 24)}<span class="m"><b>${esc(k.docType)}</b><small class="mu">${hm(k.at)}${k.reason ? ' · ' + esc(k.reason) : ''}</small></span>${sb(k.status, ST)}</div>`).join('') || '<p class="mu" style="padding:8px 0">ما قدّمت طلب توثيق للحين.</p>'}
      ${ks.some(k => k.status == 'more') ? '<p class="ckl" style="margin-top:8px">' + IL('circle-help', 18) + ' طلبت الإدارة استكمال بيانات. اقرأ السبب وقدّم الطلب من جديد.</p>' : ''}
      <p class="mu" style="font-size:13px;margin-top:10px">${IL('lock', 14)} الصور والأرقام محفوظة مشفّرة في خادم زَبون، ولا يشوفها إلا مسؤول التوثيق المخوّل، وكل مشاهدة مسجّلة.</p></div>`;
    return h.replace('<div class="cols">', card + '<div class="cols">');
  };
  W.verify = () => { _W(); if (SRV() && !TS) tsLoad(); };
}

/* ---------- حسابي ← الأمان والأجهزة (من الخادم) ---------- */
{
  const evAr = { login_fail: 'محاولة دخول بكلمة مرور خاطئة', login_burst: 'محاولات دخول كثيرة', login_2fa_fail: 'رمز تحقق خاطئ عند الدخول', new_device: 'دخول من جهاز جديد', pw_changed: 'تغيّرت كلمة المرور', pw_reset: 'تعيين كلمة مرور عبر رابط الاستعادة', pw_change_wrong: 'محاولة تغيير كلمة المرور بكلمة خاطئة', '2fa_on': 'تفعيل التحقق بخطوتين', '2fa_off': 'إيقاف التحقق بخطوتين', recovery_code_used: 'استخدام رمز استرداد', logout_all: 'خروج من كل الأجهزة', logout_device: 'خروج من جهاز', bank_set: 'إضافة أو تغيير الحساب البنكي', bank_change_wrong_password: 'محاولة تغيير الحساب البنكي بكلمة خاطئة', kyc_suspicious: 'طلب توثيق محوّل للمراجعة الخاصة', withdraw_flagged: 'طلب سحب يحتاج مراجعة إضافية', staff_role_changed: 'تغيّرت صلاحيتك في الإدارة' };
  window.EVAR = evAr;
  const _sec = ME.sec;
  ME.sec = p => {
    if (!SRV()) return _sec(p).replace(/<label class="tg"><span><b style="display:block">التحقق بخطوتين[\s\S]*?<\/label>/, `<p class="mu">التحقق بخطوتين والأجهزة تُدار من موقع زَبون نفسه.</p>`);
    if (!TS) { tsLoad(); return '<div class="pan"><p class="mu" style="padding:16px 0">نجيب بيانات الأمان من الخادم…</p></div>'; }
    const t = TS;
    return `<div class="cols"><div>
      <div class="pan"><h2>الدخول</h2>
        <div class="li">${IL('key-round', 26)}<span class="m"><b>التحقق بخطوتين</b><small class="mu">${t.totp ? `مفعّل · باقي ${t.recoveryLeft} رموز استرداد` : 'رمز من تطبيق المصادقة مع كل دخول'}</small></span>${t.totp ? '<button class="bt dl" id="s-2off">إيقاف</button>' : '<button class="bt bl" id="s-2on">تفعيل</button>'}</div>
        <div class="li">${IL('lock', 26)}<span class="m"><b>كلمة المرور</b><small class="mu">${t.pwChangedAt ? 'آخر تغيير ' + when(t.pwChangedAt) : 'غيّرها كل فترة'}</small></span><button class="bt dl" id="s-pw">تغيير</button></div>
        <p class="mu" style="font-size:14px">يوصلك تنبيه على بريدك مع كل دخول من جهاز جديد أو تغيير حساس.</p></div>
      <div class="pan"><h2>نشاط الأمان</h2>${(t.events || []).map(e => `<div class="li">${IL(e.level > 1 ? 'shield-alert' : 'shield-check', 22)}<span class="m"><b>${esc(evAr[e.kind] || e.kind)}</b><small class="mu">${hm(e.at)}</small></span></div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه نشاط للحين.</p>'}</div>
    </div><div>
      <div class="pan"><div class="hdr"><h2>الجلسات النشطة</h2>${(t.sessions || []).length > 1 ? '<button class="bt rd" id="s-all">خروج من كل الأجهزة الأخرى</button>' : ''}</div>
        ${(t.sessions || []).map(s => `<div class="dev">${IL(devIc(s.ua), 26)}<span class="m"><b>${esc(uaName(s.ua))}</b><small class="mu">آخر نشاط ${hm(s.seen)}${s.ip ? ' · <span dir="ltr">' + esc(s.ip) + '</span>' : ''}</small></span>${s.me ? '<span class="sb g">هذا الجهاز</span>' : `<button class="ic xr" data-so="${esc(s.id)}" aria-label="تسجيل خروج هذا الجهاز">${I('x')}</button>`}</div>`).join('')}</div>
      <div class="pan"><h2>الأجهزة المعروفة</h2><p class="mu">أجهزة دخلت حسابك من قبل.</p>${(t.devices || []).map(d => `<div class="li">${IL(devIc(d.ua), 22)}<span class="m"><b>${esc(uaName(d.ua))}</b><small class="mu">أول دخول ${when(d.first)} · آخر دخول ${hm(d.last)}</small></span></div>`).join('')}</div>
      <div class="pan"><h2>حذف الحساب</h2><p class="mu" style="margin:6px 0 12px">يحذف حسابك ومتاجرك نهائيًا.</p><button class="bt rd" id="m-del">${IL('trash-2', 18)}حذف الحساب</button></div>
    </div></div>`;
  };
  const _W = W.me;
  W.me = () => {
    _W();
    const em = $('[data-pe="email"]'); if (em) em.replaceWith(Object.assign(document.createElement('small'), { className: 'mu', textContent: 'يتغيّر عن طريق الدعم' }));
    if (!SRV() || MTB != 'sec' || !TS) return;
    const pw = () => `<label for="sp">كلمة المرور الحالية</label><input id="sp" type="password" dir="ltr" autocomplete="current-password">`;
    const code = () => TS.totp ? `<label for="sc">رمز التحقق بخطوتين</label><input id="sc" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="12">` : '';
    const s2on = $('#s-2on'); if (s2on) s2on.onclick = () => {
      open(`<form id="t1" novalidate><h2>تفعيل التحقق بخطوتين</h2><p class="mu">أكد كلمة المرور، وبعدها امسح الرمز بتطبيق مصادقة مثل Google Authenticator أو Microsoft Authenticator.</p>${pw()}${errBox('t1e')}<div class="row"><button class="bt bl">متابعة</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`, 'twofa');
      $('#t1').onsubmit = async e => {
        e.preventDefault(); const done = busy($('#t1 .bt.bl'));
        try {
          const r = await tq('2fa.init', { password: $('#sp').value });
          const qrh = typeof qr == 'function' ? qr(r.uri, 200) : '';
          open(`<form id="t2" novalidate><h2>امسح الرمز</h2><p class="mu">افتح تطبيق المصادقة وامسح الرمز، أو اكتب المفتاح يدويًا.</p><div style="display:grid;place-items:center;margin:10px 0;background:#fff;border-radius:16px;padding:12px">${qrh}</div><p dir="ltr" style="text-align:center;font-family:monospace;overflow-wrap:anywhere;user-select:all">${esc(r.secret.replace(/(.{4})/g, '$1 '))}</p><label for="t2c">الرمز من التطبيق</label><input id="t2c" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="text-align:center;font-size:22px;letter-spacing:4px">${errBox('t2e')}<div class="row"><button class="bt bl">تفعيل</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`, 'twofa');
          $('#t2').onsubmit = async e2 => {
            e2.preventDefault(); const d2 = busy($('#t2 .bt.bl'));
            try {
              const o = await tq('2fa.on', { code: $('#t2c').value.trim() });
              open(`<h2>تفعّل التحقق بخطوتين</h2><p class="mu">احفظ رموز الاسترداد في مكان آمن. كل رمز يشتغل مرة وحدة لو ضاع جوالك، وما راح نعرضها مرة ثانية.</p><div dir="ltr" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-family:monospace;font-size:17px;margin:12px 0;user-select:all">${o.recovery.map(c => `<span class="sr" style="justify-content:center">${esc(c)}</span>`).join('')}</div><div class="row"><button class="bt bl" id="t3c">${IL('copy', 18)}نسخ الرموز</button><button class="bt dl" data-x>حفظتها</button></div>`, 'twofa');
              $('#t3c').onclick = () => { navigator.clipboard?.writeText(o.recovery.join('\n')).then(() => toast('نسخنا الرموز')); };
              tsLoad(true);
            } catch (x) { fail('t2e', x.message); d2(); }
          };
        } catch (x) { fail('t1e', x.message); done(); }
      };
    };
    const s2off = $('#s-2off'); if (s2off) s2off.onclick = () => {
      open(`<form id="t4" novalidate><h2>إيقاف التحقق بخطوتين</h2><p class="mu">إيقافه يخلّي حسابك أقل أمانًا.</p>${pw()}${code()}${errBox('t4e')}<div class="row"><button class="bt rd">إيقاف</button><button type="button" class="bt dl" data-x>تراجع</button></div></form>`);
      $('#t4').onsubmit = async e => { e.preventDefault(); const done = busy($('#t4 .bt.rd')); try { await tq('2fa.off', { password: $('#sp').value, code: $('#sc')?.value }); D.close(); toast('تم إيقاف التحقق بخطوتين'); tsLoad(true); } catch (x) { fail('t4e', x.message); done(); } };
    };
    $('#s-pw').onclick = () => {
      open(`<form id="t5" novalidate><h2>تغيير كلمة المرور</h2>${pw()}<label for="sn">كلمة المرور الجديدة</label><input id="sn" type="password" dir="ltr" autocomplete="new-password"><p class="mu" style="font-size:14px">8 خانات على الأقل. بعد التغيير نسجّل خروجك من كل الأجهزة الأخرى.</p>${code()}${errBox('t5e')}<div class="row"><button class="bt bl">حفظ</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`);
      $('#t5').onsubmit = async e => { e.preventDefault(); if ($('#sn').value.length < 8) return fail('t5e', 'كلمة المرور الجديدة 8 خانات على الأقل.'); const done = busy($('#t5 .bt.bl')); try { await tq('pw.change', { password: $('#sp').value, next: $('#sn').value, code: $('#sc')?.value }); D.close(); toast('تغيّرت كلمة المرور'); tsLoad(true); } catch (x) { fail('t5e', x.message); done(); } };
    };
    const all = $('#s-all'); if (all) all.onclick = () => ask('تسجيل الخروج من كل الأجهزة الأخرى؟', 'يبقى هذا الجهاز فقط داخل حسابك.', 'خروج', async () => { try { await tq('sess.all'); toast('خرجنا من الأجهزة الأخرى'); tsLoad(true); } catch (x) { toast(x.message); } });
    $$('[data-so]').forEach(b => b.onclick = async () => { try { await tq('sess.out', { id: b.dataset.so }); toast('خرج الجهاز من حسابك'); tsLoad(true); } catch (x) { toast(x.message); } });
  };
}

/* ---------- الحساب البنكي والسحب (من الخادم) ---------- */
const bankS = cb => {
  const lv = TS?.levels?.[S.store.slug]?.level;
  if (!['id', 'biz', 'id_biz'].includes(lv)) return open(`<h2>وثّق متجرك أولًا</h2><p class="mu">إضافة الحساب البنكي والسحب يحتاجان توثيق الهوية من إدارة زَبون، عشان نتأكد إن الحساب باسمك.</p><div class="row"><button class="bt bl" data-go="verify">التوثيق</button><button class="bt dl" data-x>إغلاق</button></div>`);
  open(`<form id="bs" novalidate><h2>${TS?.bank ? 'تغيير' : 'إضافة'} الحساب البنكي</h2><p class="mu">الحساب لازم يكون باسمك كما في الهوية الموثّقة.${TS?.bank ? ' بعد التغيير يتوقف السحب 72 ساعة للحماية، ويوصلك تنبيه على بريدك.' : ' بعد الإضافة يبدأ السحب بعد 24 ساعة.'}</p>
    <label for="bh">اسم صاحب الحساب</label><input id="bh" maxlength="120" autocomplete="off"><label for="bi2">رقم الآيبان</label><input id="bi2" dir="ltr" maxlength="32" placeholder="SA" autocomplete="off">
    <label for="sp">كلمة المرور</label><input id="sp" type="password" dir="ltr" autocomplete="current-password">${TS?.totp ? '<label for="sc">رمز التحقق بخطوتين</label><input id="sc" dir="ltr" inputmode="numeric" maxlength="12" autocomplete="one-time-code">' : ''}
    ${errBox('bse')}<div class="row"><button class="bt bl">حفظ</button><button type="button" class="bt dl" data-x>إلغاء</button></div>
    <p class="mu" style="font-size:13px">${IL('lock', 14)} الآيبان يُحفظ مشفّرًا في الخادم ويظهر لك آخر 4 أرقام فقط.</p></form>`, 'bank');
  const i = $('#bi2'); i.oninput = () => { i.value = digits(i.value).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1 '); };
  $('#bs').onsubmit = async e => {
    e.preventDefault(); const done = busy($('#bs .bt.bl'));
    try { const r = await tq('bank.set', { iban: i.value, holder: $('#bh').value, password: $('#sp').value, code: $('#sc')?.value }); D.close(); toast(r.nameMatch ? 'حفظنا الحساب البنكي' : 'حفظنا الحساب، والاسم يحتاج مراجعة من الإدارة'); await tsLoad(true); cb?.(); }
    catch (x) { fail('bse', x.message); done(); }
  };
};
const wdS = () => {
  if (!TS) return tsLoad(true).then(() => TS && wdS());
  if (!TS.bank) return bankS(wdS);
  const hold = TS.bank.holdUntil && new Date(TS.bank.holdUntil) > new Date();
  const m = typeof bal == 'function' ? bal() : 0;
  open(`<form id="ws" novalidate><h2>طلب سحب</h2><div class="li">${IO('bank', 42)}<span class="m"><b>${esc(TS.bank.bank)}</b><small class="mu">${esc(TS.bank.holder)} · ينتهي بـ ${esc(TS.bank.last4)}</small></span><button type="button" class="lk" id="wch">تغيير</button></div>
    ${hold ? `<p class="ckl">${IL('clock', 18)} تغيّر الحساب البنكي مؤخرًا، والسحب يرجع ${hm(TS.bank.holdUntil)}.</p>` : ''}
    <label for="wm2">المبلغ (ريال)</label><input id="wm2" dir="ltr" inputmode="decimal" value="${m > 0 ? m : ''}">
    ${TS.totp ? '<label for="sc">رمز التحقق بخطوتين</label><input id="sc" dir="ltr" inputmode="numeric" maxlength="12" autocomplete="one-time-code">' : ''}
    <p class="mu" style="font-size:14px">يراجع مسؤول المدفوعات الطلب ويطابقه مع المبالغ المستلمة فعليًا قبل التحويل. الرصيد الظاهر محسوب من طلبات هذا الجهاز، ويتأكد بعد ربط بوابة الدفع.</p>
    ${errBox('wse')}<div class="row"><button class="bt bl" ${hold ? 'disabled' : ''}>إرسال الطلب</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`, 'wd');
  $('#wch').onclick = () => bankS(wdS);
  const idem = uid();
  $('#ws').onsubmit = async e => {
    e.preventDefault(); const a = num($('#wm2').value); if (!(a >= 10)) return fail('wse', 'أقل مبلغ للسحب 10 ريال.');
    const done = busy($('#ws .bt.bl'), 'نرسل الطلب…');
    try { await tq('wd.req', { slug: S.store.slug, amount: a, idem, code: $('#sc')?.value }); D.close(); toast('وصل طلب السحب للمراجعة'); await tsLoad(true); go('payouts'); }
    catch (x) { fail('wse', x.message); done(); }
  };
};
document.addEventListener('click', e => {
  if (!SRV() || window.ZADM) return;
  const t = e.target.closest('[data-a="bank"],[data-a="wd"],[data-bx],[data-pc]');
  if (!t) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (t.dataset.a == 'bank') return TS ? bankS() : tsLoad(true).then(() => bankS());
  if (t.dataset.a == 'wd') return wdS();
  if (t.dataset.bx) return toast('الحساب البنكي يتغيّر بإضافة حساب جديد، عشان نسجّل التغيير ونحمي أرباحك.');
  if (t.dataset.pc) ask('إلغاء طلب السحب؟', 'تقدر تقدّم طلبًا جديدًا بعدين.', 'إلغاء الطلب', async () => { try { await tq('wd.cancel', { id: t.dataset.pc }); toast('ألغينا الطلب'); tsLoad(true); } catch (x) { toast(x.message); } });
}, true);
['pay', 'payouts', 'tx'].forEach(k => { const f = V[k]; if (!f) return; V[k] = (...a) => { if (SRV()) { if (!TS) tsLoad(); else mirror(); } return f(...a); }; });

/* ---------- واجهة المتجر: شارة التوثيق (نوعها وتاريخها فقط) ---------- */
{
  const PUB = {};
  const badge = async h => {
    const g = (h || '').slice(2).split('--')[0];
    if (!/^[a-z0-9-]{1,60}$/.test(g) || ONC) return;
    try { PUB[g] ??= await api('pub', { slug: g }); } catch { return; }
    const t = PUB[g]?.trust;
    if (!t || $('#shop .tbad') || !['id', 'biz', 'id_biz'].includes(t.level)) return;
    let el = $('#shop .sbn h1');
    if (!el) { const hd = $('#shop header.sh'); if (!hd) return; const w = document.createElement('div'); w.className = 'w tbw'; w.style.cssText = 'padding-top:12px'; hd.after(w); el = document.createElement('span'); w.append(el); }
    const b = document.createElement('button');
    b.className = 'tbad chip'; b.type = 'button';
    b.innerHTML = IL('shield-check', 16) + ' ' + esc(t.label);
    b.style.cssText = 'display:inline-flex;gap:6px;align-items:center;margin:6px 0;direction:rtl;cursor:pointer;color:inherit';
    b.onclick = () => list('متجر موثّق', 'وثّقت إدارة زَبون هذا المتجر بعد مراجعة مستنداته.', kv([['نوع التوثيق', esc(t.label)], ['تاريخ التوثيق', t.since ? when(t.since) : '—']]) + '<p class="mu" style="font-size:14px">ما نعرض أي بيانات شخصية لصاحب المتجر.</p>');
    el.after(b);
  };
  const shopEl = document.getElementById('shop');
  let bt = 0;
  if (shopEl) new MutationObserver(() => { if (!location.hash.startsWith('#s-') || $('#shop .tbad')) return; clearTimeout(bt); bt = setTimeout(() => badge(location.hash.slice(1)), 60); }).observe(shopEl, { childList: true });
}

/* ======================================================================
   لوحة الإدارة: مركز التحقق والتوثيق، مركز الأمان، السحوبات، الموظفون، سجل التدقيق
   ====================================================================== */
if (window.ZADM) {
  const can = p => R.role == 'ADMIN' || (R.perms || []).includes(p);
  const isStaff = () => R.on && R.tk && (R.role == 'ADMIN' || !!R.staff);
  // صلاحيات الموظف تجي من الخادم مع المزامنة
  const _wsync = window.wsync;
  const meLoad = async () => { if (!R.tk) return; try { const d = await wapi('me'); R.role = d.role; R.staff = d.staff; R.perms = d.perms || []; R.staffLabel = d.staffLabel; save(); } catch (x) { if (x.st == 401) { R.tk = null; save(); } } };
  // يسمح لفريق الإدارة (مو بس المدير) بدخول اللوحة، وكل واحد يشوف أقسامه فقط
  window.isAdm = () => !!(R.on && R.tk && (R.role == 'ADMIN' || R.staff));
  const NAVS = [
    'الثقة والأمان',
    ['a-kyc', 'shield-check', 'مركز التحقق والتوثيق', 'kyc.read'],
    ['a-secc', 'shield-alert', 'مركز الأمان', 'sec.read'],
    ['a-money', 'landmark', 'السحوبات والحسابات البنكية', 'money.read'],
    ['a-staff', 'user-cog', 'الموظفون والصلاحيات', 'staff.manage'],
    ['a-audit', 'scroll-text', 'سجل التدقيق', 'log.read']];
  const ADMIN_NAV = ANAV.slice();
  const shapeNav = () => {
    const base = R.role == 'ADMIN' ? ADMIN_NAV.filter(x => !Array.isArray(x) || x[0] != 'a-ver').filter(x => x != 'الثقة') : [['a-dash', 'house', 'الرئيسية']];
    const mine = NAVS.filter(x => !Array.isArray(x) || can(x[3])).map(x => Array.isArray(x) ? x.slice(0, 3) : x);
    ANAV.splice(0, ANAV.length, ...base.slice(0, 1), ...mine, ...base.slice(1));
  };
  const _aload = window.aload;
  window.aload = async function () {
    if (!R.perms) await meLoad();
    if (R.role == 'ADMIN') return _aload();
    if (R.staff) { AD = { staff: 1, users: [], snaps: {}, dec: {}, mail: [], logs: [], cfg: R.wcfg || {}, t: now() }; AERR = ''; if (/^a-/.test(cur)) adm(cur); return; }
    return _aload();
  };
  const _adm = window.adm;
  window.adm = function (v) {
    if (v == 'a-ver') v = 'a-kyc';
    shapeNav();
    if (R.on && R.tk && !R.perms) {
      if (!window.__meL) { window.__meL = 1; meLoad().then(() => { window.__meL = 0; R.perms ??= []; typeof route == 'function' ? route() : window.adm(v); }); }
      cur = v; $('#app').innerHTML = '<div class="nar emp"><h2>جاري فتح لوحة الإدارة…</h2></div>'; return;
    }
    if (R.staff && R.role != 'ADMIN' && AV[v] && !['a-dash', 'a-kyc', 'a-secc', 'a-money', 'a-staff', 'a-audit'].includes(v)) v = 'a-dash';
    const out = _adm(v);
    if (R.staff && R.role != 'ADMIN') $$('#tab [data-go="a-stores"],#tab [data-go="a-users"]').forEach(b => { b.dataset.go = 'a-kyc'; b.lastChild && (b.lastChild.textContent = can('kyc.read') ? 'التوثيق' : 'الرئيسية'); if (!can('kyc.read')) b.dataset.go = 'a-dash'; });
    return out;
  };
  { const d0 = AV['a-dash']; AV['a-dash'] = () => AD?.staff ? top1('أهلًا ' + esc(R.staffLabel || ''), 'هذي الأقسام المتاحة لصلاحيتك.') + `<div class="pan">${NAVS.filter(x => Array.isArray(x) && can(x[3])).map(x => `<button class="li" data-go="${x[0]}">${IL(x[1], 26)}<span class="m"><b>${x[2]}</b></span>${I('back')}</button>`).join('')}</div>` : d0(); }

  /* --- حالة مشتركة لصفحات الثقة --- */
  const TQ = { kyc: null, kf: 'open', kq: '', sec: null, money: null, staff: null, log: null, lq: '', err: {} };
  const load = async (k, op, b) => { try { TQ[k] = await wapi(op, b); TQ.err[k] = ''; } catch (x) { TQ.err[k] = x.message; } if (/^a-/.test(cur)) adm(cur); };
  const waitP = (k, t) => TQ.err[k] ? `<div class="pan">${emp('flag', 'ما قدرنا نجيب البيانات', esc(TQ.err[k]), `<button class="bt bl" data-tr="${k}">إعادة المحاولة</button>`)}</div>` : `<div class="pan"><p class="mu" style="padding:18px 0">${t || 'نجيب البيانات من الخادم…'}</p></div>`;
  const reload = { kyc: () => load('kyc', 'st.kyc'), sec: () => load('sec', 'st.sec'), money: () => load('money', 'st.money'), staff: () => load('staff', 'st.users'), log: () => load('log', 'st.log', { q: TQ.lq }) };
  document.addEventListener('click', e => { const t = e.target.closest('[data-tr]'); if (t) { TQ[t.dataset.tr] = null; TQ.err[t.dataset.tr] = ''; reload[t.dataset.tr](); } }, true);
  { const _f = document.querySelector('[data-a="arf"]'); void _f; }
  document.addEventListener('click', e => { if (e.target.closest('[data-a="arf"]') && /^a-(kyc|secc|money|staff|audit)$/.test(cur)) { const k = { 'a-kyc': 'kyc', 'a-secc': 'sec', 'a-money': 'money', 'a-staff': 'staff', 'a-audit': 'log' }[cur]; TQ[k] = null; reload[k](); } }, true);

  /* --- مركز التحقق والتوثيق --- */
  const KF = [['open', 'المفتوحة'], ['new', 'جديدة'], ['review', 'قيد المراجعة'], ['more', 'بانتظار استكمال'], ['hold', 'معلّقة'], ['escalated', 'مصعّدة'], ['suspicious', 'مشبوهة'], ['approved', 'مقبولة'], ['rejected', 'مرفوضة'], ['all', 'الكل']];
  const OPENS = ['new', 'review', 'hold', 'escalated', 'suspicious', 'more'];
  const FL = { id_used_by_other_account: 'رقم الهوية مستخدم في حساب آخر', cr_used_by_other_account: 'السجل مستخدم في حساب آخر', image_reused_by_other_account: 'نفس الصورة مرفوعة من حساب آخر', selfie_looks_like_document_photo: 'صورة الوجه تشبه صورة المستند', typed_number_differs_from_photo: 'الرقم المكتوب يختلف عن المقروء من الصورة', typed_name_differs_from_photo: 'الاسم المكتوب يختلف عن المقروء من الصورة', expires_soon: 'الوثيقة تنتهي خلال 30 يوم', no_identity_request: 'ما قدّم توثيق هوية', registry_check_failed: 'فحص السجل الرسمي فشل', not_listed_as_owner_or_manager: 'ما هو مسجّل مالكًا أو مديرًا', trade_name_differs_from_registry: 'الاسم التجاري يختلف عن السجل' };
  const flagT = f => FL[f] || (/^edited_with_/.test(f) ? 'في الصورة أثر برنامج تعديل: ' + f.slice(12) : f);
  const PRV = { not_configured: ['غير مربوط', ''], passed: ['ناجح من المصدر الرسمي', 'g'], failed: ['فشل', 'r1'], error: ['خطأ في الاتصال', 'w1'] };
  const krow = k => `<button class="li" data-ak="${esc(k.id)}">${IL(k.level == 'id' ? 'id-card' : 'building-2', 26)}<span class="m"><b>${esc(k.name)}${k.crName ? ' · ' + esc(k.crName) : ''}</b><small class="mu">${esc(k.docType)} · <span dir="ltr">${esc(k.email || '')}</span> · ${hm(k.at)}</small>${k.flags?.length ? `<small style="display:block;color:light-dark(#9b1c2c,#ff98a2)">${esc(flagT(k.flags[0]))}${k.flags.length > 1 ? ' +' + (k.flags.length - 1) : ''}</small>` : ''}</span><span style="text-align:end">${sb(k.status, ST)}${k.risk ? `<small class="mu" style="display:block">مؤشر المخاطر ${k.risk}</small>` : ''}</span></button>`;
  AV['a-kyc'] = () => {
    if (!TQ.kyc) { if (!TQ.err.kyc) reload.kyc(); return top1('مركز التحقق والتوثيق') + waitP('kyc'); }
    const c = TQ.kyc.counts || {}, q = TQ.kq.trim().toLowerCase();
    const rows = TQ.kyc.rows.filter(k => TQ.kf == 'all' || (TQ.kf == 'open' ? OPENS.includes(k.status) : k.status == TQ.kf)).filter(k => !q || [k.name, k.email, k.slug, k.crName, k.idLast4].join(' ').toLowerCase().includes(q));
    return top1('مركز التحقق والتوثيق', 'طلبات توثيق الهوية والمنشآت. القرار بشري، والفحوص الآلية مساعدة فقط.') +
      `<div class="stt" style="margin-bottom:16px">${[['جديدة', c.new || 0], ['قيد المراجعة', c.review || 0], ['مشبوهة', c.suspicious || 0], ['مقبولة', c.approved || 0]].map(x => `<div class="pan" style="margin:0"><small class="mu">${x[0]}</small><b style="display:block;font-size:26px">${x[1]}</b></div>`).join('')}</div>
      <div class="pan"><div class="seg" style="flex-wrap:wrap;margin-bottom:10px">${KF.map(f => `<button data-kf="${f[0]}" aria-pressed="${TQ.kf == f[0]}">${f[1]}${f[0] != 'all' && f[0] != 'open' && c[f[0]] ? ' ' + c[f[0]] : ''}</button>`).join('')}</div>
      <input id="kq" type="search" placeholder="ابحث بالاسم أو البريد أو المتجر أو آخر 4 أرقام" value="${esc(TQ.kq)}" style="margin-bottom:6px">
      ${rows.map(krow).join('') || '<p class="mu" style="padding:14px 0">ما فيه طلبات هنا.</p>'}</div>
      <p class="mu" style="font-size:14px">المستندات تنحذف تلقائيًا بعد ${TQ.kyc.retention?.approved || 365} يوم من القبول و${TQ.kyc.retention?.rejected || 90} يوم من الرفض.</p>`;
  };
  AW['a-kyc'] = () => {
    $$('[data-kf]').forEach(b => b.onclick = () => { TQ.kf = b.dataset.kf; adm('a-kyc'); });
    const q = $('#kq'); if (q) q.oninput = () => { TQ.kq = q.value; clearTimeout(q._t); q._t = setTimeout(() => { adm('a-kyc'); const n = $('#kq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); };
    $$('[data-ak]').forEach(b => b.onclick = () => kycD(b.dataset.ak));
  };
  const CLI = { id: [['doc_clear', 'صورة الهوية واضحة وأصلية وما فيها أثر تعديل'], ['name_match', 'الاسم المكتوب يطابق الهوية'], ['number_match', 'رقم الهوية يطابق الصورة'], ['expiry_ok', 'الهوية سارية'], ['face_match', 'صورة الوجه لنفس الشخص في الهوية']], biz: [['doc_clear', 'الوثيقة واضحة وأصلية'], ['name_match', 'الاسم التجاري يطابق الوثيقة'], ['number_match', 'رقم الوثيقة يطابق الصورة'], ['expiry_ok', 'الوثيقة سارية والسجل قائم'], ['rep_ok', 'صفة مقدّم الطلب ثابتة (مالك، مدير، أو تفويض مرفق)']] };
  const PART = { front: 'الوجه الأمامي للهوية', back: 'الوجه الخلفي', selfie: 'صورة الوجه', cr: 'الوثيقة', extra: 'تفويض / مرفق' };
  const REP = { owner: 'مالك', manager: 'مدير', agent: 'مفوّض' };
  async function kycD(id, full) {
    open('<p class="mu" style="padding:18px 0">نجيب الطلب…</p>', 'kyc');
    let r; try { r = await wapi('st.kyc.get', { id, full: !!full }); } catch (x) { return open(`<h2>تعذّر فتح الطلب</h2><p class="mu">${esc(x.message)}</p><div class="row"><button class="bt dl" data-x>إغلاق</button></div>`); }
    const k = r.kyc, ch = k.checks || {}, pv = k.provider || {}, cl = CLI[k.level] || CLI.id;
    const pvRow = (n, x) => x ? `<div class="li">${IL('landmark', 22)}<span class="m"><b>${n}</b><small class="mu">${esc(x.detail || '')}</small></span>${sb(x.status, PRV)}</div>` : '';
    const docs = r.docs.map(d => `<div class="kdoc" style="margin:8px 0"><div class="hdr" style="margin-bottom:6px"><b>${PART[d.part] || d.part}</b><small class="mu">${d.w}×${d.h}${d.sharp != null ? ' · حدة ' + d.sharp : ''}</small></div>${d.purged ? '<p class="mu">انحذف الملف بعد انتهاء مدة الاحتفاظ.</p>' : `<div class="kimg" data-kd="${esc(d.id)}" style="position:relative;min-height:120px;border-radius:14px;overflow:hidden;background:rgba(127,127,127,.15);display:grid;place-items:center"><button type="button" class="bt dl" data-kv="${esc(d.id)}">${IL('eye', 18)}عرض المستند</button></div><div class="row" style="margin-top:6px"><button type="button" class="lk" data-kdl="${esc(d.id)}">تحميل (يُسجَّل)</button></div>`}</div>`).join('');
    open(`<h2>${esc(k.name)}</h2><p class="mu">${esc(k.docType)} · ${sb(k.status, ST)} · طلب ${hm(k.at)}</p>
      ${kv([['البريد', `<span dir="ltr">${esc(k.email || '—')}</span>`], ['المتجر', `<span dir="ltr">${esc(k.slug)}</span>`], ['مستوى الثقة الحالي', esc(r.trust.label)], [k.level == 'id' ? 'رقم الهوية' : 'رقم الوثيقة', k.idNumber || k.crNumber ? `<span dir="ltr">${esc(k.idNumber || k.crNumber)}</span>` : `<span dir="ltr">••••••${esc(k.idLast4 || k.crLast4 || '')}</span>${r.can.docs ? ' <button class="lk" id="kfull">إظهار كامل (يُسجَّل)</button>' : ''}`], ...(k.level == 'id' ? [['الاسم بالإنجليزي', esc(k.nameEn || '—')], ['تاريخ الميلاد', esc(k.dob || (r.can.docs ? '—' : 'مخفي'))], ['تاريخ انتهاء الهوية', esc(k.expiry || '—')]] : [['الاسم التجاري', esc(k.crName || '—')], ['انتهاء الوثيقة', esc(k.crExpiry || '—')], ['صفة مقدّم الطلب', REP[k.repRole] || '—']]), ['الجوال', k.phoneMask ? `<span dir="ltr">${esc(k.phoneMask)}</span>${k.phoneTrial ? ' (رمز تجريبي، غير متحقق)' : ''}` : '—'], ['مؤشر المخاطر', String(k.risk)]])}
      <h3>الفحوص الآلية</h3>
      ${ch.number ? `<div class="li">${IL('check', 20)}<span class="m"><b>صيغة الرقم صحيحة</b><small class="mu">${k.level == 'id' ? 'خانة التحقق وبداية الرقم' : 'عدد الخانات'}</small></span></div>` : ''}
      ${ch.expiry?.valid ? `<div class="li">${IL('check', 20)}<span class="m"><b>الوثيقة سارية</b><small class="mu">باقي ${ch.expiry.days} يوم</small></span></div>` : ''}
      ${ch.ocr && ch.ocr.source == 'client' ? `<div class="li">${IL('scan-face', 20)}<span class="m"><b>مقارنة القراءة الآلية من جوال البائع</b><small class="mu">الرقم: ${ch.ocr.number === true ? 'مطابق' : ch.ocr.number === false ? 'مختلف' : '—'} · الاسم: ${ch.ocr.name === true ? 'مطابق' : ch.ocr.name === false ? 'مختلف' : '—'} (من المتصفح، استرشادي)</small></span></div>` : ''}
      ${(k.flags || []).map(f => `<div class="li">${IL('shield-alert', 20)}<span class="m"><b style="color:light-dark(#9b1c2c,#ff98a2)">${esc(flagT(f))}</b></span></div>`).join('')}
      <h3 style="margin-top:10px">المصادر الرسمية</h3>${pvRow('الهوية الوطنية (يقين / نفاذ)', pv.identity)}${pvRow('الوجه الحي ومطابقته', pv.face)}${pvRow('السجل التجاري (واثق)', pv.registry)}
      ${pv.registry?.data ? kv([['الاسم في السجل', esc(pv.registry.data.name || '—')], ['حالة السجل', esc(pv.registry.data.status || '—')], ['مسجّل مالكًا أو مديرًا', pv.registry.data.representative === true ? 'نعم' : pv.registry.data.representative === false ? 'لا' : 'غير معروف']]) : ''}
      <h3 style="margin-top:10px">المستندات</h3>${r.docsHidden ? '<p class="mu">صلاحيتك ما تسمح بمشاهدة المستندات.</p>' : docs}
      ${r.others.length ? `<h3>طلبات سابقة لنفس الحساب</h3>${r.others.map(o => `<div class="li"><span class="m"><b>${esc(o.docType)}</b><small class="mu">${hm(o.at)}${o.reason ? ' · ' + esc(o.reason) : ''}</small></span>${sb(o.status, ST)}</div>`).join('')}` : ''}
      ${r.history.length ? `<h3>سجل الطلب</h3>${r.history.map(h => `<div class="li"><span class="m"><b>${esc(h.action.replace('kyc.', ''))}</b><small class="mu">${esc(h.actor)} · ${hm(h.at)}</small></span></div>`).join('')}` : ''}
      ${r.can.decide && ['new', 'review', 'hold', 'escalated', 'suspicious'].includes(k.status) ? `<form id="kdf" novalidate style="margin-top:12px"><h3>القرار</h3>
        <fieldset style="border:0;padding:0;margin:0">${cl.map(c => `<label class="tg"><span>${c[1]}</span><input type="checkbox" name="ck" value="${c[0]}"></label>`).join('')}</fieldset>
        <label for="kr">السبب أو الملاحظة (إلزامي للرفض والاستكمال والتعليق والتصعيد، ويوصل للبائع في الرفض والاستكمال)</label><textarea id="kr" rows="3" maxlength="500"></textarea>${errBox('kde')}
        <div class="row" style="flex-wrap:wrap"><button type="button" class="bt bl" data-kx="approve">اعتماد التوثيق</button><button type="button" class="bt rd" data-kx="reject">رفض الطلب</button><button type="button" class="bt dl" data-kx="more">طلب مستندات إضافية</button><button type="button" class="bt dl" data-kx="hold">تعليق الطلب</button>${k.status != 'escalated' ? '<button type="button" class="bt dl" data-kx="escalate">تصعيد للمراجعة المتخصصة</button>' : ''}${k.status != 'suspicious' ? '<button type="button" class="bt dl" data-kx="suspicious">تعليم كمشبوه</button>' : ''}</div></form>` : ''}
      ${r.can.trust && ['id', 'biz', 'id_biz', 'suspended'].includes(r.trust.level) ? `<div class="row" style="margin-top:10px">${r.trust.level == 'suspended' ? '<button class="bt bl" data-ts="active">إعادة تفعيل التوثيق</button>' : '<button class="bt dl" data-ts="suspended">إيقاف التوثيق مؤقتًا</button>'}<button class="bt rd" data-ts="revoked">إلغاء التوثيق</button></div>` : ''}
      <div class="row"><button class="bt dl" data-x>إغلاق</button></div>`, 'kyc');
    const fb = $('#kfull'); if (fb) fb.onclick = () => kycD(id, true);
    const show = async (did, dl) => {
      try {
        const x = await wapi('st.kyc.doc', { doc: did, dl: !!dl });
        const bin = atob(x.b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([arr], { type: x.mime }));
        if (dl) { const a = document.createElement('a'); a.href = url; a.download = 'zaboon-kyc-' + x.part + (x.mime == 'application/pdf' ? '.pdf' : '.jpg'); a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); return; }
        const box = $(`[data-kd="${did}"]`); if (!box) return;
        box.innerHTML = (x.mime == 'application/pdf' ? `<a class="bt dl" href="${url}" target="_blank" rel="noopener">فتح ملف PDF</a>` : `<img src="${url}" alt="${esc(PART[x.part] || 'مستند')}" style="width:100%;display:block">`) + `<span aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;color:rgba(255,255,255,.35);font-size:15px;transform:rotate(-24deg);text-shadow:0 0 2px rgba(0,0,0,.6)">${esc(x.by)} · ${new Date().toLocaleString('ar-SA-u-nu-latn')}</span>`;
        D.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
      } catch (e) { toast(e.message); }
    };
    $$('[data-kv]').forEach(b => b.onclick = () => show(b.dataset.kv));
    $$('[data-kdl]').forEach(b => b.onclick = () => show(b.dataset.kdl, 1));
    $$('[data-kx]').forEach(b => b.onclick = async () => {
      const a = b.dataset.kx, reason = $('#kr').value.trim(), checklist = $$('[name="ck"]').filter(x => x.checked).map(x => x.value);
      if (a != 'approve' && reason.length < 5) return fail('kde', 'اكتب السبب بوضوح.');
      if (a == 'approve' && checklist.length < cl.length) return fail('kde', 'أكمل قائمة المراجعة كاملة قبل الاعتماد.');
      const done = busy(b);
      try { const o = await wapi('st.kyc.act', { id, a, reason, checklist }); toast('صار الطلب: ' + o.label); TQ.kyc = null; reload.kyc(); kycD(id); }
      catch (x) { fail('kde', x.message); done(); }
    });
    $$('[data-ts]').forEach(b => b.onclick = () => {
      const st = b.dataset.ts, T = { active: 'إعادة تفعيل التوثيق', suspended: 'إيقاف التوثيق مؤقتًا', revoked: 'إلغاء التوثيق' }[st];
      open(`<form id="tsf" novalidate><h2>${T}</h2><p class="mu">${st == 'revoked' ? 'يلغي التوثيق ويوقف البيع، ويحتاج البائع طلب توثيق جديد.' : st == 'suspended' ? 'يوقف البيع مؤقتًا لين تعيد التفعيل.' : 'يرجع المتجر لمستوى توثيقه السابق.'}</p><label for="tsr">السبب</label><textarea id="tsr" rows="3" maxlength="300"></textarea>${errBox('tse')}<div class="row"><button class="bt ${st == 'active' ? 'bl' : 'rd'}">${T}</button><button type="button" class="bt dl" id="tsb">رجوع</button></div></form>`);
      $('#tsb').onclick = () => kycD(id);
      $('#tsf').onsubmit = async e => { e.preventDefault(); const done = busy($('#tsf button')); try { const o = await wapi('st.trust', { uid: k.uid, slug: k.slug, state: st, reason: $('#tsr').value }); toast('المستوى الآن: ' + o.label); kycD(id); } catch (x) { fail('tse', x.message); done(); } };
    });
  }

  /* --- مركز الأمان --- */
  let SF = 'all';
  AV['a-secc'] = () => {
    if (!TQ.sec) { if (!TQ.err.sec) reload.sec(); return top1('مركز الأمان') + waitP('sec'); }
    const s = TQ.sec, E = window.EVAR || {};
    const evs = s.events.filter(e => SF == 'all' || (SF == 'high' ? e.level >= 2 : SF == 'open' ? !e.reviewed && e.level >= 2 : e.kind.startsWith(SF)));
    return top1('مركز الأمان', 'نشاط آخر 30 يوم. مؤشر المخاطر يساعدك تختار وش تراجع، وما يتخذ أي قرار آلي.') +
      `<div class="cols"><div>
      <div class="pan"><h2>حسابات تحتاج نظرة</h2>${s.risky.map(u => `<div class="li"><span class="lo">${u.score}</span><span class="m"><b dir="ltr" style="text-align:start;display:block">${esc(u.email || u.uid)}</b><small class="mu">${Object.entries(u.signals).map(([k, n]) => esc(E[k] || k) + ' ×' + n).join(' · ')} · ${u.devices} أجهزة · ${u.twoFa ? 'تحقق بخطوتين مفعّل' : 'بدون تحقق بخطوتين'}</small></span></div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه حسابات بإشارات متعددة.</p>'}</div>
      <div class="pan"><h2>محاولات تلاعب بالتوثيق</h2>${s.kyc.map(krow).join('') || '<p class="mu" style="padding:10px 0">ما فيه.</p>'}</div>
      <div class="pan"><h2>عمليات مالية غير معتادة</h2>${s.withdrawals.map(w => `<div class="li">${IL('landmark', 22)}<span class="m"><b>${sar(w.amount / 100)} · <span dir="ltr">${esc(w.email || '')}</span></b><small class="mu">${(w.flags || []).map(f => esc(WFL[f] || f)).join(' · ')}</small></span>${sb(w.status, WST1)}</div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه.</p>'}</div>
      <div class="pan"><h2>تغييرات الحسابات البنكية</h2>${s.banks.map(b => `<div class="li">${IL('landmark', 22)}<span class="m"><b dir="ltr" style="display:block;text-align:start">${esc(b.email || '')}</b><small class="mu">${esc(b.bank)} · ••${esc(b.last4)} · ${b.changes} تغيير · ${hm(b.at)}${b.nameMatch ? '' : ' · الاسم ما يطابق الهوية'}</small></span></div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه.</p>'}</div>
      </div><div>
      <div class="pan"><div class="hdr"><h2>التنبيهات والأحداث</h2></div><div class="seg" style="flex-wrap:wrap;margin-bottom:8px">${[['all', 'الكل'], ['open', 'تحتاج مراجعة'], ['high', 'مهمة'], ['login', 'الدخول'], ['new_device', 'أجهزة جديدة'], ['bank', 'البنك'], ['kyc', 'التوثيق']].map(f => `<button data-sf="${f[0]}" aria-pressed="${SF == f[0]}">${f[1]}</button>`).join('')}</div>
      ${evs.slice(0, 150).map(e => `<div class="li">${IL(e.level > 1 ? 'shield-alert' : 'shield-check', 22)}<span class="m"><b>${esc(E[e.kind] || e.kind)}</b><small class="mu"><span dir="ltr">${esc(e.email || '—')}</span> · ${hm(e.at)}${e.ua ? ' · ' + esc(uaName(e.ua)) : ''}${e.note ? ' · مراجعة: ' + esc(e.note) : ''}</small></span>${e.level > 1 && !e.reviewed && s.can.review ? `<button class="bt dl" data-sr="${esc(e.id)}">مراجعة</button>` : e.reviewed ? '<span class="sb g">تمت المراجعة</span>' : ''}</div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه أحداث.</p>'}</div>
      </div></div>`;
  };
  const WFL = { balance_not_verified_by_server: 'الرصيد ما تأكد من الخادم', new_device_last_24h: 'دخول من جهاز جديد خلال 24 ساعة', bank_changed_last_7d: 'الحساب البنكي تغيّر خلال 7 أيام', bank_name_differs_from_identity: 'اسم الحساب البنكي ما يطابق الهوية', large_amount: 'مبلغ كبير' };
  AW['a-secc'] = () => {
    $$('[data-sf]').forEach(b => b.onclick = () => { SF = b.dataset.sf; adm('a-secc'); });
    $$('[data-ak]').forEach(b => b.onclick = () => kycD(b.dataset.ak));
    $$('[data-sr]').forEach(b => b.onclick = () => { open(`<form id="srf" novalidate><h2>مراجعة الحدث</h2><label for="srn">وش سويت؟</label><textarea id="srn" rows="3" maxlength="300" placeholder="مثال: تواصلت مع البائع وأكد إنه هو"></textarea>${errBox('sre')}<div class="row"><button class="bt bl">حفظ</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`); $('#srf').onsubmit = async e => { e.preventDefault(); const done = busy($('#srf .bt.bl')); try { await wapi('st.sec.review', { id: b.dataset.sr, note: $('#srn').value }); D.close(); toast('سجّلنا المراجعة'); reload.sec(); } catch (x) { fail('sre', x.message); done(); } }; });
  };

  /* --- السحوبات والحسابات البنكية --- */
  let MF = 'review';
  AV['a-money'] = () => {
    if (!TQ.money) { if (!TQ.err.money) reload.money(); return top1('السحوبات والحسابات البنكية') + waitP('money'); }
    const m = TQ.money, ws = m.withdrawals.filter(w => MF == 'all' || w.status == MF);
    return top1('السحوبات والحسابات البنكية', 'كل تحويل يدوي يحتاج اعتمادًا ثم رقم مرجع التحويل، وكل خطوة مسجّلة.') +
      `<div class="pan abn"><b>بوابة الدفع غير مربوطة</b><p class="mu">ما فيه مبالغ مستلمة فعليًا في زَبون للحين، فالرصيد اللي يطلبه البائع غير متحقق منه. لا تحوّل أي مبلغ قبل مطابقته مع كشف بوابة الدفع.</p></div>
      <div class="cols"><div><div class="pan"><div class="seg" style="flex-wrap:wrap;margin-bottom:8px">${[['review', 'قيد المراجعة'], ['approved', 'معتمدة'], ['paid', 'محوّلة'], ['rejected', 'مرفوضة'], ['all', 'الكل']].map(f => `<button data-mf="${f[0]}" aria-pressed="${MF == f[0]}">${f[1]}</button>`).join('')}</div>
      ${ws.map(w => `<div class="li" style="flex-wrap:wrap">${IL('landmark', 24)}<span class="m"><b>${sar(w.amount / 100)} · <span dir="ltr">${esc(w.email || '')}</span></b><small class="mu">${esc(w.slug)} · ••${esc(w.last4)} · ${hm(w.at)}${w.reference ? ' · مرجع ' + esc(w.reference) : ''}${w.reason ? ' · ' + esc(w.reason) : ''}</small>${(w.flags || []).length ? `<small style="display:block;color:light-dark(#7a4b00,#ffd27a)">${w.flags.map(f => esc(WFL[f] || f)).join(' · ')}</small>` : ''}</span>${sb(w.status, WST1)}${m.can.decide && w.status == 'review' ? `<button class="bt bl" data-mx="approve,${esc(w.id)}">اعتماد</button><button class="bt rd" data-mx="reject,${esc(w.id)}">رفض</button>` : ''}${m.can.decide && w.status == 'approved' ? `<button class="bt bl" data-mx="paid,${esc(w.id)}">تم التحويل</button><button class="bt dl" data-mx="cancel,${esc(w.id)}">إلغاء</button>` : ''}</div>`).join('') || '<p class="mu" style="padding:12px 0">ما فيه طلبات.</p>'}</div></div>
      <div><div class="pan"><h2>الحسابات البنكية</h2>${m.banks.map(b => `<div class="li">${IL('landmark', 22)}<span class="m"><b>${esc(b.holder)}</b><small class="mu"><span dir="ltr">${esc(b.email || '')}</span> · ${esc(b.bank)} · ••${esc(b.last4)} · ${b.nameMatch ? 'الاسم يطابق الهوية' : 'الاسم ما يطابق الهوية'} · الملكية ${b.ownership == 'verified' ? 'متحقق منها' : 'غير متحقق منها رسميًا'}</small></span></div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه حسابات.</p>'}</div>
      <div class="pan"><h2>السجل المالي</h2><p class="mu">سجل ما يتعدّل ولا ينحذف.</p>${m.log.slice(0, 40).map(l => `<div class="li"><span class="m"><b>${esc(l.action.replace('money.', ''))}</b><small class="mu">${esc(l.actor)} · ${hm(l.at)}${l.data?.amount ? ' · ' + sar(l.data.amount / 100) : ''}</small></span></div>`).join('')}</div></div></div>`;
  };
  AW['a-money'] = () => {
    $$('[data-mf]').forEach(b => b.onclick = () => { MF = b.dataset.mf; adm('a-money'); });
    $$('[data-mx]').forEach(b => b.onclick = () => {
      const [a, id] = b.dataset.mx.split(','), T = { approve: 'اعتماد طلب السحب', reject: 'رفض طلب السحب', paid: 'تسجيل التحويل', cancel: 'إلغاء السحب المعتمد' }[a];
      open(`<form id="mxf" novalidate><h2>${T}</h2>${a == 'paid' ? '<p class="mu">سجّل رقم مرجع التحويل البنكي بعد ما تحوّل المبلغ فعليًا.</p><label for="mxr">رقم مرجع التحويل</label><input id="mxr" dir="ltr" maxlength="80">' : a == 'approve' ? '<p class="mu">الاعتماد ما يحوّل فلوس. بعد التحويل اليدوي سجّل رقم المرجع.</p>' : '<label for="mxr">السبب (يوصل للبائع)</label><textarea id="mxr" rows="3" maxlength="300"></textarea>'}${errBox('mxe')}<div class="row"><button class="bt ${a == 'reject' || a == 'cancel' ? 'rd' : 'bl'}">${T}</button><button type="button" class="bt dl" data-x>تراجع</button></div></form>`);
      $('#mxf').onsubmit = async e => { e.preventDefault(); const v = $('#mxr')?.value || '', done = busy($('#mxf button')); try { await wapi('st.money.act', { id, a, reason: v, reference: v }); D.close(); toast({ approve: 'اعتمدنا الطلب. بعد التحويل سجّل رقم المرجع.', paid: 'سجّلنا التحويل', reject: 'رفضنا الطلب', cancel: 'ألغينا السحب' }[a]); if (a == 'approve') MF = 'approved'; reload.money(); } catch (x) { fail('mxe', x.message); done(); } };
    });
  };

  /* --- الموظفون والصلاحيات --- */
  const RR = { admin: 'مدير النظام', verify: 'مسؤول التوثيق', finance: 'مسؤول المدفوعات', support: 'مسؤول الدعم', review: 'مسؤول المراجعة' };
  const RD = { verify: 'يراجع طلبات التوثيق ويشوف المستندات ويقرر', finance: 'يعتمد السحوبات ويشوف الحسابات البنكية', support: 'يشوف المستخدمين وحالة التوثيق بدون مستندات', review: 'مركز الأمان وسجل التدقيق والطلبات المصعّدة وإيقاف المتاجر' };
  AV['a-staff'] = () => {
    if (!TQ.staff) { if (!TQ.err.staff) reload.staff(); return top1('الموظفون والصلاحيات') + waitP('staff'); }
    const st = TQ.staff.users.filter(u => u.staff);
    return top1('الموظفون والصلاحيات', 'كل موظف يشوف فقط اللي يحتاجه لشغله.', '<button class="bt bl" id="sadd">' + I('plus') + 'إضافة موظف</button>') +
      `<div class="pan">${st.map(u => `<div class="li"><span class="lo">${esc((u.name || u.email)[0].toUpperCase())}</span><span class="m"><b dir="ltr" style="display:block;text-align:start">${esc(u.email)}</b><small class="mu">${RR[u.staff]}${u.staff != 'admin' ? ' · ' + RD[u.staff] : ''}</small></span>${u.staff != 'admin' ? `<button class="bt dl" data-se="${esc(u.email)}">تعديل</button>` : '<span class="sb b1">مدير</span>'}</div>`).join('')}</div>
      <div class="pan"><h2>الصلاحيات</h2>${Object.entries(RD).map(([k, d]) => `<div class="li"><span class="m"><b>${RR[k]}</b><small class="mu">${d}</small></span></div>`).join('')}<p class="mu" style="font-size:14px">مشاهدة المستندات وأرقام الهوية الكاملة لمسؤول التوثيق ومدير النظام فقط، وكل مشاهدة أو تحميل يتسجّل في سجل التدقيق.</p></div>`;
  };
  AW['a-staff'] = () => {
    const form = (email = '', role = 'verify') => {
      open(`<form id="stf" novalidate><h2>${email ? 'تعديل صلاحية موظف' : 'إضافة موظف'}</h2><p class="mu">الموظف لازم يكون عنده حساب في زَبون.</p><label for="ste">البريد</label><input id="ste" type="email" dir="ltr" value="${esc(email)}" ${email ? 'readonly' : ''}><label for="str">الصلاحية</label><select id="str">${Object.entries(RD).map(([k]) => `<option value="${k}" ${k == role ? 'selected' : ''}>${RR[k]}</option>`).join('')}${email ? '<option value="none">إزالة من الفريق</option>' : ''}</select>${errBox('ste2')}<div class="row"><button class="bt bl">حفظ</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`);
      $('#stf').onsubmit = async e => { e.preventDefault(); const done = busy($('#stf .bt.bl')); try { await wapi('st.staff', { email: $('#ste').value.trim(), role: $('#str').value }); D.close(); toast('حفظنا الصلاحية'); reload.staff(); } catch (x) { fail('ste2', x.message); done(); } };
    };
    const a = $('#sadd'); if (a) a.onclick = () => form();
    $$('[data-se]').forEach(b => b.onclick = () => { const u = TQ.staff.users.find(x => x.email == b.dataset.se); form(u.email, u.staff); });
  };

  /* --- سجل التدقيق --- */
  const ACT = { 'kyc.submit': 'تقديم طلب توثيق', 'kyc.open': 'فتح طلب للمراجعة', 'kyc.doc_view': 'مشاهدة مستند', 'kyc.doc_download': 'تحميل مستند', 'kyc.doc_denied': 'محاولة مشاهدة مستند بدون صلاحية', 'kyc.view_number': 'إظهار الرقم الكامل', 'kyc.approve': 'اعتماد توثيق', 'kyc.reject': 'رفض توثيق', 'kyc.more': 'طلب استكمال', 'kyc.hold': 'تعليق طلب', 'kyc.escalate': 'تصعيد طلب', 'kyc.suspicious': 'تعليم طلب كمشبوه', 'kyc.purge': 'حذف مستندات بعد مدة الاحتفاظ', 'trust.suspended': 'إيقاف توثيق مؤقت', 'trust.revoked': 'إلغاء توثيق', 'trust.active': 'إعادة تفعيل توثيق', 'staff.grant': 'منح صلاحية', 'staff.remove': 'إزالة صلاحية', 'sec.review': 'مراجعة حدث أمني', 'money.bank_add': 'إضافة حساب بنكي', 'money.bank_change': 'تغيير حساب بنكي', 'money.withdraw_request': 'طلب سحب', 'money.withdraw_approve': 'اعتماد سحب', 'money.withdraw_reject': 'رفض سحب', 'money.withdraw_paid': 'تسجيل تحويل', 'money.withdraw_cancel': 'إلغاء سحب', 'account.signup': 'إنشاء حساب', 'account.password': 'تغيير كلمة المرور', 'account.password_reset': 'تعيين كلمة مرور بالاستعادة', 'account.2fa_on': 'تفعيل التحقق بخطوتين', 'account.2fa_off': 'إيقاف التحقق بخطوتين', 'log.verify': 'فحص سلامة السجل', 'cfg.retention': 'تغيير مدة الاحتفاظ بالمستندات' };
  AV['a-audit'] = () => {
    if (!TQ.log) { if (!TQ.err.log) reload.log(); return top1('سجل التدقيق') + waitP('log'); }
    return top1('سجل التدقيق', 'من سوّى إيش ومتى والنتيجة. السجل ما يتعدّل ولا ينحذف، حتى من قاعدة البيانات.', '<button class="bt dl" id="lv">' + IL('shield-check', 18) + 'فحص سلامة السجل</button>') +
      `<div class="pan"><input id="lq" type="search" placeholder="ابحث بالإجراء أو البريد" value="${esc(TQ.lq)}">
      ${TQ.log.rows.map(l => `<div class="li"><span class="m"><b>${esc(ACT[l.action] || l.action)}${l.result != 'ok' ? ` <span class="sb r1">${esc(l.result)}</span>` : ''}</b><small class="mu"><span dir="ltr">${esc(l.actor)}</span>${l.role ? ' · ' + esc(RR[l.role] || l.role) : ''} · ${hm(l.at)}${l.target ? ' · <span dir="ltr">' + esc(l.target) + '</span>' : ''}</small></span><small class="mu" dir="ltr" title="البصمة">#${l.seq}</small></div>`).join('') || '<p class="mu" style="padding:10px 0">ما فيه سجلات.</p>'}
      ${TQ.log.rows.length == 100 ? '<div class="row"><button class="bt dl" id="lmore">أقدم</button></div>' : ''}</div>
      ${R.role == 'ADMIN' ? `<div class="pan"><h2>مدة الاحتفاظ بمستندات التوثيق</h2><p class="mu">بعدها تنحذف صور المستندات تلقائيًا، ويبقى القرار وسجله. راجع المدة مع مستشار قانوني حسب نظام حماية البيانات الشخصية.</p><div class="g2"><span><label for="ra">بعد القبول (يوم)</label><input id="ra" dir="ltr" inputmode="numeric" value="${TQ.kyc?.retention?.approved || 365}"></span><span><label for="rj">بعد الرفض (يوم)</label><input id="rj" dir="ltr" inputmode="numeric" value="${TQ.kyc?.retention?.rejected || 90}"></span></div><div class="row"><button class="bt bl" id="rsv">حفظ</button></div></div>` : ''}`;
  };
  AW['a-audit'] = () => {
    const q = $('#lq'); if (q) q.onkeydown = e => { if (e.key == 'Enter') { TQ.lq = q.value.trim(); TQ.log = null; reload.log(); } };
    const v = $('#lv'); if (v) v.onclick = async () => { const done = busy(v, 'نفحص…'); try { const r = await wapi('st.log.verify'); open(r.ok ? `<h2>السجل سليم</h2><p class="mu">فحصنا ${r.n} سجل، وكل بصمة تطابق اللي قبلها. ما فيه تعديل ولا حذف.</p><div class="row"><button class="bt dl" data-x>تمام</button></div>` : `<h2>السلسلة مكسورة</h2><p class="mu">السجل رقم ${r.brokenAt} ما يطابق البصمة. هذا يعني تعديلًا مباشرًا على قاعدة البيانات. صوّر هذي الرسالة وراجع الوصول للقاعدة فورًا.</p><div class="row"><button class="bt dl" data-x>إغلاق</button></div>`); } catch (x) { toast(x.message); } done(); };
    const mo = $('#lmore'); if (mo) mo.onclick = async () => { const last = TQ.log.rows[TQ.log.rows.length - 1]; try { const r = await wapi('st.log', { before: last.seq, q: TQ.lq }); TQ.log.rows.push(...r.rows); adm('a-audit'); } catch (x) { toast(x.message); } };
    const sv = $('#rsv'); if (sv) sv.onclick = async () => { try { await wapi('st.cfg', { approved: +$('#ra').value, rejected: +$('#rj').value }); toast('حفظنا المدة'); TQ.kyc = null; } catch (x) { toast(x.message); } };
  };
}
if (typeof route == 'function' && (window.ZADM || /^#(verify|me|pay|payouts)$/.test(location.hash))) route();
}
