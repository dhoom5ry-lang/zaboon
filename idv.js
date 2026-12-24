/* ---------- ID verification: camera + on-device reading + Nafath step ----------
   The ID photo is read inside the visitor's browser (Tesseract.js, files in a/ocr/).
   Nothing is uploaded. The photo and the full ID number are dropped once the owner
   confirms; only the name and the last 4 digits are kept, to show on the page.
   Nafath is not connected yet: its step is shown as pending activation, with no
   fake number. */
{
const IDV = {};
window.IDV = IDV;

Object.assign(LU, {
  'id-card': '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  'image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'hash': '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
  'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>'
});

const SADOCS = { 'الهوية الوطنية': '1', 'الإقامة': '2' };   // first digit of the number
const ar = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const abs = p => new URL(p, location.href).href;

// Saudi ID / Iqama numbers end with a Luhn check digit
const luhn = n => {
  if (!/^\d{10}$/.test(n)) return false;
  let s = 0;
  for (let i = 0; i < 10; i++) {
    let d = +n[i];
    if (i % 2 == 0) { d *= 2; if (d > 9) d -= 9; }
    s += d;
  }
  return s % 10 == 0;
};

let stream = null, worker = null, cv = null;

const stopCam = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
const wipe = () => {
  stopCam();
  if (cv) { cv.width = cv.height = 0; cv = null; }
  if (worker) { worker.terminate().catch(() => {}); worker = null; }
};
// closing the dialog any way drops the camera and the photo
document.addEventListener('close', e => { if (e.target && e.target.id == 'dlg' && D.dataset.k == 'idv') wipe(); }, true);

const loadScript = src => new Promise((ok, no) => {
  if (window.Tesseract) return ok();
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => no(new Error('load'));
  document.head.appendChild(s);
});

/* ---- reading the card ---- */
const STOP = /(المملكة|العربية|السعودية|وزارة|الداخلية|بطاقة|الهوية|الوطنية|رقم|تاريخ|الميلاد|الانتهاء|الإنتهاء|الاصدار|الإصدار|مكان|الأحوال|الاحوال|المدنية|توقيع|حامل|النسخة|إقامة|اقامة|المهنة|الديانة|الجنسية|صاحب)/;
const ENSTOP = /\b(KINGDOM|SAUDI|ARABIA|MINISTRY|INTERIOR|IDENTITY|NATIONAL|CARD|ID|NO|DATE|BIRTH|EXPIRY|ISSUE|RESIDENT|PERMIT|NAME)\b/;

const parse = (raw, lead) => {
  const t = ar(raw);
  const lines = t.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const out = { ar: '', en: '', no: '', dob: '', exp: '' };

  // ID number: join digits split by spaces, then pick a 10-digit run that passes the check
  const joined = t.replace(/(\d)[ \t]+(?=\d)/g, '$1');
  const runs = joined.match(/\d{10}/g) || [];
  out.no = runs.find(n => n[0] == lead && luhn(n)) || runs.find(n => n[0] == lead) || '';

  // dates: earliest = birth, latest = expiry
  const ds = [...t.matchAll(/(\d{1,4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,4})/g)].map(m => {
    let [y, mo, d] = [m[1], m[2], m[3]];
    if (y.length < 4 && d.length == 4) [y, d] = [d, y];
    return { y: +y, mo: +mo, d: +d, s: `${y}/${String(mo).padStart(2, '0')}/${String(d).padStart(2, '0')}` };
  }).filter(x => x.y > 1300 && x.mo >= 1 && x.mo <= 12 && x.d >= 1 && x.d <= 31);
  const key = x => (x.y < 1600 ? x.y * 0.97 + 622 : x.y) * 400 + x.mo * 32 + x.d; // rough Hijri→Gregorian for ordering
  ds.sort((a, b) => key(a) - key(b));
  if (ds.length) { out.dob = ds[0].s; if (ds.length > 1) out.exp = ds[ds.length - 1].s; }

  // English name: longest line of 2+ capitalised Latin words that isn't a card label
  const en = lines.map(l => l.replace(/[^A-Za-z \-']/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(l => l.split(' ').length >= 2 && l.length >= 6 && !ENSTOP.test(l.toUpperCase()));
  out.en = en.sort((a, b) => b.length - a.length)[0] || '';
  if (out.en) out.en = out.en.toUpperCase();

  // Arabic name: after a "الاسم" label if there is one, else the most Arabic line of 2+ words that isn't a label
  const lab = lines.find(l => /الاسم|الإسم/.test(l));
  const clean = l => l.replace(/[^\u0621-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (lab) out.ar = clean(lab.replace(/.*?(الاسم|الإسم)\s*[:：]?/, ''));
  if (!out.ar || out.ar.split(' ').length < 2) {
    const cand = lines.map(clean).filter(l => l.split(' ').length >= 2 && !STOP.test(l));
    out.ar = cand.sort((a, b) => b.length - a.length)[0] || '';
  }
  return out;
};

// grey + contrast stretch, at a size Tesseract reads well
const prep = src => {
  const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
  const sc = Math.min(2, 1800 / w0);
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * sc); c.height = Math.round(h0 * sc);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < p.length; i += 4) {
    const g = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114;
    p[i] = g; if (g < lo) lo = g; if (g > hi) hi = g;
  }
  const r = 255 / Math.max(40, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, (p[i] - lo) * r)); p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(im, 0, 0);
  return c;
};

const progress = (pc, msg) => {
  const b = $('#idv-pr'), m = $('#idv-pm');
  if (b) b.style.width = Math.round(pc * 100) + '%';
  if (m && msg) m.textContent = msg;
};

const read = async (src, lead) => {
  cv = prep(src);
  open(`<h2>نقرأ بيانات الهوية</h2><p class="mu">القراءة تصير داخل جهازك، والصورة ما تطلع منه.</p>
    <div class="idcam" style="margin-top:14px"><img id="idv-pv" alt="صورة الهوية الملتقطة"></div>
    <div class="idbar"><i id="idv-pr"></i></div><p class="mu" id="idv-pm" style="font-size:14px">نجهّز أداة القراءة…</p>`, 'idv');
  $('#idv-pv').src = cv.toDataURL('image/jpeg', .7);
  let text = '';
  try {
    await loadScript(abs('a/ocr/tesseract.min.js'));
    progress(.08, 'نحمّل أداة القراءة (أول مرة فقط)…');
    if (!worker) worker = await Tesseract.createWorker(['ara', 'eng'], 1, {
      workerPath: abs('a/ocr/worker.min.js'),
      corePath: abs('a/ocr/core/'),
      langPath: abs('a/ocr/lang'),
      workerBlobURL: false,
      gzip: true,
      logger: m => {
        if (m.status == 'recognizing text') progress(.45 + m.progress * .55, 'نقرأ النص من الصورة…');
        else if (/loading|initializ/.test(m.status)) progress(.08 + (m.progress || 0) * .37);
      }
    });
    const r = await worker.recognize(cv);
    text = r.data.text || '';
  } catch (e) {
    text = null;
  }
  const f = text ? parse(text, lead) : { ar: '', en: '', no: '', dob: '', exp: '' };
  if (cv) { cv.width = cv.height = 0; cv = null; }
  form(f, lead, text === null ? 'ما قدرنا نشغّل القراءة التلقائية على هذا الجهاز. اكتب بياناتك كما هي في الهوية.' :
    (f.no ? 'راجع كل حقل وعدّله لو فيه حرف أو رقم غلط.' : 'ما قدرنا نقرأ كل البيانات بوضوح. عدّل الحقول أو أعد التصوير بإضاءة أوضح.'));
};

/* ---- step 1: capture ---- */
IDV.start = () => {
  const v = S.ver, lead = SADOCS[v.doc];
  const live = !ONC && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  open(`<h2>تصوير ${esc(v.doc)}</h2><p class="mu">صوّر الوجه الأمامي داخل الإطار. نقرأ البيانات داخل جهازك، وما نرفع الصورة ولا نحفظها.</p>
    <div class="idcam" id="idv-cam" style="margin-top:14px">${live ? '<video id="idv-v" playsinline muted autoplay></video>' : `<span class="idph">${IL('id-card', 44)}<b>ضع الهوية على سطح داكن</b><small>بإضاءة واضحة وبدون انعكاس</small></span>`}<i class="fr" aria-hidden="true"></i></div>
    <p class="mu" id="idv-msg" style="font-size:14px;margin-top:10px">${live ? 'نشغّل الكاميرا…' : 'اضغط الزر، وبتفتح كاميرا جوالك.'}</p>
    <input type="file" id="idv-f" accept="image/*" capture="environment" hidden>
    <div class="row">${live ? `<button class="bt bl" id="idv-snap" disabled>${IL('camera', 18)}التقاط</button>` : `<button class="bt bl" id="idv-open">${IL('camera', 18)}افتح الكاميرا</button>`}
    <button class="bt dl" id="idv-pick">${IL('image', 18)}${live ? 'اختيار صورة' : 'اختيار صورة محفوظة'}</button><button class="bt dl" data-x>إلغاء</button></div>`, 'idv');

  const fi = $('#idv-f');
  const fromFile = () => {
    const file = fi.files && fi.files[0];
    if (!file) return;
    stopCam();
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); read(img, lead); };
    img.onerror = () => { URL.revokeObjectURL(url); toast('ما قدرنا نفتح الصورة، جرّب صورة ثانية'); };
    img.src = url;
  };
  fi.onchange = fromFile;
  $('#idv-pick').onclick = () => { fi.removeAttribute('capture'); fi.click(); };
  if (!live) { $('#idv-open').onclick = () => { fi.setAttribute('capture', 'environment'); fi.click(); }; return; }

  const vid = $('#idv-v');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
    .then(s => {
      stream = s; vid.srcObject = s;
      vid.onloadedmetadata = () => { $('#idv-snap').disabled = false; $('#idv-msg').textContent = 'خلّ أطراف الهوية داخل الإطار، وبعدين اضغط التقاط.'; };
    })
    .catch(() => {
      $('#idv-msg').textContent = 'ما قدرنا نفتح الكاميرا. اسمح للمتصفح بالكاميرا، أو صوّر الهوية بكاميرا الجوال واخترها من الصور.';
      const b = $('#idv-snap'); b.disabled = false; b.innerHTML = IL('camera', 18) + 'كاميرا الجوال';
      b.onclick = () => { fi.setAttribute('capture', 'environment'); fi.click(); };
    });
  $('#idv-snap').onclick = () => {
    if (!stream) return;
    // crop to the frame drawn on screen (inset 6%), as the video is shown with object-fit:cover
    const box = $('#idv-cam').getBoundingClientRect(), vw = vid.videoWidth, vh = vid.videoHeight;
    const sc = Math.max(box.width / vw, box.height / vh), sw = box.width / sc, sh = box.height / sc;
    const sx = (vw - sw) / 2 + sw * .06, sy = (vh - sh) / 2 + sh * .06;
    const c = document.createElement('canvas'); c.width = Math.round(sw * .88); c.height = Math.round(sh * .88);
    c.getContext('2d').drawImage(vid, sx, sy, sw * .88, sh * .88, 0, 0, c.width, c.height);
    stopCam();
    read(c, lead).finally(() => { c.width = c.height = 0; });
  };
};

/* ---- step 2: show what was read, owner confirms ---- */
const hijriToday = () => {
  try {
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
    const g = k => +p.find(x => x.type == k).value;
    return [g('year'), g('month'), g('day')];
  } catch (e) { return null; }
};
const expired = s => {
  const m = String(s).match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return false;
  const d = [+m[1], +m[2], +m[3]];
  const t = d[0] < 1600 ? hijriToday() : (n => [n.getFullYear(), n.getMonth() + 1, n.getDate()])(new Date());
  if (!t) return false;
  return d[0] * 400 + d[1] * 32 + d[2] < t[0] * 400 + t[1] * 32 + t[2];
};

const form = (f, lead, note) => {
  const kind = lead == '1' ? 'الهوية' : 'الإقامة';
  open(`<h2>تأكد من بياناتك</h2><p class="mu">${note}</p>
    <form id="idv-fm" novalidate>
      <label for="idv-ar">الاسم كما في ${kind}</label><input id="idv-ar" autocomplete="off" value="${esc(f.ar)}" placeholder="الاسم الرباعي">
      <label for="idv-en">الاسم بالإنجليزي</label><input id="idv-en" dir="ltr" autocomplete="off" value="${esc(f.en)}" placeholder="AS ON THE CARD">
      <label for="idv-no">رقم ${kind}</label><input id="idv-no" dir="ltr" inputmode="numeric" maxlength="10" autocomplete="off" value="${esc(f.no)}" placeholder="${lead}xxxxxxxxx">
      <div class="idg"><span><label for="idv-dob">تاريخ الميلاد</label><input id="idv-dob" dir="ltr" autocomplete="off" value="${esc(f.dob)}" placeholder="yyyy/mm/dd"></span>
      <span><label for="idv-exp">تاريخ الانتهاء</label><input id="idv-exp" dir="ltr" autocomplete="off" value="${esc(f.exp)}" placeholder="yyyy/mm/dd"></span></div>
      <p class="ckl" id="idv-err" role="alert" style="color:light-dark(#c22b3b,#ff98a2);display:none"></p>
      <div class="row"><button class="bt bl" id="idv-ok" type="submit">${IL('check', 18)}البيانات صحيحة</button><button class="bt dl" type="button" id="idv-re">${IL('camera', 18)}إعادة التصوير</button></div>
    </form>
    <p class="mu" style="font-size:13px;margin-top:14px">${IL('lock', 14)} نحتفظ فقط بالاسم وآخر 4 أرقام من ${kind}. الصورة والرقم كامل ينحذفون من جهازك بعد التأكيد.</p>`, 'idv');
  $('#idv-no').oninput = e => { e.target.value = ar(e.target.value).replace(/\D/g, '').slice(0, 10); };
  $('#idv-re').onclick = IDV.start;
  $('#idv-fm').onsubmit = e => {
    e.preventDefault();
    const nm = $('#idv-ar').value.trim().replace(/\s+/g, ' '), no = ar($('#idv-no').value).replace(/\D/g, ''), ex = $('#idv-exp').value.trim();
    const err = m => { const x = $('#idv-err'); x.textContent = m; x.style.display = 'flex'; };
    if (nm.split(' ').length < 2) return err('اكتب اسمك كامل كما هو في ' + kind + '.');
    if (no.length != 10 || no[0] != lead) return err(`رقم ${kind} يتكون من 10 أرقام ويبدأ بـ ${lead}.`);
    if (!luhn(no)) return err(`الرقم ما يطابق صيغة أرقام ${kind}. راجعه رقم رقم.`);
    if (ex && expired(ar(ex))) return err(kind + ' منتهية. التوثيق يحتاج وثيقة سارية.');
    const v = S.ver;
    v.id = { nm, mask: '••••••' + no.slice(6), doc: v.doc, at: now() };
    v.st = 'id';
    save();
    wipe();
    IDV.nafath();
    app('verify');
  };
};

/* ---- step 3: Nafath (pending activation) ---- */
IDV.nafath = () => {
  open(`<h2>الخطوة الأخيرة: التأكيد عبر نفاذ</h2><p class="mu">حفظنا تأكيدك للبيانات. باقي خطوة نفاذ عشان يكتمل التوثيق.</p>
    <ol class="idst">
      <li class="ok">${IL('check', 16)}<span><b>تصوير الهوية وتأكيد البيانات</b><small class="mu">تم</small></span></li>
      <li>${IL('smartphone', 16)}<span><b>نرسل طلب إلى تطبيق نفاذ</b><small class="mu">على رقم هويتك</small></span></li>
      <li>${IL('hash', 16)}<span><b>يطلع لك هنا رقم من خانتين</b><small class="mu">تفتح نفاذ وتختار نفس الرقم</small></span></li>
    </ol>
    <div class="sr" style="margin-top:14px;background:var(--soft)">${IL('clock', 20)}<span>ربط زبون بنفاذ قيد التفعيل الرسمي. أول ما يتفعّل، تكمل الخطوة من صفحة التحقق.</span></div>
    <div class="row"><button class="bt bl" disabled>${IL('send', 18)}إرسال طلب نفاذ · قريبًا</button><button class="bt dl" data-x>تمام</button></div>`);
};

/* ---- the verification page ---- */
const isSA = v => v.kind == 'ind' && v.c == 'SA' && SADOCS[v.doc];
const _V = V.verify, _W = W.verify;
V.verify = () => {
  const v = S.ver;
  let h = _V();
  if (v.st != 'id' || !v.id) return h;
  h = h.replace(/<span class="vst "><i><\/i>[^<]*<\/span>/, '<span class="vst nf"><i></i>بانتظار نفاذ</span>');
  const card = `<div class="pan idsum"><div class="hdr"><h2>حالة التوثيق</h2><span class="chip">قيد التفعيل</span></div>
    <ol class="idst">
      <li class="ok">${IL('check', 16)}<span><b>${esc(v.id.doc || 'الهوية')}: البيانات مؤكدة</b><small class="mu">${esc(v.id.nm)} · <span dir="ltr">${esc(v.id.mask)}</span></small></span></li>
      <li>${IL('clock', 16)}<span><b>التأكيد عبر نفاذ</b><small class="mu">يتفعّل بعد ربط زبون رسميًا بنفاذ</small></span></li>
    </ol>
    <div class="row"><button class="bt dl" id="idv-again">${IL('camera', 18)}إعادة تصوير الهوية</button><button class="bt dl" id="idv-del">${IL('trash-2', 18)}حذف بيانات الهوية</button></div></div>`;
  return h.replace('<div class="cols">', card + '<div class="cols">');
};
W.verify = () => {
  _W();
  const v = S.ver, go = $('#v-go');
  if (go && v.st != 'ok' && isSA(v)) {
    go.textContent = v.st == 'id' ? 'متابعة: التأكيد عبر نفاذ' : 'ابدأ تصوير ' + v.doc;
    go.onclick = () => (v.st == 'id' && v.id ? IDV.nafath() : IDV.start());
  }
  const ag = $('#idv-again'), dl = $('#idv-del');
  if (ag) ag.onclick = () => { if (!isSA(v)) { v.kind = 'ind'; v.c = 'SA'; v.doc = v.id && v.id.doc || 'الهوية الوطنية'; } IDV.start(); };
  if (dl) dl.onclick = () => ask('حذف بيانات الهوية؟', 'نحذف الاسم وآخر 4 أرقام المحفوظة، وترجع حالة التوثيق غير موثّق.', 'حذف', () => {
    delete v.id; v.st = 'none'; save(); app('verify'); toast('حذفنا بيانات الهوية');
  });
};
IDV._t = { parse, luhn, expired, form };
}
