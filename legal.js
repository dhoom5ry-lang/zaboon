'use strict';
/* legal.js: امتثال زَبون للأنظمة السعودية وشروط App Store.
   - الصفحات النظامية للمنصة (#doc-terms وغيرها) وبيانات المنصة: نظام التجارة الإلكترونية م6، واللائحة م6 وم18.
   - البيانات النظامية لكل بائع وعرضها أسفل متجره، ومنع البيع قبل استكمالها: النظام م6، اللائحة م9 وم18/2/د.
   - قبل الدفع: تفاصيل السعر والضريبة، بيان حق الإلغاء أو عدمه، وزر يوضح الالتزام بالدفع: اللائحة م7.
   - فاتورة قابلة للحفظ، ورمز QR للفاتورة الضريبية المبسطة للبائع المسجّل في الضريبة: اللائحة م8 وهيئة الزكاة.
   - الموافقة على الشروط والخصوصية، موافقة التسويق منفصلة، نسخة من البيانات، حذف الحساب من الخادم: نظام حماية البيانات، وApple 5.1.1.
   - الإبلاغ عن متجر أو منتج، وإخفاء متجر، وقسم البلاغات للإدارة: اللائحة م18/2/هـ، وApple 1.2.
   - وضع تطبيق iOS: لا شراء ولا ترقية باقة داخل التطبيق (Apple 3.1.1) حتى يقرر صاحب المنصة طريقة الدفع داخل التطبيق.
   النصوص مسودات تحتاج مراجعة محامٍ قبل الإطلاق. */
{
const LV0 = '2026-12-25';
const ICO = {
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  'circle-help': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
};
for (const [k, v] of Object.entries(ICO)) if (!LU[k]) LU[k] = v;

/* ---------- وضع تطبيق iOS ---------- */
const IOS = (() => { try { const q = new URLSearchParams(location.search).get('app'); if (q == 'ios' || q == 'web') localStorage.setItem('zaboon-app', q); return localStorage.getItem('zaboon-app') == 'ios' || /ZaboonApp\/iOS/.test(navigator.userAgent); } catch { return /ZaboonApp\/iOS/.test(navigator.userAgent); } })();
if (IOS) document.documentElement.classList.add('zios');

/* ---------- بيانات المنصة ---------- */
let SITE = null, SITEP = null, REAS = ['محتوى مخالف للأنظمة', 'منتج مقلّد أو منسوخ', 'احتيال أو تضليل', 'محتوى مسيء', 'بيانات البائع ناقصة أو غير صحيحة', 'أخرى'];
const site0 = () => ({ name: '', brand: 'زَبون', cr: '', vat: '', sbc: '', addr: '', city: '', email: R?.wcfg?.support || '', phone: '', v: LV0, eff: LV0 });
const loadSite = () => SITEP || (SITEP = (ONC ? Promise.reject(0) : wapi('site')).then(d => { SITE = { ...site0(), ...d.site }; if (Array.isArray(d.reasons) && d.reasons.length) REAS = d.reasons; return SITE; }).catch(() => { SITE = SITE || site0(); setTimeout(() => SITEP = null, 30000); return SITE; }));
const dAr = s => { const t = new Date(String(s) + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); };
const who = s => esc(s.name || s.brand || 'زَبون');
const mail = s => s.email ? `<a href="mailto:${esc(s.email)}" dir="ltr">${esc(s.email)}</a>` : 'نموذج «الإبلاغ عن مشكلة» داخل الطلب';

/* ---------- الصفحات النظامية ---------- */
const li = a => '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>';
const sec = (t, b) => `<h2>${t}</h2>${b}`;
const ROWS = s => [['الاسم النظامي', s.name], ['العلامة التجارية', s.brand], ['رقم السجل التجاري', s.cr], ['الرقم الضريبي', s.vat], ['رقم شهادة توثيق التجارة الإلكترونية (المركز السعودي للأعمال)', s.sbc], ['العنوان', [s.addr, s.city].filter(Boolean).join('، ')], ['البريد الإلكتروني', s.email], ['الجوال', s.phone]].filter(r => r[1]);
const DOCS = {
  about: ['بيانات المنصة', s => {
    const r = ROWS(s);
    return `<p>زَبون منصة إلكترونية وسيطة تتيح للبائعين إنشاء متاجر لبيع المنتجات الرقمية والخدمات، وتتيح للمشترين الشراء منها.</p>` +
      (r.length > 1 ? `<dl class="dcd">${r.map(x => `<div><dt>${x[0]}</dt><dd ${/[a-z@0-9]/i.test(x[1]) && !/[\u0600-\u06FF]/.test(x[1]) ? 'dir="ltr"' : ''}>${esc(x[1])}</dd></div>`).join('')}</dl>` : `<p class="mu">تُستكمل بيانات المنصة النظامية هنا قبل الإطلاق.</p>`) +
      sec('التواصل', `<p>للاستفسارات والشكاوى: ${mail(s)}. وتفاصيل معالجة الشكاوى في صفحة <button class="lk" data-go="doc-complaints">الشكاوى وتسوية النزاعات</button>.</p>`) +
      sec('بيانات كل بائع', `<p>كل متجر في زَبون يعرض أسفل صفحته بيانات البائع النظامية: اسمه، ونوع ورقم سجله أو وثيقة العمل الحر، ورقم شهادة توثيق التجارة الإلكترونية إن وجد، والرقم الضريبي إن كان مسجّلًا، ووسيلة التواصل معه.</p>`);
  }],
  terms: ['شروط الاستخدام', s => [
    sec('1. التعريف والقبول', `<p>هذه الشروط تنظّم استخدامك لمنصة ${who(s)} («المنصة») موقعًا وتطبيقًا. باستخدامك المنصة أو إنشاء حساب فيها فأنت توافق على هذه الشروط وعلى <button class="lk" data-go="doc-privacy">سياسة الخصوصية</button>. المنصة وسيط إلكتروني بين البائعين والمشترين، وعقد البيع يكون بين المشتري والبائع صاحب المتجر، ويتحمّل البائع مسؤولية منتجه ووصفه وتسليمه.</p>`),
    sec('2. الحساب', li(['يجب أن تكون بلغت 18 سنة وذا أهلية نظامية لفتح متجر أو إنشاء حساب بائع.', 'تلتزم بصحة بياناتك وتحديثها، وأنت مسؤول عن سرية كلمة المرور وكل ما يتم من حسابك.', 'يمكنك حذف حسابك في أي وقت من «حسابي» ثم «الأمان والأجهزة»، وفق ما تبيّنه سياسة الخصوصية.'])),
    sec('3. التزامات البائع', li(['تقديم بياناته النظامية كاملة وصحيحة قبل البيع، وتحديثها عند تغيّرها، وعرضها في متجره.', 'الحصول على أي ترخيص يتطلبه نشاطه، والتسجيل في ضريبة القيمة المضافة متى وجب عليه، وإصدار الفواتير وفق الأنظمة.', 'وصف المنتج بدقة، وعرض السعر شاملًا الضريبة، وتسليم المنتج في الموعد المعلن، والالتزام بسياسة الإلغاء والاسترجاع.', 'امتلاك حقوق ما يبيعه أو ترخيص بيعه، وعدم بيع أي محتوى ممنوع وفق <button class="lk" data-go="doc-sellers">شروط البائعين والمحتوى الممنوع</button>.', 'الرد على شكاوى المشترين خلال المدة المحددة في صفحة الشكاوى.'])),
    sec('4. التزامات المشتري', li(['استخدام المنتجات الرقمية وفق ترخيصها وعدم إعادة بيعها أو نشرها دون إذن صاحبها.', 'تقديم بيانات صحيحة عند الشراء، وعدم إساءة استخدام الاسترجاع أو البلاغات.'])),
    sec('5. الدفع والرسوم', `<p>يتم الدفع عبر بوابة دفع مرخّصة يربطها البائع بمتجره، ولا تحفظ المنصة رقم البطاقة. رسوم باقات البائعين وعمولاتها معلنة في صفحة «الاشتراك والفواتير» قبل الاشتراك، ويتم إشعار البائع بأي تغيير فيها قبل تطبيقه.</p>`),
    sec('6. المحتوى والإيقاف', `<p>للمنصة حذف أي محتوى مخالف للأنظمة أو لهذه الشروط، وإيقاف المتجر أو الحساب المخالف مؤقتًا أو نهائيًا، ومنع البيع حتى يكتمل توثيق البائع وبياناته. ويمكن لأي زائر الإبلاغ عن متجر أو منتج من أسفل صفحة المتجر.</p>`),
    sec('7. الملكية الفكرية', `<p>علامة ${esc(s.brand || 'زَبون')} وشعارها وتصميم المنصة ملك لأصحابها. محتوى المتاجر ملك للبائعين، ويمنح البائع المنصة إذنًا بعرضه لغرض تشغيل متجره فقط.</p>`),
    sec('8. حدود المسؤولية', `<p>تبذل المنصة عناية معقولة لتشغيل الخدمة وحمايتها، ولا تضمن خلوها من الانقطاع. ولا تتحمل المنصة مسؤولية ما يبيعه البائع أو جودته، مع التزامها بما توجبه عليها الأنظمة بصفتها منصة وسيطة.</p>`),
    sec('9. تعديل الشروط', `<p>ننشر أي تعديل جوهري على هذه الشروط أو على خدمات المنصة، ونشعر المستخدمين المسجلين به قبل سريانه بسبعة أيام على الأقل. واستمرارك في الاستخدام بعد السريان يعني موافقتك.</p>`),
    sec('10. الشكاوى والنظام الواجب التطبيق', `<p>تُعالج الشكاوى وفق صفحة <button class="lk" data-go="doc-complaints">الشكاوى وتسوية النزاعات</button>. وتخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص الجهات القضائية في المملكة بأي نزاع.</p>`)
  ].join('')],
  privacy: ['سياسة الخصوصية', s => [
    sec('من نحن', `<p>${who(s)} هي الجهة المسؤولة عن بياناتك الشخصية في المنصة (جهة التحكم). للتواصل بخصوص بياناتك: ${mail(s)}.</p>`),
    sec('البيانات التي نجمعها', li(['بيانات الحساب: البريد الإلكتروني وكلمة المرور (نحفظها مجزّأة لا كنص)، والاسم ورقم الجوال إن أضفتها.', 'بيانات البائع: بيانات المتجر ومنتجاته، والبيانات النظامية (الاسم النظامي، السجل أو الوثيقة، الرقم الضريبي، العنوان، التواصل).', 'بيانات التوثيق: صورة الهوية أو السجل وصورة الوجه ورقم الجوال، تُحفظ مشفّرة ولا يطّلع عليها إلا مسؤول التوثيق.', 'بيانات الحساب البنكي للسحب: نحفظ رقم الآيبان مشفّرًا، ونعرض آخر أربعة أرقام فقط.', 'بيانات المشتري: رقم الجوال، والطلبات وما تم تسليمه، والشكاوى والتقييمات.', 'بيانات تقنية: نوع الجهاز والمتصفح وعنوان IP وأوقات الدخول، لحماية الحساب ومنع الاحتيال.'])),
    sec('لماذا نستخدمها', li(['تشغيل الحساب والمتجر وتنفيذ الطلبات وإصدار الفواتير (تنفيذ العقد).', 'التحقق من هوية البائعين ومنع الاحتيال وحماية الحسابات، والوفاء بالالتزامات النظامية مثل حفظ سجلات العقود والفواتير.', 'التسويق فقط إذا وافقت عليه صراحة، ويمكنك سحب موافقتك في أي وقت من «حسابي».'])),
    sec('مع من نشاركها', li(['البائع الذي اشتريت منه: يرى طلبك ورقم جوالك لتنفيذ الطلب وخدمتك.', 'بوابة الدفع التي يربطها البائع، ومزوّد خدمة البريد الإلكتروني، ومزوّدو الاستضافة السحابية، بالقدر اللازم فقط.', 'الجهات الحكومية المختصة عند طلبها وفق الأنظمة.', 'قد تُستضاف بعض البيانات لدى مزوّدي خدمات سحابية خارج المملكة، ولا يتم ذلك إلا وفق ضوابط نقل البيانات الشخصية خارج المملكة.'])) + '<p>لا نبيع بياناتك الشخصية لأي جهة.</p>',
    sec('مدة الاحتفاظ', li(['بيانات الحساب: طوال بقاء الحساب، وتُحذف أو تُجهّل عند حذفه.', 'سجلات العقود التي تمت عبر المنصة: ثلاث سنوات على الأقل من تاريخ العقد، والفواتير: المدة التي تفرضها الأنظمة الضريبية.', 'صور مستندات التوثيق: تُحذف بعد انتهاء الحاجة إليها أو عند حذف الحساب، ونُبقي بصمة لا تكشف الرقم لمنع إعادة استخدام هوية موقوفة.', 'سجل التدقيق والأمان: للمدة اللازمة لحماية المنصة والتحقيق في الحوادث.'])),
    sec('حقوقك', li(['العلم بكيفية جمع بياناتك واستخدامها (هذه الصفحة).', 'الوصول إلى بياناتك والحصول على نسخة منها: «حسابي» ثم «الأمان والأجهزة» ثم «تنزيل نسخة من بياناتي».', 'طلب تصحيح بياناتك أو تحديثها.', 'طلب إتلاف بياناتك: «حذف الحساب» من داخل الموقع أو التطبيق، ما لم تفرض الأنظمة الاحتفاظ بها.', 'سحب موافقتك على التسويق في أي وقت.']) + `<p>نرد على طلبات الحقوق خلال 30 يومًا. ولك تقديم شكوى إلى الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا) إذا رأيت أن بياناتك عولجت بالمخالفة للنظام.</p>`),
    sec('الحماية والتسرّب', `<p>نستخدم الاتصال المشفّر، وتشفير البيانات الحساسة، والتحقق بخطوتين، وسجل تدقيق لا يُعدَّل. وإذا حدث تسرّب يمس بياناتك نُبلّغ الجهات المختصة ونُشعرك خلال المدد النظامية، مع ما يلزمك فعله لحماية نفسك.</p>`),
    sec('التخزين في جهازك', `<p>نستخدم التخزين المحلي في متصفحك لحفظ دخولك وإعداداتك وسلة الشراء. لا نستخدم ملفات تتبّع إعلانية، ولا نتتبعك عبر التطبيقات والمواقع الأخرى.</p>`),
    sec('التعديلات', `<p>ننشر أي تعديل على هذه السياسة هنا مع تاريخ سريانه، ونُشعرك قبل التعديل الجوهري.</p>`)
  ].join('')],
  refund: ['سياسة الإلغاء والاسترجاع', s => [
    `<p>تنطبق هذه السياسة على كل متجر في ${who(s)} لم ينشر سياسة خاصة به، ولا تقلّ سياسة أي متجر عمّا يقرره نظام التجارة الإلكترونية للمستهلك.</p>`,
    sec('المنتجات الرقمية', li(['المنتجات الرقمية التي تُسلَّم فورًا ويمكن تحميلها أو استخدامها (ملفات، كتب إلكترونية، خطوط، برامج، أكواد) لا يحق فسخ عقدها بعد التسليم، وفق المادة 13 من نظام التجارة الإلكترونية.', 'يحق لك الاسترجاع إذا كان المنتج معيبًا يمنع تحميله أو استخدامه، أو مختلفًا عن وصفه، أو لم يصلك.', 'يُعرض هذا البيان قبل الدفع، ويُطلب منك تأكيده.'])),
    sec('الخدمات', li(['يحق لك إلغاء طلب الخدمة خلال سبعة أيام من التعاقد ما لم يبدأ تنفيذها بموافقتك، ما لم تكن من الحالات المستثناة نظامًا.', 'إذا تأخر البائع في التسليم أو التنفيذ أكثر من خمسة عشر يومًا من الموعد المتفق عليه، يحق لك فسخ العقد واسترداد ما دفعته.'])),
    sec('كيف تطلب الاسترجاع', li(['من «طلباتي» في المتجر اضغط «الإبلاغ عن مشكلة» واختر السبب.', 'يرد البائع خلال 3 أيام عمل. وإذا قُبل الطلب يعود المبلغ لوسيلة الدفع نفسها، وقد يستغرق ظهوره في حسابك حتى 14 يومًا حسب البنك.', `إذا لم يرد البائع أو رفض دون سبب مقبول، تواصل مع زَبون: ${mail(s)}.`]))
  ].join('')],
  sellers: ['شروط البائعين والمحتوى الممنوع', s => [
    sec('قبل أن تبيع', li(['توثيق المتجر من «التحقق» واعتماد إدارة زَبون له.', 'استكمال «البيانات النظامية»: الاسم النظامي، ونوع ورقم السجل التجاري أو وثيقة العمل الحر، والعنوان، ووسيلة التواصل. وتظهر هذه البيانات أسفل متجرك.', 'التسجيل في منصة الأعمال (المركز السعودي للأعمال) لإصدار شهادة توثيق التجارة الإلكترونية، وإضافة رقمها.', 'إذا كان نشاطك يتطلب ترخيصًا من جهة مختصة، أضف رقم الترخيص وجهته وتاريخ انتهائه.', 'إذا تجاوزت توريداتك حد التسجيل الإلزامي في ضريبة القيمة المضافة، سجّل لدى هيئة الزكاة والضريبة والجمارك وأضف رقمك الضريبي، والتزم بمتطلبات الفوترة الإلكترونية (فاتورة).', 'نشر سياسة الاسترجاع والشروط والخصوصية لمتجرك، أو الاعتماد على سياسات زَبون.'])),
    sec('المحتوى الممنوع', li(['المحتوى المخالف لأنظمة المملكة أو للآداب العامة، والمحتوى الإباحي.', 'المحتوى المنسوخ أو المقرصن أو المنتهك لحقوق الملكية الفكرية، ومفاتيح التفعيل والحسابات المسروقة أو المسرّبة.', 'أدوات الاختراق والتجسس والبرمجيات الضارة، وبيانات الأشخاص الشخصية.', 'القمار والمراهنات، والمخدرات والمواد المحظورة، والأسلحة وتعليمات تصنيعها.', 'المنتجات المالية والاستثمارية والعملات الرقمية، والوعود بالأرباح.', 'الوثائق الرسمية المزوّرة والشهادات الوهمية، والتقييمات والمتابعين المزيفين.', 'المحتوى الذي يحرّض على الكراهية أو العنف، أو الادعاءات الصحية والعلاجية المضللة.'])),
    sec('ما يحدث عند المخالفة', `<p>نحذف المحتوى المخالف، وقد نوقف المتجر أو الحساب، ونحتفظ بما يلزم من سجلات لتقديمها للجهات المختصة عند طلبها.</p>`)
  ].join('')],
  complaints: ['الشكاوى وتسوية النزاعات', s => [
    sec('شكوى على طلب', li(['من «طلباتي» في المتجر، اضغط «الإبلاغ عن مشكلة» على الطلب، واختر نوع المشكلة واكتب التفاصيل.', 'يلتزم البائع بالرد خلال 3 أيام عمل، ويظهر رده تحت الطلب.'])),
    sec('التصعيد إلى زَبون', `<p>إذا لم يُحل الأمر، تواصل معنا عبر ${mail(s)} مع رقم الطلب واسم المتجر. نرد خلال 5 أيام عمل، ونسعى لتسوية النزاع وديًا بين الطرفين، ولنا إيقاف المتجر المخالف.</p>`),
    sec('الإبلاغ عن متجر أو منتج', `<p>في أسفل كل متجر وفي صفحة كل منتج زر «الإبلاغ». تصل البلاغات لإدارة زَبون وتُراجع، ويُحذف المحتوى المخالف.</p>`),
    sec('الجهات المختصة', `<p>إذا لم تُحل شكواك، يمكنك تقديم بلاغ لوزارة التجارة عبر تطبيق «بلاغ تجاري» أو مركز الاتصال الموحد 1900. ولشكاوى البيانات الشخصية: الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا).</p>`)
  ].join('')]
};
const DOCN = [['about', 'بيانات المنصة'], ['terms', 'شروط الاستخدام'], ['privacy', 'سياسة الخصوصية'], ['refund', 'الإلغاء والاسترجاع'], ['sellers', 'شروط البائعين'], ['complaints', 'الشكاوى']];

function doc(k) {
  let E = $('#doc');
  if (!E) { E = document.createElement('div'); E.id = 'doc'; $('#shop').after(E); }
  E.hidden = false;
  const d = DOCS[k];
  document.title = d[0] + ' | زَبون';
  const paint = () => {
    const s = SITE || site0();
    E.innerHTML = `<div class="dcw"><div class="pan dchp"><div class="dch"><button class="lk" data-go="">${IL('arrow-right', 18)}الرئيسية</button><svg class="lg" aria-hidden="true"><use href="#lg"/></svg></div><nav class="dcn" aria-label="الصفحات النظامية">${DOCN.map(x => `<button class="chip" data-go="doc-${x[0]}" ${x[0] == k ? 'aria-current="page"' : ''}>${x[1]}</button>`).join('')}</nav></div><article class="pan dca"><h1>${d[0]}</h1><p class="mu">آخر تحديث: ${dAr(s.v)}${s.eff && s.eff != s.v ? ' · يسري من ' + dAr(s.eff) : ''}</p>${d[1](s)}</article></div>`;
  };
  paint();
  if (!SITE) loadSite().then(() => { if (location.hash == '#doc-' + k) paint(); });
}

/* ---------- البيانات النظامية للبائع ---------- */
const KIND = { biz: 'منشأة بسجل تجاري', ind: 'فرد بوثيقة عمل حر' };
const vatOk = v => /^3\d{13}3$/.test(v);
const lg = s => s?.legal || {};
const legalOk = s => { const l = lg(s); return !!(l.kind && (l.nm || '').length >= 3 && (l.kind == 'biz' ? /^\d{10}$/.test(l.no || '') : /^[A-Za-z0-9-]{4,24}$/.test(l.no || '')) && (l.city || '').length >= 2 && (l.ph || l.em) && (!l.vat || vatOk(l.vat)) && (!l.lic || (l.lno && l.lby))); };
const legalMiss = s => { const l = lg(s), m = []; if (!l.kind) m.push('نوع البائع'); if ((l.nm || '').length < 3) m.push('الاسم النظامي'); if (!(l.kind == 'biz' ? /^\d{10}$/.test(l.no || '') : /^[A-Za-z0-9-]{4,24}$/.test(l.no || ''))) m.push(l.kind == 'biz' ? 'رقم السجل التجاري' : 'رقم وثيقة العمل الحر'); if ((l.city || '').length < 2) m.push('المدينة'); if (!(l.ph || l.em)) m.push('وسيلة تواصل'); return m; };

V.legal = () => {
  const l = lg(S.store), ok = legalOk(S.store);
  return top1('البيانات النظامية', 'تظهر أسفل متجرك للمشترين، وتطلبها الأنظمة قبل البيع.') +
    `<div class="abn" style="margin-bottom:14px">${IL(ok ? 'shield-check' : 'info', 22)}<span>${ok ? 'بياناتك النظامية مكتملة وتظهر أسفل متجرك.' : 'البيع في متجرك يتفعّل بعد استكمال هذه البيانات وتوثيق المتجر.'}</span></div>` +
    `<div class="cols"><form class="pan" id="lgf" novalidate><h2>بيانات البائع</h2>
<label>نوع البائع</label><div class="seg" id="lg-k">${Object.entries(KIND).map(([k, t]) => `<button type="button" data-lk="${k}" aria-pressed="${l.kind == k}">${t}</button>`).join('')}</div>
<label for="lg-nm">الاسم النظامي (كما في السجل أو الوثيقة)</label><input id="lg-nm" maxlength="120" value="${esc(l.nm || '')}">
<label for="lg-no" id="lg-nol">${l.kind == 'ind' ? 'رقم وثيقة العمل الحر' : 'رقم السجل التجاري'}</label><input id="lg-no" dir="ltr" maxlength="24" value="${esc(l.no || '')}" placeholder="${l.kind == 'ind' ? 'FL-000000000' : '10 أرقام'}">
<label for="lg-sbc">رقم شهادة توثيق التجارة الإلكترونية (اختياري)</label><input id="lg-sbc" dir="ltr" maxlength="40" value="${esc(l.sbc || '')}"><p class="mu" style="font-size:14px">تصدر مجانًا من منصة الأعمال (المركز السعودي للأعمال).</p>
<label for="lg-vat">الرقم الضريبي (إن كنت مسجّلًا في ضريبة القيمة المضافة)</label><input id="lg-vat" dir="ltr" inputmode="numeric" maxlength="15" value="${esc(l.vat || '')}" placeholder="15 رقمًا يبدأ وينتهي بـ 3">
<label for="lg-city">المدينة</label><input id="lg-city" maxlength="60" value="${esc(l.city || '')}">
<label for="lg-addr">العنوان الوطني أو عنوان النشاط (اختياري)</label><input id="lg-addr" maxlength="200" value="${esc(l.addr || '')}">
<label for="lg-ph">جوال التواصل</label><input id="lg-ph" dir="ltr" inputmode="tel" maxlength="15" value="${esc(l.ph || '')}" placeholder="05xxxxxxxx">
<label for="lg-em">بريد التواصل</label><input id="lg-em" type="email" dir="ltr" maxlength="120" value="${esc(l.em || '')}">
<label class="tg" style="margin-top:16px"><span>نشاطي يتطلب ترخيصًا من جهة مختصة</span><input type="checkbox" id="lg-lic" ${l.lic ? 'checked' : ''}></label>
<div id="lg-lw" ${l.lic ? '' : 'hidden'}><label for="lg-lno">رقم الترخيص</label><input id="lg-lno" dir="ltr" maxlength="40" value="${esc(l.lno || '')}"><label for="lg-lby">الجهة المصدرة</label><input id="lg-lby" maxlength="80" value="${esc(l.lby || '')}"><label for="lg-lex">تاريخ الانتهاء</label><input id="lg-lex" type="date" dir="ltr" value="${esc(l.lex || '')}"></div>
<p role="alert" class="bad" id="lg-er"></p><button class="bt bl" style="margin-top:14px">حفظ البيانات</button></form>
<div><div class="pan"><h2>لماذا نطلبها؟</h2><p class="mu">نظام التجارة الإلكترونية يلزم كل متجر بالإفصاح عن اسمه وعنوانه ووسائل التواصل معه ورقم سجله، ويلزم المنصة بجمع بيانات البائعين وتحديثها.</p></div>
<div class="pan"><h2>سياسات متجرك</h2><p class="mu">أضف سياسة الاسترجاع والشروط والخصوصية من «الصفحات». إذا ما أضفتها، تظهر سياسات زَبون في متجرك.</p><div class="row" style="margin-top:12px"><button class="bt dl" data-go="pages">الصفحات</button><button class="bt dl" data-go="doc-sellers">شروط البائعين</button></div></div></div></div>`;
};
W.legal = () => {
  let k = lg(S.store).kind || '';
  $$('[data-lk]').forEach(b => b.onclick = () => { k = b.dataset.lk; $$('[data-lk]').forEach(x => x.setAttribute('aria-pressed', x == b)); $('#lg-nol').textContent = k == 'ind' ? 'رقم وثيقة العمل الحر' : 'رقم السجل التجاري'; $('#lg-no').placeholder = k == 'ind' ? 'FL-000000000' : '10 أرقام'; });
  $('#lg-lic').onchange = e => $('#lg-lw').hidden = !e.target.checked;
  $('#lgf').onsubmit = e => {
    e.preventDefault();
    const v = i => $(i).value.trim(), er = m => { $('#lg-er').textContent = m; return false; };
    const no = k == 'biz' ? digits(v('#lg-no')).replace(/\D/g, '') : v('#lg-no').toUpperCase(), vat = digits(v('#lg-vat')).replace(/\D/g, ''), ph = digits(v('#lg-ph')).replace(/\D/g, ''), em = v('#lg-em').toLowerCase(), lic = $('#lg-lic').checked;
    if (!k) return er('اختر نوع البائع.');
    if (v('#lg-nm').length < 3) return er('اكتب الاسم النظامي.');
    if (k == 'biz' && !/^\d{10}$/.test(no)) return er('رقم السجل التجاري 10 أرقام.');
    if (k == 'ind' && !/^[A-Z0-9-]{4,24}$/.test(no)) return er('اكتب رقم وثيقة العمل الحر كما هو فيها.');
    if (vat && !vatOk(vat)) return er('الرقم الضريبي 15 رقمًا يبدأ وينتهي بالرقم 3.');
    if (v('#lg-city').length < 2) return er('اكتب المدينة.');
    if (!ph && !em) return er('أضف جوالًا أو بريدًا للتواصل.');
    if (ph && !/^(05\d{8}|9665\d{8}|5\d{8})$/.test(ph)) return er('اكتب رقم جوال سعودي صحيح.');
    if (em && !/^\S+@\S+\.\S+$/.test(em)) return er('اكتب بريدًا صحيحًا.');
    if (lic && (!v('#lg-lno') || !v('#lg-lby'))) return er('اكتب رقم الترخيص وجهته.');
    S.store.legal = { kind: k, nm: v('#lg-nm'), no, sbc: v('#lg-sbc'), vat, city: v('#lg-city'), addr: v('#lg-addr'), ph, em, lic, lno: lic ? v('#lg-lno') : '', lby: lic ? v('#lg-lby') : '', lex: lic ? v('#lg-lex') : '', at: now() };
    save(); app(cur); toast('تم حفظ البيانات النظامية');
  };
};
NVL.legal = 'scale';
{ const i = NAV.findIndex(n => Array.isArray(n) && n[0] == 'shop-info'); NAV.splice(i < 0 ? NAV.length : i + 1, 0, ['legal', 'file', 'البيانات النظامية']); }

/* تنبيه في الرئيسية: البيانات النظامية، وتحديث الشروط */
const _dash = V.dash;
V.dash = () => {
  let b = '';
  if (S && !legalOk(S.store)) b += `<div class="abn" style="margin-bottom:14px">${IL('scale', 22)}<span class="m" style="flex:1">أكمل البيانات النظامية لمتجرك: ${legalMiss(S.store).join('، ')}. البيع يتفعّل بعدها.</span><button class="bt dl" data-go="legal" style="width:auto">إكمالها</button></div>`;
  if (R.lg && R.tk && (!R.cons || String(R.cons.v || '') < String(R.lg.v || ''))) b += `<div class="abn" style="margin-bottom:14px">${IL('file-text', 22)}<span class="m" style="flex:1">${R.cons ? 'حدّثنا شروط الاستخدام وسياسة الخصوصية' : 'راجع شروط الاستخدام وسياسة الخصوصية'}${R.lg.eff ? '، وتسري من ' + dAr(R.lg.eff) : ''}.</span><button class="bt dl" data-go="doc-terms" style="width:auto">قراءتها</button><button class="bt bl" data-lga="accept" style="width:auto">موافق</button></div>`;
  return b + _dash();
};

/* ---------- واجهة المتجر ---------- */
const PKN = { refund: 'سياسة الاسترجاع', terms: 'الشروط والأحكام', privacy: 'سياسة الخصوصية' };
const HID = () => { try { return JSON.parse(localStorage.getItem('zaboon-hidden') || '[]'); } catch { return []; } };
const vatOf = t => cents(t * 15 / 115);
const cancelNote = items => {
  const srv = items.some(p => p?.type == 'srv'), dig = items.some(p => p && p.type != 'srv');
  return [dig ? 'المنتجات الرقمية تُسلَّم فورًا بعد الدفع، ولا يحق فسخ عقدها بعد تسليمها (المادة 13 من نظام التجارة الإلكترونية)، إلا إذا كانت معيبة أو مختلفة عن وصفها أو لم تصلك.' : '', srv ? 'الخدمات: يحق لك الإلغاء خلال 7 أيام ما لم يبدأ تنفيذها بموافقتك.' : ''].filter(Boolean).join(' ');
};
const foot = (z) => {
  const s = z.store, l = lg(s), has = n => z.pages.some(p => p.kind == n);
  const rows = l.nm ? [l.nm, l.kind ? `${KIND[l.kind]}: <span dir="ltr">${esc(l.no || '')}</span>` : '', l.sbc ? `شهادة توثيق التجارة الإلكترونية: <span dir="ltr">${esc(l.sbc)}</span>` : '', l.vat ? `الرقم الضريبي: <span dir="ltr">${esc(l.vat)}</span>` : '', [l.addr, l.city].filter(Boolean).map(esc).join('، '), l.ph ? `<a href="tel:${esc(l.ph)}" dir="ltr">${esc(l.ph)}</a>` : '', l.em ? `<a href="mailto:${esc(l.em)}" dir="ltr">${esc(l.em)}</a>` : '', l.lic && l.lno ? `ترخيص ${esc(l.lby || '')}: <span dir="ltr">${esc(l.lno)}</span>` : ''].filter(Boolean) : [];
  return `<div><b>بيانات البائع</b>${rows.length ? rows.map((x, i) => `<p class="mu" style="margin:4px 0">${i ? x : esc(x)}</p>`).join('') : '<p class="mu">لم يكمل البائع بياناته النظامية بعد.</p>'}${Object.entries(PKN).filter(([, n]) => !has(n)).map(([k, n]) => `<button data-go="doc-${k}">${n} (زَبون)</button>`).join('')}<button data-lgr="">الإبلاغ عن المتجر</button>${own ? '' : '<button data-lgh="">إخفاء هذا المتجر</button>'}</div>`;
};
const pnote = (z, p) => `<p class="mu" style="margin-top:6px;font-size:14px">${lg(z.store).vat ? 'السعر شامل ضريبة القيمة المضافة 15%.' : 'السعر نهائي.'} ${esc(cancelNote([p]))}</p><button class="lk" data-lgr="${esc(p.id)}" style="display:inline-flex;align-items:center;gap:6px;margin-top:6px">${IL('flag', 18)}الإبلاغ عن المنتج</button>`;
const ck = (z, c, t, ds) => {
  const tot = cents(t - ds), v = lg(z.store).vat, ps = c.map(x => z.products.find(p => p.id == x.p));
  return `<div class="pan" style="margin-top:18px;background:#F7F9FC;color:#172B59;box-shadow:none;border:1px solid #e3e8f2"><div class="hdr"><span>المجموع</span><span>${sar(t)}</span></div>${ds ? `<div class="hdr"><span>الخصم</span><span>− ${sar(ds)}</span></div>` : ''}${v ? `<div class="hdr"><span>منها ضريبة القيمة المضافة 15%</span><span>${sar(vatOf(tot))}</span></div>` : ''}<div class="hdr"><span>التوصيل</span><span>فوري إلكترونيًا، بدون رسوم</span></div><p style="margin-top:10px;font-size:14px">${esc(cancelNote(ps))}</p><label class="ckx" style="margin-top:10px"><input type="checkbox" id="lg-ag" ${H.agree ? 'checked' : ''}><span>قرأت <a href="#doc-terms" target="_blank" rel="noopener">شروط الاستخدام</a> و${z.pages.some(p => p.kind == PKN.refund) ? 'سياسة الاسترجاع في المتجر' : '<a href="#doc-refund" target="_blank" rel="noopener">سياسة الاسترجاع</a>'} وأوافق عليها، وأعلم أن المنتج الرقمي يُسلَّم فورًا.</span></label><p class="mu" style="font-size:14px;margin-top:6px">بالضغط على «تأكيد الطلب والالتزام بالدفع» يتم إبرام العقد وتلتزم بدفع المبلغ.</p></div>`;
};
const ckOk = () => {
  if (IOS) { D.open && D.close(); open('<h2>الشراء غير متاح داخل التطبيق</h2><p>شراء المنتجات غير متاح في تطبيق iOS حاليًا.</p><div class="row"><button class="bt dl" data-x>إغلاق</button></div>'); return false; }
  const x = $('#lg-ag');
  if (x && !x.checked && !H.agree) { toast('وافق على الشروط وسياسة الاسترجاع أولًا'); x.focus(); return false; }
  return true;
};
const sellOk = () => {
  if (!own || legalOk(own.store)) return true;
  D.open && D.close();
  open(`<h2>أكمل البيانات النظامية</h2><p>البيع في متجرك يتفعّل بعد استكمال: ${legalMiss(own.store).join('، ')}. تطلبها الأنظمة وتظهر للمشترين أسفل متجرك.</p><div class="row"><button class="bt bl" data-go="legal">إكمالها</button><button class="bt dl" data-x>إغلاق</button></div>`);
  return false;
};
const snapInv = st => { const s = st.store, l = lg(s); return { sn: s.name, nm: l.nm || s.name, kind: l.kind || '', no: l.no || '', vat: l.vat || '', sbc: l.sbc || '', addr: [l.addr, l.city].filter(Boolean).join('، '), ph: l.ph || '', em: l.em || '', pol: s.pages?.find?.(p => p.kind == PKN.refund) ? 'store' : 'zaboon' }; };

/* رمز QR للفاتورة الضريبية المبسطة (المرحلة الأولى من الفوترة الإلكترونية): بائع، رقم ضريبي، وقت، إجمالي، ضريبة */
const tlv = a => { const e = new TextEncoder(), out = []; a.forEach((v, i) => { const b = e.encode(String(v)); out.push(i + 1, b.length, ...b); }); let s = ''; out.forEach(c => s += String.fromCharCode(c)); return btoa(s); };
const f2 = n => Number(n).toFixed(2);
function inv(o, z) {
  if (!o) return;
  const x = o.inv || (z ? snapInv(z) : {}), total = typeof tot == 'function' ? tot(o) : (o.total ?? 0), sub = (o.items || []).reduce((a, i) => a + i.price * i.qty, 0), v = x.vat ? vatOf(total) : 0, at = new Date(o.at || now());
  const q = x.vat ? tlv([x.nm, x.vat, at.toISOString().replace(/\.\d{3}Z$/, 'Z'), f2(total), f2(v)]) : '';
  open(`<div class="inv" id="lg-inv"><div class="hdr"><div><h2>${x.vat ? 'فاتورة ضريبية مبسطة' : 'فاتورة'}</h2><p class="mu">رقم الفاتورة: <span dir="ltr">INV-${esc(String(o.no))}</span> · الطلب #${esc(String(o.no))}</p></div><svg class="lg" aria-hidden="true" style="width:72px;height:34px;color:#2457E6;fill:currentColor"><use href="#lg"/></svg></div>
<p class="mu">تاريخ ووقت الإصدار: ${at.toLocaleString('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'long', timeStyle: 'short' })}</p>
<div class="ivs"><b>البائع: ${esc(x.nm || x.sn || '')}</b>${x.sn && x.sn != x.nm ? `<p class="mu">المتجر: ${esc(x.sn)}</p>` : ''}${x.no ? `<p class="mu">${KIND[x.kind] || 'السجل'}: <span dir="ltr">${esc(x.no)}</span></p>` : ''}${x.vat ? `<p class="mu">الرقم الضريبي: <span dir="ltr">${esc(x.vat)}</span></p>` : ''}${x.addr ? `<p class="mu">${esc(x.addr)}</p>` : ''}${x.ph || x.em ? `<p class="mu" dir="ltr" style="text-align:end">${esc([x.ph, x.em].filter(Boolean).join(' · '))}</p>` : ''}</div>
<table class="tbl" style="margin-top:12px"><thead><tr><th scope="col">المنتج</th><th scope="col">الكمية</th><th scope="col">السعر${x.vat ? ' شامل الضريبة' : ''}</th></tr></thead><tbody>${(o.items || []).map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${sar(i.price * i.qty)}</td></tr>`).join('')}</tbody></table>
<div style="margin-top:10px">${o.disc ? `<div class="hdr"><span>المجموع</span><span>${sar(sub)}</span></div><div class="hdr"><span>الخصم${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</span><span>− ${sar(o.disc)}</span></div>` : ''}${x.vat ? `<div class="hdr"><span>المبلغ قبل الضريبة</span><span>${sar(cents(total - v))}</span></div><div class="hdr"><span>ضريبة القيمة المضافة 15%</span><span>${sar(v)}</span></div>` : ''}<div class="hdr" style="font-size:20px"><b>الإجمالي${x.vat ? ' شامل الضريبة' : ''}</b><b>${sar(total)}</b></div></div>
<p class="mu" style="margin-top:8px">طريقة الدفع: ${esc(o.method || '—')} · التسليم: ${(o.items || []).some(i => i.type == 'srv') ? 'تنفيذ الخدمة حسب الاتفاق' : 'فوري إلكترونيًا'}</p>
<p class="mu" style="font-size:14px">الاسترجاع: ${esc(cancelNote((o.items || []).map(i => ({ type: i.type }))))} التفاصيل في ${x.pol == 'store' ? 'سياسة الاسترجاع في المتجر' : 'سياسة الاسترجاع في زَبون'}.</p>
${q ? `<div style="display:grid;place-items:center;margin-top:12px"><div style="background:#fff;padding:10px;border-radius:12px;width:170px">${qr(q, 150)}</div><small class="mu">رمز الفاتورة الضريبية (هيئة الزكاة والضريبة والجمارك)</small></div>` : ''}</div>
<div class="row noprint"><button class="bt bl" data-lgp="">${IL('printer', 18)}طباعة أو حفظ PDF</button><button class="bt dl" data-x>إغلاق</button></div>`);
}

function report(pid) {
  if (!Z) return;
  const p = pid ? Z.products.find(x => x.id == pid) : null;
  open(`<form id="lgrf" novalidate><h2>${p ? 'الإبلاغ عن المنتج' : 'الإبلاغ عن المتجر'}</h2><p class="mu">${esc(p ? p.name : Z.store.name)}</p><label for="lgr-r">السبب</label><select id="lgr-r">${REAS.map(r => `<option>${esc(r)}</option>`).join('')}</select><label for="lgr-n">التفاصيل</label><textarea id="lgr-n" rows="3" maxlength="1000"></textarea><label for="lgr-c">وسيلة تواصل معك (اختياري)</label><input id="lgr-c" maxlength="120" dir="ltr"><p class="mu" style="font-size:14px">يصل بلاغك لإدارة زَبون مباشرة.</p><p role="alert" class="bad" id="lgr-e"></p><div class="row"><button class="bt bl">إرسال البلاغ</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`);
  $('#lgrf').onsubmit = async e => {
    e.preventDefault();
    const b = $('button.bt', e.target), r = $('#lgr-r').value, n = $('#lgr-n').value.trim();
    if (r == 'أخرى' && n.length < 5) return $('#lgr-e').textContent = 'اكتب تفاصيل البلاغ.';
    if (ONC) { D.close(); return toast('الإبلاغ يعمل من موقع زَبون نفسه'); }
    b.disabled = true;
    try { await wapi('report', { slug: Z.store.slug, sname: Z.store.name, pid: p?.id || '', pname: p?.name || '', reason: r, note: n, contact: $('#lgr-c').value.trim() }); D.close(); toast('وصل بلاغك لإدارة زَبون، شكرًا لك'); }
    catch (x) { $('#lgr-e').textContent = x.message; b.disabled = false; }
  };
}
const hidPage = z => `<div class="nar emp"><h2>أخفيت هذا المتجر</h2><p class="mu">${esc(z.store.name)}</p><div class="row" style="justify-content:center"><button class="bt dl" data-lgu="">إظهاره مرة ثانية</button></div></div>`;

/* ---------- الحساب: نسخة البيانات، التسويق، حذف الحساب من الخادم ---------- */
const dlJson = (name, obj) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
async function exportMe(b) {
  b && (b.disabled = true);
  const local = JSON.parse(JSON.stringify({ ...R, tk: undefined, prof: R.prof }));
  let server = null;
  if (!ONC && R.tk) { try { server = (await wapi('export')).data; } catch (x) { toast(x.message); } }
  dlJson('zaboon-my-data.json', { exportedAt: new Date().toISOString(), server, thisDevice: local });
  b && (b.disabled = false);
}
const wipeLocal = () => { const g = R.stores.map(s => s.store.slug); R = { user: null, on: 0, cur: 0, stores: [], at: 0 }; use(0); save(); g.forEach(x => DB?.doc('stores/' + x).delete().catch(() => { })); try { localStorage.removeItem('zaboon-draft'); } catch { } go(''); };
function delAcct() {
  if (ONC || !R.tk) return ask('حذف حسابك نهائيًا؟', 'تنحذف كل متاجرك ومنتجاتها وطلباتها من هذا الجهاز، وما يمكن التراجع.', 'حذف الحساب', () => { wipeLocal(); toast('تم حذف الحساب'); });
  open(`<form id="lgdf" novalidate><h2>حذف حسابك نهائيًا؟</h2><p>نحذف حسابك وبياناتك الشخصية من خوادم زَبون، ونحذف متاجرك من هذا الجهاز. نحتفظ فقط بسجلات العقود والفواتير للمدة التي تفرضها الأنظمة. ما يمكن التراجع.</p><label for="lgd-p">اكتب كلمة المرور للتأكيد</label><input id="lgd-p" type="password" dir="ltr" autocomplete="current-password"><label for="lgd-c">رمز التحقق بخطوتين (إذا كان مفعّلًا)</label><input id="lgd-c" dir="ltr" inputmode="numeric" maxlength="12" autocomplete="one-time-code"><p role="alert" class="bad" id="lgd-e"></p><div class="row"><button class="bt rd">${IL('trash-2', 18)}حذف الحساب</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`);
  $('#lgdf').onsubmit = async e => {
    e.preventDefault();
    const b = $('button.bt', e.target), p = $('#lgd-p').value;
    if (!p) return $('#lgd-e').textContent = 'اكتب كلمة المرور.';
    b.disabled = true;
    try { await wapi('acct.del', { password: p, code: $('#lgd-c').value.trim() }); D.close(); wipeLocal(); toast('تم حذف حسابك'); }
    catch (x) { $('#lgd-e').textContent = x.message; b.disabled = false; }
  };
}
const _wme = W.me;
W.me = function () {
  _wme && _wme.apply(this, arguments);
  const d = $('#m-del');
  if (!d) return;
  d.onclick = delAcct;
  const box = d.closest('.pan');
  if (box && !$('#lg-pv')) box.insertAdjacentHTML('beforebegin', `<div class="pan" id="lg-pv"><h2>بياناتك وخصوصيتك</h2><p class="mu" style="margin:6px 0 12px">حمّل نسخة من بياناتك، أو تحكّم في رسائل التسويق.</p><label class="tg"><span>استلام العروض والأخبار التسويقية</span><input type="checkbox" id="lg-mk" ${R.cons?.mk ? 'checked' : ''} ${ONC || !R.tk ? 'disabled' : ''}></label><div class="row" style="margin-top:12px"><button class="bt dl" id="lg-ex">${IL('download', 18)}تنزيل نسخة من بياناتي</button><button class="bt dl" data-go="doc-privacy">سياسة الخصوصية</button></div></div>`);
  $('#lg-ex').onclick = e => exportMe(e.currentTarget);
  $('#lg-mk').onchange = async e => { const v = e.target.checked; try { const r = await wapi('consent', { consent: { v: R.lg?.v || R.cons?.v || LV0, mk: v } }); R.cons = r.consent; save(); toast(v ? 'سترسل لك العروض' : 'أوقفنا رسائل التسويق'); } catch (x) { e.target.checked = !v; toast(x.message); } };
};

/* ---------- تصفية المحتوى الممنوع قبل حفظ المنتج (Apple 1.2، وشروط البائعين) ---------- */
const BADW = ['إباحي', 'اباحي', 'جنسي', 'porn', 'xxx', 'قمار', 'مراهنات', 'كازينو', 'casino', 'betting', 'مخدرات', 'حشيش', 'كوكايين', 'cocaine', 'ذخيرة', 'أسلحة نارية', 'تهكير', 'keygen', 'carding', 'كاردينق', 'مقرصن', 'pirated', 'cracked', 'حسابات مسروقة', 'بطاقات مسروقة', 'شهادات مزورة', 'شهادة مزورة', 'رخصة مزورة', 'متابعين وهميين'];
const flagged = t => { const s = ' ' + String(t || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '') + ' '; return BADW.find(w => s.includes(w.toLowerCase())) || ''; };
const _wprod = W.product;
W.product = function () {
  _wprod && _wprod.apply(this, arguments);
  const b = $('#ps1'), o = b && b.onclick;
  if (!o) return;
  b.onclick = e => { const w = flagged([PD.name, PD.sub, PD.desc, PD.tags].join(' ')); if (w) { $('#pe').textContent = `ما نقدر ننشر هذا المنتج: يحتوي على «${w}» وهو من المحتوى الممنوع في شروط البائعين. إذا تشوف إن هذا خطأ تواصل مع دعم زَبون.`; scrollTo(0, 0); return; } return o.call(b, e); };
};

/* ---------- الإدارة: البيانات النظامية والبلاغات ---------- */
const RST = { new: ['جديد', 'w1'], done: ['تمت المعالجة', 'g'], rejected: ['مرفوض', ''] };
{
  const i = ANAV.findIndex(x => Array.isArray(x) && x[0] == 'a-issues');
  ANAV.splice(i < 0 ? ANAV.length : i + 1, 0, ['a-rep', 'flag', 'البلاغات']);
  const j = ANAV.findIndex(x => Array.isArray(x) && x[0] == 'a-set');
  ANAV.splice(j < 0 ? ANAV.length : j, 0, ['a-legal', 'scale', 'البيانات النظامية']);
}
const AQ = { rf: 'new' };
const ownerOf = slug => { for (const [uid, x] of Object.entries(AD?.snaps || {})) if ((x.stores || []).some(s => s.slug == slug)) return { uid, email: x.email, st: x.stores.find(s => s.slug == slug) }; return null; };
AV['a-rep'] = () => {
  const L = (AD.reports || []).filter(r => AQ.rf == 'all' || r.st == AQ.rf);
  return top1('البلاغات', 'بلاغات الزوار عن المتاجر والمنتجات. احذف المخالف أو أوقف المتجر.') + `<div class="pan"><div class="seg" id="arf2">${[['new', 'الجديدة'], ['done', 'المعالجة'], ['rejected', 'المرفوضة'], ['all', 'الكل']].map(x => `<button data-rf="${x[0]}" aria-pressed="${AQ.rf == x[0]}">${x[1]}</button>`).join('')}</div>${L.map(r => { const o = ownerOf(r.slug), st = RST[r.st] || RST.new; return `<div class="li" style="align-items:flex-start">${IL('flag', 24)}<span class="m"><b>${esc(r.sname || r.slug)}${r.pname ? ' · ' + esc(r.pname) : ''}</b><small class="mu">${esc(r.reason)} · ${when(r.at)}${o ? ' · ' + esc(o.email) : ''}</small>${r.note ? `<small style="display:block;white-space:pre-line">${esc(r.note)}</small>` : ''}${r.contact ? `<small class="mu" dir="ltr">${esc(r.contact)}</small>` : ''}${r.anote ? `<small class="mu" style="display:block">ملاحظة الإدارة: ${esc(r.anote)}</small>` : ''}<span class="row" style="margin-top:8px"><button class="bt dl" data-go="s-${esc(r.slug)}" style="width:auto">فتح المتجر</button>${r.st == 'new' ? `<button class="bt dl" data-rp="${esc(r.id)}" data-rs="done" style="width:auto">تمت المعالجة</button><button class="bt dl" data-rp="${esc(r.id)}" data-rs="rejected" style="width:auto">رفض البلاغ</button>` : ''}${o && !o.st?.blocked ? `<button class="bt rd" data-rb="${esc(r.id)}" style="width:auto">إيقاف المتجر</button>` : ''}</span></span><span class="sb ${st[1]}">${st[0]}</span></div>`; }).join('') || emp('flag', 'لا توجد بلاغات', 'تظهر هنا بلاغات الزوار عن المتاجر والمنتجات.')}</div>`;
};
AW['a-rep'] = () => {
  $$('[data-rf]').forEach(b => b.onclick = () => { AQ.rf = b.dataset.rf; adm('a-rep'); });
  const act = async (r, st, note) => { const d = await wapi('act', { a: 'rep', id: r.id, st, note }); Object.assign(r, d.rep); };
  $$('[data-rp]').forEach(b => b.onclick = async () => { const r = AD.reports.find(x => x.id == b.dataset.rp); b.disabled = true; try { await act(r, b.dataset.rs, ''); toast('تم'); adm('a-rep'); } catch (x) { toast(x.message); b.disabled = false; } });
  $$('[data-rb]').forEach(b => b.onclick = () => {
    const r = AD.reports.find(x => x.id == b.dataset.rb), o = ownerOf(r.slug);
    open(`<form id="arbf" novalidate><h2>إيقاف «${esc(r.sname || r.slug)}»؟</h2><p class="mu">يتوقف البيع ويختفي المتجر عن الزوار حتى تعيد تفعيله من «المتاجر».</p><label for="arb-n">السبب (يظهر للبائع)</label><textarea id="arb-n" rows="2" maxlength="300">${esc(r.reason)}</textarea><div class="row"><button class="bt rd">إيقاف المتجر</button><button type="button" class="bt dl" data-x>إلغاء</button></div></form>`);
    $('#arbf').onsubmit = async e => { e.preventDefault(); const n = $('#arb-n').value.trim(); try { await wapi('act', { a: 'store', uid: o.uid, slug: r.slug, blocked: true, note: n }); await act(r, 'done', 'أُوقف المتجر: ' + n); D.close(); toast('أُوقف المتجر'); aload(); } catch (x) { toast(x.message); } };
  });
};
const LGF = [['name', 'الاسم النظامي للمنشأة أو صاحبها', 120], ['brand', 'العلامة التجارية', 60], ['cr', 'رقم السجل التجاري', 10, 'ltr'], ['vat', 'الرقم الضريبي (إن كنت مسجّلًا)', 15, 'ltr'], ['sbc', 'رقم شهادة توثيق التجارة الإلكترونية', 40, 'ltr'], ['addr', 'العنوان الوطني', 200], ['city', 'المدينة', 60], ['email', 'بريد التواصل والشكاوى', 120, 'ltr'], ['phone', 'جوال التواصل', 15, 'ltr']];
AV['a-legal'] = () => {
  const s = { ...site0(), ...(AD.legal || {}) }, dis = AD.local ? 'disabled' : '';
  const sellers = Object.values(AD.snaps || {}).flatMap(u => (u.stores || []).map(st => ({ ...st, email: u.email })));
  const done = sellers.filter(x => x.legal?.nm).length;
  const steps = [['السجل التجاري للمنصة', !!s.cr], ['شهادة توثيق التجارة الإلكترونية', !!s.sbc], ['بريد التواصل والشكاوى', !!s.email], ['العنوان', !!(s.addr || s.city)], ['الرقم الضريبي (عند بلوغ حد التسجيل)', !!s.vat]];
  return top1('البيانات النظامية', 'بيانات المنصة التي تظهر للعامة، وإصدار الشروط، وبيانات البائعين.') + `<div class="cols"><form id="alg" class="pan" novalidate><h2>بيانات المنصة</h2><p class="mu">تظهر في صفحة «بيانات المنصة» وأسفل الموقع وفي الصفحات النظامية.</p>${LGF.map(f => `<label for="al-${f[0]}">${f[1]}</label><input id="al-${f[0]}" maxlength="${f[2]}" ${f[3] ? 'dir="ltr"' : ''} value="${esc(s[f[0]] || '')}" ${dis}>`).join('')}<h2 style="margin-top:22px">إصدار الشروط والخصوصية</h2><p class="mu">عند أي تعديل جوهري في النصوص غيّر تاريخ الإصدار، واجعل تاريخ السريان بعد 7 أيام على الأقل. يظهر للبائعين تنبيه للموافقة.</p><label for="al-v">تاريخ الإصدار</label><input id="al-v" type="date" dir="ltr" value="${esc(s.v)}" ${dis}><label for="al-eff">يسري من</label><input id="al-eff" type="date" dir="ltr" value="${esc(s.eff)}" ${dis}><p role="alert" class="bad" id="al-e"></p><div class="row"><button class="bt bl" ${dis}>حفظ</button><button type="button" class="bt dl" data-go="doc-about">عرض صفحة بيانات المنصة</button></div></form>
<div><div class="pan"><h2>قبل الإطلاق</h2>${steps.map(x => `<div class="li">${IL(x[1] ? 'circle-check' : 'info', 22)}<span class="m">${x[0]}</span><span class="sb ${x[1] ? 'g' : 'w1'}">${x[1] ? 'مضاف' : 'ناقص'}</span></div>`).join('')}<p class="mu" style="margin-top:10px">نصوص الصفحات النظامية مسودات. راجعها مع محامٍ قبل الإطلاق.</p></div>
<div class="pan"><div class="hdr"><h2>بيانات البائعين</h2>${sellers.length ? '<button class="bt dl" id="al-csv" style="width:auto">' + IL('download', 18) + 'تصدير CSV</button>' : ''}</div><p class="mu">النظام يلزم المنصة بجمع بيانات البائعين وتحديثها وتقديمها لوزارة التجارة عند طلبها. مكتملة: ${done} من ${sellers.length}.</p>${sellers.map(x => `<div class="li"><span class="m"><b>${esc(x.name)}</b><small class="mu">${x.legal?.nm ? esc(x.legal.nm) + ' · ' + esc(KIND[x.legal.kind] || '') + ' ' + esc(x.legal.no || '') : 'لم يكمل بياناته'} · ${esc(x.email || '')}</small></span><span class="sb ${x.legal?.nm ? 'g' : 'w1'}">${x.legal?.nm ? 'مكتملة' : 'ناقصة'}</span></div>`).join('')}</div></div></div>`;
};
AW['a-legal'] = () => {
  $('#alg').onsubmit = async e => {
    e.preventDefault(); if (AD.local) return;
    const b = $('button.bt', e.target), v = i => $('#al-' + i).value.trim(), er = m => $('#al-e').textContent = m;
    if (v('cr') && !/^\d{10}$/.test(digits(v('cr')))) return er('رقم السجل التجاري 10 أرقام.');
    if (v('vat') && !vatOk(digits(v('vat')))) return er('الرقم الضريبي 15 رقمًا يبدأ وينتهي بالرقم 3.');
    if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) return er('اكتب بريدًا صحيحًا.');
    if (v('eff') && v('v') && v('eff') < v('v')) return er('تاريخ السريان قبل تاريخ الإصدار.');
    b.disabled = true;
    try { const d = await wapi('act', { a: 'legal', legal: Object.fromEntries([...LGF.map(f => [f[0], v(f[0])]), ['v', v('v')], ['eff', v('eff')]]) }); AD.legal = d.legal; SITE = { ...site0(), ...d.legal }; toast('تم الحفظ'); adm('a-legal'); }
    catch (x) { er(x.message); b.disabled = false; }
  };
  const c = $('#al-csv');
  if (c) c.onclick = () => {
    const rows = [['المتجر', 'الرابط', 'البريد', 'الاسم النظامي', 'النوع', 'رقم السجل أو الوثيقة', 'شهادة التوثيق', 'الرقم الضريبي', 'المدينة', 'العنوان', 'الجوال', 'بريد التواصل', 'الترخيص', 'جهة الترخيص', 'انتهاء الترخيص']];
    for (const u of Object.values(AD.snaps || {})) for (const x of u.stores || []) { const l = x.legal || {}; rows.push([x.name, x.slug, u.email, l.nm, KIND[l.kind] || '', l.no, l.sbc, l.vat, l.city, l.addr, l.ph, l.em, l.lno, l.lby, l.lex]); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n')], { type: 'text/csv' })); a.download = 'zaboon-sellers.csv'; a.click();
  };
};

/* ---------- الأحداث ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-lga],[data-lgr],[data-lgh],[data-lgu],[data-inv],[data-lgp]');
  if (!b) return;
  const d = b.dataset;
  if ('lgr' in d) report(d.lgr);
  else if ('lgh' in d) { const h = HID(); if (Z && !h.includes(Z.store.slug)) h.push(Z.store.slug); try { localStorage.setItem('zaboon-hidden', JSON.stringify(h)); } catch { } toast('أخفينا هذا المتجر عنك'); draw(); }
  else if ('lgu' in d) { try { localStorage.setItem('zaboon-hidden', JSON.stringify(HID().filter(x => x != Z?.store.slug))); } catch { } draw(); }
  else if ('lgp' in d) { document.documentElement.classList.add('prn'); setTimeout(() => { print(); document.documentElement.classList.remove('prn'); }, 50); }
  else if ('inv' in d) { const o = (own?.orders || []).find(x => x.id == d.inv) || (S?.orders || []).find(x => x.id == d.inv); inv(o, own || S); }
  else if (d.lga == 'accept') { b.disabled = true; try { const r = await wapi('consent', { consent: { v: R.lg?.v || LV0, mk: !!R.cons?.mk } }); R.cons = r.consent; save(); toast('شكرًا، تم تسجيل موافقتك'); app(cur); } catch (x) { toast(x.message); b.disabled = false; } }
});
document.addEventListener('change', e => { if (e.target.id == 'lg-ag') H.agree = e.target.checked; });

/* ---------- تذييل الموقع: هوية المنصة ---------- */
const footId = () => { const el = $('#lgid'); if (!el || !SITE) return; const p = [SITE.name, SITE.cr ? 'سجل تجاري ' + SITE.cr : '', SITE.vat ? 'الرقم الضريبي ' + SITE.vat : '', SITE.sbc ? 'توثيق التجارة الإلكترونية ' + SITE.sbc : ''].filter(Boolean); el.textContent = p.join(' · '); el.hidden = !p.length; };
if (!window.ZADM) loadSite().then(footId);

/* ---------- أنماط ---------- */
document.head.insertAdjacentHTML('beforeend', `<style id="legal-css">
#doc{min-height:100vh;padding:20px 16px 60px}
.dcw{max-width:860px;margin:0 auto}
.dch{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}.dch .lg{width:96px;height:40px}
.dchp{padding:12px 16px;margin-bottom:14px}.dcn{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.dcn .chip{min-height:36px;padding:6px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.12);color:inherit}.dcn [aria-current]{background:rgba(255,255,255,.34)}
.ivs{margin-top:12px;padding:14px;border:1px solid rgba(127,140,170,.3);border-radius:16px;background:rgba(127,140,170,.08)}.ivs p{margin:2px 0}
.dca h1{font-size:32px;margin-bottom:4px}.dca h2{font-size:21px;margin:22px 0 8px}.dca p,.dca li{line-height:1.9}.dca ul{padding-inline-start:22px;margin:6px 0}
.dca .lk{display:inline;padding:0;min-height:0;font:inherit;text-decoration:underline}
.dcd{display:grid;gap:10px;margin:14px 0}.dcd div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:10px;padding:10px 0;border-bottom:1px solid var(--ln,#e4e8f0)}.dcd dt{opacity:.8}.dcd dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.ckx{display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:15px;line-height:1.7;cursor:pointer}.ckx input{width:20px;height:20px;min-height:0;flex:none;margin-top:4px;accent-color:#2457E6}.ckx a{color:inherit;text-decoration:underline}
.inv .tbl{width:100%}
html.zios #plans,html.zios .plg,html.zios #b-rn,html.zios [data-noios]{display:none!important}
@media print{html.prn body>*:not(#dlg){display:none!important}html.prn #dlg{position:static;inset:auto;max-height:none;overflow:visible;box-shadow:none;border:0;background:#fff!important;color:#000!important}html.prn #dlg *{color:#000!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important}html.prn .noprint{display:none!important}html.prn #dlg::backdrop{background:#fff}}
</style>`);

window.LEG = { v: () => SITE?.v || LV0, has: k => Object.hasOwn(DOCS, k), doc, foot, pnote, ck, ckOk, sellOk, ok: legalOk, flagged, snapInv, inv, hid: slug => HID().includes(slug), hidPage, ios: () => IOS, site: loadSite };
}
