// المحتوى الأساسي للمنصة: تصنيفات، باقات، صفحات، أقسام الرئيسية
export const CATS: [string, string, string, string, string, string, string, [string, string, string][]][] = [
  ['ebooks', 'الكتب الإلكترونية وPDF', 'E-books and PDFs', 'أدلة وكتب عملية جاهزة للقراءة والطباعة', 'Practical guides, ready to read or print', 'BookOpen', 'book', [['business-books', 'أعمال وريادة', 'Business'], ['self-dev', 'تطوير الذات', 'Self development'], ['cooking', 'طبخ ووصفات', 'Cooking']]],
  ['canva', 'قوالب Canva', 'Canva templates', 'قوالب تعدّلها من المتصفح دون خبرة تصميم', 'Edit in the browser, no design skills needed', 'LayoutTemplate', 'canva', [['social-posts', 'منشورات التواصل', 'Social posts'], ['invitations', 'دعوات ومناسبات', 'Invitations']]],
  ['fonts', 'الخطوط العربية', 'Arabic fonts', 'خطوط عناوين ونصوص برخص واضحة', 'Display and text fonts with clear licences', 'Type', 'font', [['display-fonts', 'خطوط عناوين', 'Display'], ['text-fonts', 'خطوط نصوص', 'Text']]],
  ['powerpoint', 'قوالب PowerPoint', 'PowerPoint templates', 'عروض جاهزة لخطط العمل والدروس', 'Decks for plans, pitches and lessons', 'Presentation', 'slides', []],
  ['design', 'التصميم والجرافيك', 'Graphic design', 'هويات وشعارات وعناصر بصرية', 'Identities, logos and visual assets', 'Palette', 'graphic', [['brand-kits', 'هويات بصرية', 'Brand kits'], ['icons', 'أيقونات', 'Icons']]],
  ['images', 'الصور والرسومات', 'Photos and illustrations', 'صور ورسومات بترخيص استخدام', 'Licensed photos and drawings', 'Image', 'photo', []],
  ['adobe', 'ملفات Photoshop وIllustrator', 'Photoshop and Illustrator', 'ملفات مفتوحة وموك أب بطبقات منظمة', 'Layered source files and mockups', 'PenTool', 'psd', [['mockups', 'موك أب', 'Mockups']]],
  ['video', 'المونتاج والفيديو', 'Video editing', 'انتقالات ومقدمات وقوالب مونتاج', 'Transitions, intros and edit templates', 'Clapperboard', 'video', []],
  ['sfx', 'المؤثرات الصوتية', 'Sound effects', 'أصوات نظيفة للفيديو والتطبيقات', 'Clean sounds for video and apps', 'AudioLines', 'sfx', []],
  ['music', 'الموسيقى والملفات الصوتية', 'Licensed music and audio', 'مقطوعات أصلية برخص استخدام', 'Original tracks with usage licences', 'Music', 'music', []],
  ['web', 'قوالب المواقع', 'Website templates', 'قوالب متجاوبة تدعم العربية', 'Responsive templates with Arabic support', 'PanelsTopLeft', 'web', []],
  ['code', 'الأكواد والبرمجيات', 'Code and software', 'أنظمة ومكوّنات برمجية موثّقة', 'Documented systems and components', 'Code', 'code', []],
  ['plugins', 'إضافات وملحقات', 'Plugins and extensions', 'إضافات للمتاجر والبرامج', 'Add-ons for stores and apps', 'Puzzle', 'plugin', []],
  ['ai', 'أدوات الذكاء الاصطناعي', 'AI tools', 'أوامر وقوالب عمل جاهزة', 'Prompts and ready workflows', 'Bot', 'ai', []],
  ['courses', 'الدورات التعليمية', 'Courses', 'دورات مسجّلة تتعلمها بسرعتك', 'Recorded courses at your own pace', 'GraduationCap', 'course', []],
  ['worksheets', 'الملفات التعليمية', 'Learning materials', 'أوراق عمل وملخصات للمعلم والطالب', 'Worksheets and summaries', 'ClipboardList', 'sheet', []],
  ['excel', 'قوالب Excel', 'Excel templates', 'جداول مالية وإدارية بمعادلات جاهزة', 'Finance and admin sheets with formulas', 'FileSpreadsheet', 'excel', []],
  ['notion', 'قوالب Notion', 'Notion templates', 'مساحات عمل منظمة للأفراد والفرق', 'Organised workspaces for people and teams', 'NotebookPen', 'notion', []],
  ['business', 'أدوات الأعمال والإنتاجية', 'Business and productivity', 'حقائب ونماذج تختصر وقتك', 'Kits and forms that save time', 'ChartColumn', 'tools', []],
  ['other', 'منتجات رقمية متنوعة', 'Other digital products', 'كل ما لا يندرج تحت تصنيف آخر', 'Everything else', 'Package', 'misc', []],
];
export const PLANS = [
  { code: 'free', nameAr: 'المجانية', nameEn: 'Free', descriptionAr: 'متجرك الأول بلا رسوم شهرية', descriptionEn: 'Your first store, no monthly fee', price: 0, maxProducts: 10, commissionBps: null, advancedReports: false, marketingTools: false, promoted: false, position: 0 },
  { code: 'pro', nameAr: 'الاحترافية', nameEn: 'Pro', descriptionAr: 'كوبونات وتقارير متقدمة ومنتجات أكثر', descriptionEn: 'Coupons, advanced reports, more products', price: 4900, maxProducts: 200, commissionBps: 800, advancedReports: true, marketingTools: true, promoted: false, position: 1 },
  { code: 'premium', nameAr: 'المميزة', nameEn: 'Premium', descriptionAr: 'كل مزايا الاحترافية مع ظهور ترويجي موسوم وعمولة أقل', descriptionEn: 'Everything in Pro, labelled promotion and a lower fee', price: 12900, maxProducts: null, commissionBps: 600, advancedReports: true, marketingTools: true, promoted: true, position: 2 },
];
export const BANNERS = [
  { titleAr: 'اكتشف منتجات رقمية تستحق التجربة', titleEn: 'Discover digital products worth trying', textAr: 'قوالب وخطوط وكتب ودورات من صنّاع عرب، تصلك ملفاتها بعد الدفع مباشرة.', textEn: 'Templates, fonts, books and courses by Arab makers, delivered right after payment.', ctaAr: 'استكشف السوق', ctaEn: 'Explore the market', href: '/explore', scene: 'market', theme: 'royal', position: 0 },
  { titleAr: 'حوّل إبداعك إلى مصدر دخل', titleEn: 'Turn your craft into income', textAr: 'افتح متجرك، ارفع ملفاتك، واترك لنا الدفع والتسليم وحماية التحميل.', textEn: 'Open a store and upload your files. We handle payment, delivery and protection.', ctaAr: 'ابدأ البيع', ctaEn: 'Start selling', href: '/sell', scene: 'crown', theme: 'ink', position: 1 },
  { titleAr: 'أفكارك تستحق أن تُباع', titleEn: 'Your ideas deserve buyers', textAr: 'من ورقة عمل واحدة إلى مكتبة كاملة، لكل منتج مشترٍ يبحث عنه.', textEn: 'From one worksheet to a full library, someone is looking for it.', ctaAr: 'كيف تعمل المنصة؟', ctaEn: 'How it works', href: '/page/how', scene: 'fan', theme: 'light', position: 2 },
];
export const SECTIONS: [string, string, string, string, string][] = [
  ['perks', 'مزايا زَبون', 'Why ZABOON', '', ''],
  ['categories', 'تسوّق حسب التصنيف', 'Shop by category', 'ابدأ بما تحتاجه اليوم', 'Start with what you need today'],
  ['best', 'الأكثر مبيعًا', 'Best sellers', 'ترتيب فعلي بحسب عدد المبيعات', 'Ranked by actual sales'],
  ['picks', 'مختارات زَبون', 'ZABOON picks', 'يختارها فريقنا بعد تجربتها', 'Chosen by our team after trying them'],
  ['new', 'وصل حديثًا', 'New arrivals', '', ''],
  ['deals', 'عروض لا تفوّت', 'Deals', 'أسعار مخفّضة لمدة محددة', 'Reduced for a limited time'],
  ['foryou', 'منتجات حسب اهتماماتك', 'Picked for you', 'بناءً على تصفحك ومفضلتك ومشترياتك', 'Based on what you view, save and buy'],
  ['stores', 'متاجر تستحق الزيارة', 'Stores worth a visit', '', ''],
  ['trending', 'الأكثر رواجًا', 'Trending', 'الأعلى مشاهدة ومبيعًا خلال أسبوعين', 'Most viewed and bought in two weeks'],
  ['audience', 'اكتشف حسب الاستخدام', 'Browse by use', '', ''],
  ['free', 'منتجات مجانية', 'Free products', 'حمّلها وجرّبها دون دفع', 'Download and try, nothing to pay'],
  ['reviews', 'آراء العملاء', 'What buyers say', 'كل رأي مرتبط بعملية شراء فعلية', 'Every review is tied to a purchase'],
  ['sell', 'لديك ملف يستحق أن يُباع؟', 'Have a file worth selling?', 'متجر برابطك الخاص، وعمولة واضحة، ورصيد تتابعه لحظة بلحظة.', 'Your own store link, a clear fee, and a balance you can follow.'],
  ['newsletter', 'جديد زَبون في بريدك', 'ZABOON in your inbox', 'منتجات مختارة وعروض، دون إزعاج.', 'Selected products and deals, kept brief.'],
];
export const PAGES: [string, string, string, string, string][] = [
  ['about', 'عن زَبون', 'About ZABOON', `زَبون سوق عربي للمنتجات الرقمية. يجمع صنّاع القوالب والخطوط والكتب والأكواد بمن يحتاج إليها.

## ما الذي نؤمن به
الزبون هو صاحب القرار، ولذلك يحمل شعارنا تاجه. نعرض السعر كاملًا، ونوضّح ما يتضمنه كل منتج وترخيصه قبل الدفع.

## ماذا نفعل
- نراجع كل متجر وكل منتج قبل نشره.
- نسلّم الملفات بروابط محمية ومؤقتة.
- نحسب مستحقات البائع من كل عملية بوضوح.`, `ZABOON is an Arabic-first marketplace for digital products. It connects the people who make templates, fonts, books and code with the people who need them.

## What we believe
The customer decides, which is why our mark wears the crown. We show the full price, what is included and the licence before you pay.

## What we do
- We review every store and product before it goes live.
- We deliver files through protected, temporary links.
- We account for every seller's earnings clearly.`],
  ['how', 'كيف تعمل المنصة؟', 'How it works', `## للمشتري
- ابحث عن المنتج وراجع محتوياته وترخيصه وتقييماته.
- أضفه إلى السلة وادفع بالوسيلة المتاحة لك.
- افتح «مكتبتي الرقمية» وحمّل ملفاتك. تبقى المشتريات محفوظة في حسابك.

## للبائع
- قدّم طلب فتح متجر، ونراجعه قبل الموافقة.
- ارفع المنتج وملفاته وحدّد سعره وترخيصه، ثم أرسله للمراجعة.
- بعد كل عملية بيع تُحسب عمولة المنصة ويُضاف صافي المبلغ إلى رصيدك المعلّق، ثم يصبح متاحًا للسحب بعد انتهاء مدة الحجز.`, `## Buying
- Find a product and check its contents, licence and reviews.
- Add it to your cart and pay with an available method.
- Open your library and download. Purchases stay in your account.

## Selling
- Apply for a store. We review each application.
- Upload a product and its files, set price and licence, then submit it for review.
- After each sale the platform fee is calculated and the net amount joins your pending balance. It becomes available once the holding period ends.`],
  ['help', 'مركز المساعدة', 'Help centre', `## لم أجد ملفي بعد الدفع
افتح «مكتبتي الرقمية» من حسابك. إن ظهرت حالة الطلب «بانتظار الدفع» فهذا يعني أن تأكيد البنك لم يصل بعد، وتتحدث الصفحة تلقائيًا.

## انتهت صلاحية رابط التحميل
روابط التحميل مؤقتة لحماية الملفات. ارجع إلى مكتبتك واضغط «تحميل» للحصول على رابط جديد.

## الملف لا يفتح أو لا يطابق الوصف
افتح تفاصيل الطلب واضغط «مشكلة في الطلب». اشرح ما حدث ونراجعه معك ومع البائع.

## أريد فتح متجر
من زر «ابدأ البيع» في أعلى الصفحة. تحتاج إلى رقم آيبان سعودي باسمك أو باسم منشأتك.`, `## I cannot find my file after paying
Open your library from your account. If the order says "Awaiting payment", the bank has not confirmed yet. The page updates by itself.

## My download link expired
Links are temporary to protect files. Go back to your library and press Download for a new one.

## The file does not open or differs from its description
Open the order and choose "Problem with this order". Tell us what happened and we will review it with the seller.

## I want to open a store
Use "Start selling" at the top. You need a Saudi IBAN in your name or your business name.`],
  ['faq', 'الأسئلة الشائعة', 'FAQ', `## هل أحتاج حسابًا للشراء؟
نعم، لأن مشترياتك تُحفظ في مكتبتك وتعود إليها متى شئت.

## كم مرة أستطيع تحميل الملف؟
بحسب سياسة كل منتج، وتجدها في صفحته قبل الشراء.

## هل أحصل على التحديثات؟
إذا كُتب في صفحة المنتج «يشمل التحديثات» فستظهر النسخ الجديدة في مكتبتك.

## هل أستطيع استخدام المنتج تجاريًا؟
راجع نوع الترخيص: شخصي، أو تجاري، أو موسّع. ويشرح كل منتج حدود استخدامه.

## متى تصل أرباحي كبائع؟
يبقى صافي البيع معلّقًا خلال مدة الحجز الموضّحة في محفظتك، ثم تطلب سحبه إلى حسابك البنكي.`, `## Do I need an account to buy?
Yes. Purchases live in your library so you can return to them any time.

## How many times can I download?
It depends on the product. The limit is shown before you buy.

## Do I get updates?
If the page says "Updates included", new versions appear in your library.

## Can I use a product commercially?
Check the licence: personal, commercial or extended. Each product explains its limits.

## When do sellers get paid?
Net earnings stay pending for the holding period shown in your wallet. After that you can withdraw to your bank account.`],
  ['terms', 'الشروط والأحكام', 'Terms of use', `باستخدامك زَبون فأنت توافق على هذه الشروط.

## دور المنصة
زَبون وسيط يتيح للبائعين عرض منتجاتهم الرقمية. البائع هو المسؤول عن منتجه ومحتواه ودعمه، وتتولى المنصة مراجعة النشر وتحصيل المبلغ وتسليم الملفات.

## الحساب
- قدّم بيانات صحيحة وحافظ على سرية كلمة المرور.
- أنت مسؤول عن النشاط الذي يتم من حسابك.
- يحق لنا إيقاف حساب يخالف الشروط مع بيان السبب.

## الشراء
- السعر المعروض هو السعر النهائي بالريال السعودي شاملًا ما ينطبق من ضرائب.
- يكتمل الطلب عند تأكيد مزود الدفع، ثم تصبح الملفات متاحة في مكتبتك.
- تحصل على ترخيص استخدام بحسب نوعه، ولا تنتقل إليك ملكية المنتج.

## الاستخدام الممنوع
- إعادة بيع الملفات أو نشرها دون ترخيص يسمح بذلك.
- محاولة تجاوز حماية الملفات أو الأنظمة.
- رفع محتوى مخالف للأنظمة أو منتهك لحقوق الآخرين.

## النظام المطبّق
تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص جهاتها القضائية بالنزاعات. ولا ينتقص أي بند هنا من حق يقرّه النظام للمستهلك.`, `By using ZABOON you agree to these terms.

## Our role
ZABOON is an intermediary where sellers list digital products. The seller is responsible for the product, its content and support. We review listings, collect payment and deliver files.

## Your account
- Give accurate details and keep your password private.
- You are responsible for activity on your account.
- We may suspend an account that breaks these terms, stating the reason.

## Buying
- Displayed prices are final, in Saudi riyals, including applicable taxes.
- An order completes when the payment provider confirms it. Files then appear in your library.
- You receive a licence to use the product, not ownership of it.

## Not allowed
- Reselling or publishing files without a licence that permits it.
- Trying to bypass file or system protection.
- Uploading unlawful or infringing content.

## Governing law
These terms follow the laws of the Kingdom of Saudi Arabia and its courts. Nothing here reduces a right the law gives consumers.`],
  ['privacy', 'سياسة الخصوصية', 'Privacy policy', `توضح هذه السياسة ما نجمعه من بيانات ولماذا، بما يتوافق مع نظام حماية البيانات الشخصية في المملكة.

## ما نجمعه
- بيانات الحساب: الاسم والبريد ورقم الجوال إن أضفته.
- بيانات الطلبات والتحميلات، ومنها عنوان الإنترنت لحماية الملفات.
- بيانات البائع: الاسم النظامي ورقم السجل أو الوثيقة والآيبان، ويُخزَّن الآيبان مشفّرًا.
- سجل التصفح داخل المنصة لتقديم توصيات مناسبة.

## ما لا نجمعه
لا نخزّن أرقام البطاقات البنكية. يعالجها مزود الدفع مباشرة.

## ملفات الارتباط
نستخدم ملفات ضرورية لتسجيل الدخول والسلة واللغة، ومعرّف زائر مجهول للتوصيات. لا نستخدم ملفات إعلانية من أطراف أخرى.

## مع من نشاركها
مع مزود الدفع ومزودي الاستضافة والبريد بالقدر اللازم للخدمة، ومع الجهات المختصة عند وجود إلزام نظامي. ولا نبيع بياناتك.

## حقوقك
لك أن تطلب الاطلاع على بياناتك أو تصحيحها أو الحصول على نسخة منها أو إتلافها، وأن تسحب موافقتك على الرسائل التسويقية. راسلنا من صفحة التواصل.

## مدة الحفظ
نحتفظ بالبيانات ما دام حسابك قائمًا، وبسجلات المعاملات المالية للمدة التي تتطلبها الأنظمة.`, `This policy explains what we collect and why, in line with the Saudi Personal Data Protection Law.

## What we collect
- Account details: name, email, and phone if you add it.
- Orders and downloads, including IP address, to protect files.
- Seller details: legal name, registration number and IBAN. The IBAN is stored encrypted.
- On-site browsing, to make relevant recommendations.

## What we do not collect
We never store card numbers. The payment provider handles them directly.

## Cookies
We use cookies needed for sign-in, cart and language, plus an anonymous visitor ID for recommendations. No third-party advertising cookies.

## Who we share it with
The payment, hosting and email providers, only as needed, and authorities where the law requires. We do not sell your data.

## Your rights
You can ask to see, correct, receive a copy of, or destroy your data, and withdraw consent to marketing. Write to us from the contact page.

## How long we keep it
While your account exists. Financial records are kept for as long as the law requires.`],
  ['sellers', 'اتفاقية البائعين', 'Seller agreement', `## الأهلية
يشترط أن يكون البائع مخوّلًا نظامًا بممارسة البيع، وأن يقدّم بيانات صحيحة. وقد نطلب سجلًا تجاريًا أو وثيقة عمل حر بحسب طبيعة النشاط.

## مسؤولية المحتوى
- تملك المنتج أو تملك حق بيعه.
- يطابق الوصف والصور ما يستلمه المشتري.
- توضّح الترخيص ومتطلبات التشغيل.
- يكون التخفيض حقيقيًا، وتعرض المنصة أقل سعر سابق للمنتج.

## العمولة والمستحقات
- تُخصم عمولة المنصة من كل عملية بيع بالنسبة الظاهرة في لوحة البائع.
- يبقى الصافي معلّقًا خلال مدة الحجز لتغطية الاستردادات، ثم يصبح متاحًا للسحب.
- يُخصم صافي العملية من رصيدك عند استردادها.

## الالتزامات الضريبية والنظامية
أنت مسؤول عن التزاماتك الضريبية والنظامية الناتجة عن مبيعاتك.

## الإيقاف
قد نوقف منتجًا أو متجرًا عند المخالفة مع إبلاغك بالسبب، ولك أن تعترض بتذكرة دعم. ويحتفظ المشترون السابقون بحق الوصول إلى ما اشتروه ما لم يكن مخالفًا للنظام.`, `## Eligibility
Sellers must be legally able to trade and must give accurate details. We may ask for a commercial registration or freelance document.

## Your content
- You own the product or have the right to sell it.
- The description and images match what buyers receive.
- The licence and requirements are clear.
- Discounts are genuine. The platform shows the product's previous lowest price.

## Fees and earnings
- The platform fee shown in your dashboard is deducted from each sale.
- The net amount stays pending during the holding period to cover refunds, then becomes available.
- If a sale is refunded, its net amount is deducted from your balance.

## Tax and legal duties
You are responsible for the tax and legal duties that arise from your sales.

## Suspension
We may suspend a product or store that breaks these rules and will tell you why. You can appeal with a support ticket. Earlier buyers keep access unless the content is unlawful.`],
  ['digital', 'سياسة المنتجات الرقمية', 'Digital products policy', `## التسليم
تُسلَّم المنتجات إلكترونيًا في «مكتبتي الرقمية» بعد تأكيد الدفع. لا يوجد شحن لأي منتج مادي.

## التراخيص
- شخصي: لاستخدامك أنت، دون مشاريع تجارية.
- تجاري: لمشاريعك ومشاريع عملائك، دون إعادة بيع الملف نفسه.
- موسّع: يشمل منتجات تُباع بكميات ويكون عملك فيها إضافة جوهرية.

وإذا أضاف البائع تفاصيل خاصة فهي المعتمدة.

## منتجات غير مقبولة
- حسابات أو اشتراكات مشتركة أو مفاتيح مجهولة المصدر.
- محتوى مقرصن أو مخالف للأنظمة والآداب العامة.
- برمجيات ضارة أو أدوات اختراق.
- حلول واجبات أو اختبارات بقصد الغش.

## التحديثات
يوضّح كل منتج إن كان يشمل الإصدارات الجديدة، ويظهر سجل التحديثات في صفحته.`, `## Delivery
Products arrive in your library once payment is confirmed. Nothing is shipped.

## Licences
- Personal: for your own use, not commercial projects.
- Commercial: for your projects and your clients', without reselling the file itself.
- Extended: includes products sold in quantity where your work adds real value.

Where a seller adds specific terms, those apply.

## Not accepted
- Shared accounts or subscriptions, or keys of unknown origin.
- Pirated or unlawful content.
- Malware or hacking tools.
- Assignment or exam answers meant for cheating.

## Updates
Each product says whether new versions are included and shows its update log.`],
  ['refund', 'سياسة الاسترداد', 'Refund policy', `## المحتوى الرقمي والعدول عن الشراء
عند الدفع نطلب موافقتك الصريحة على توفير المحتوى فورًا، ونوضّح لك أن حق العدول دون سبب يسقط بعدها. وإن لم تُقدَّم هذه الموافقة فلا يكتمل الطلب.

## متى نعيد المبلغ
- الملف تالف أو لا يمكن تحميله ولم يعالج البائع المشكلة.
- المنتج يختلف جوهريًا عن وصفه.
- سُحب المبلغ مرتين عن الطلب نفسه.
- المنتج منتهك لحقوق طرف آخر أو مخالف للأنظمة.

## كيف تطلب الاسترداد
افتح الطلب واضغط «مشكلة في الطلب»، واشرح ما حدث وأرفق ما يثبته. نراجع الطلب ونبلغك بالقرار.

## كيف يعود المبلغ
يعود إلى وسيلة الدفع نفسها. نرسل طلب الاسترداد إلى مزود الدفع عند الموافقة، وتختلف مدة ظهوره بحسب البنك. ويتوقف حق تحميل المنتج بعد الاسترداد.

لا تمس هذه السياسة أي حق يقرّه لك النظام.`, `## Digital content and changing your mind
At checkout we ask for your explicit agreement to immediate delivery and tell you that the right to withdraw without a reason then ends. Without that agreement the order cannot complete.

## When we refund
- The file is corrupt or cannot be downloaded and the seller did not fix it.
- The product differs materially from its description.
- You were charged twice for one order.
- The product infringes someone's rights or the law.

## How to ask
Open the order, choose "Problem with this order", explain what happened and attach evidence. We review it and tell you the decision.

## How the money returns
To the same payment method. We send the refund to the payment provider on approval. Timing then depends on your bank. Download access ends after a refund.

This policy does not affect any right the law gives you.`],
  ['ip', 'سياسة الملكية الفكرية', 'Intellectual property', `## ملكية المحتوى
يحتفظ كل بائع بملكية منتجاته، ويمنح المشتري ترخيص استخدام بحسب نوعه. ويمنح البائع المنصة حق عرض المنتج ومعايناته لغرض بيعه.

## العلامات والشعارات
لا يجوز بيع منتج يستخدم علامة تجارية أو شخصية محمية دون إذن مالكها.

## المحتوى المولّد بالذكاء الاصطناعي
على البائع أن يوضّح في الوصف إن كان المنتج مولّدًا كليًا أو جزئيًا بأدوات الذكاء الاصطناعي.

## تكرار المخالفة
نوقف المتجر الذي تتكرر منه مخالفات الملكية الفكرية.`, `## Ownership
Sellers keep ownership of their products and grant buyers a licence. Sellers allow us to display the product and previews in order to sell it.

## Trademarks
Products may not use a protected mark or character without the owner's permission.

## AI-generated content
Sellers must say in the description when a product is fully or partly AI-generated.

## Repeat infringement
Stores that infringe repeatedly are suspended.`],
  ['copyright', 'سياسة حقوق النشر', 'Copyright policy', `إذا وجدت عملك معروضًا دون إذنك فأبلغنا من صفحة «الإبلاغ عن منتج مخالف».

## ما نحتاجه في البلاغ
- رابط المنتج في زَبون.
- وصف العمل الأصلي وما يثبت ملكيتك له.
- وسيلة تواصل معك.
- إقرار بأن المعلومات صحيحة.

## ماذا يحدث بعد البلاغ
نراجع البلاغ، وقد نوقف المنتج خلال المراجعة ونبلغ البائع. وللبائع أن يقدّم ما يثبت حقه، ثم نبلغ الطرفين بالقرار. ولا يمنعك ذلك من اللجوء إلى الجهة المختصة.`, `If your work is listed without permission, tell us from the "Report a product" page.

## What to include
- The product link on ZABOON.
- A description of the original work and proof that it is yours.
- A way to contact you.
- A statement that the information is true.

## What happens next
We review the report, may suspend the product meanwhile, and inform the seller, who can provide evidence. We then tell both sides our decision. You can still go to the competent authority.`],
];
