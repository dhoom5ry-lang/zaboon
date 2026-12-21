"""اختبار شامل عبر متصفح حقيقي. يحتاج خادمًا يعمل على BASE وقاعدة بيانات اختبار (PAYMENT_PROVIDER=sandbox)."""
import os, re, json, time, random, zipfile, io, sys, subprocess, concurrent.futures
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); DB = os.environ['DATABASE_URL']
ADMIN = (os.environ['ADMIN_EMAIL'], os.environ['ADMIN_PASSWORD'])
T = str(int(time.time())); ok = 0; bad = []
def sql(q): return subprocess.run(['psql', DB, '-tAc', q], capture_output=True, text=True, check=True).stdout.strip()
def check(name, cond, info=''):
    global ok
    if cond: ok += 1; print('  ok ', name)
    else: bad.append(name); print('FAIL', name, info)
def iban():
    b = ''.join(random.choice('0123456789') for _ in range(20)); n = int(b + '281000'); return f"SA{98 - n % 97:02d}{b}"
def make(p, size):
    with zipfile.ZipFile(p, 'w') as z: z.writestr('product.bin', os.urandom(size)); z.writestr('readme.txt', 'hello')
def png(p):
    from PIL import Image; Image.effect_noise((900, 675), 60).convert('RGB').save(p)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    errs = []
    def ctx(**k):
        c = b.new_context(base_url=BASE, accept_downloads=True, viewport={'width': 1280, 'height': 900}, **k); p = c.new_page(); p.set_default_timeout(15000)
        p.on('console', lambda m: errs.append(f'{p.url}: {m.text[:200]}') if m.type == 'error' and 'Failed to load resource' not in m.text else None); p.on('pageerror', lambda e: errs.append(f'{p.url}: {e}'))
        return c, p
    def submit(p, text): p.locator('main').get_by_role('button', name=text, exact=True).first.click()
    def login(p, e, w):
        p.goto('/login'); p.fill('main input[name=email]', e); p.fill('main input[name=password]', w); submit(p, 'تسجيل الدخول'); p.wait_for_url(lambda u: '/login' not in u)
    def register(p, name, e):
        p.goto('/register'); p.fill('input[name=name]', name); p.fill('main input[name=email]', e); p.fill('input[name=password]', 'Test-pass-2026'); p.check('input[name=terms]'); submit(p, 'إنشاء الحساب'); p.wait_for_url(BASE + '/market')
        # الشراء يحتاج رقم جوال: نسجّله (بدون رسائل الجوال يكفي الرقم)
        p.goto('/account/phone?next=/market'); p.fill('input[name=phone]', '5' + str(random.randint(10**7, 10**8 - 1))); submit(p, 'حفظ ومتابعة'); p.wait_for_url(BASE + '/market')
    sc, s = ctx(); bc, u = ctx(); ac, a = ctx()
    se, be = f's{T}@t.test', f'b{T}@t.test'; title = f'قالب اختبار شامل {T}'

    print('1-2 الحسابات')
    register(s, 'سارة البائعة', se); check('1 تسجيل مستخدم جديد', sql(f"select count(*) from \"User\" where email='{se}'") == '1')
    s.goto('/account'); s.locator('main').get_by_role('button', name='تسجيل الخروج').last.click(); s.wait_for_url(BASE + '/'); s.goto('/account'); check('2 الخروج يمنع صفحة الحساب', '/login' in s.url, s.url)
    login(s, se, 'Test-pass-2026'); s.goto('/account'); check('2 الدخول يعيدها', s.url.endswith('/account'))
    s.goto('/admin'); check('مستخدم عادي لا يفتح الإدارة', '/denied' in s.url, s.url)
    s.goto('/seller/products'); check('غير البائع لا يفتح لوحة البائع', '/seller/apply' in s.url, s.url)

    print('3-4 البائع')
    s.goto('/seller/apply'); s.fill('input[name=name]', f'متجر سارة {T}'); s.fill('input[name=slug]', f'sarah-{T}'); s.locator('[aria-live] .text-good').wait_for(); s.get_by_role('button', name='التالي').click(); s.get_by_role('button', name='تخطّي').click(); s.fill('input[name=legalName]', 'سارة بنت أحمد'); s.fill('input[name=phone]', '0551234567'); s.fill('input[name=iban]', 'SA1234'); s.fill('input[name=ibanName]', 'سارة بنت أحمد'); s.check('input[name=terms]')
    submit(s, 'إنشاء المتجر'); s.get_by_role('alert').filter(has_text='الآيبان').wait_for(); check('آيبان خاطئ مرفوض، والنموذج لم يُمسح', s.input_value('input[name=legalName]') == 'سارة بنت أحمد')
    ib = iban(); s.fill('input[name=iban]', ib); submit(s, 'إنشاء المتجر'); s.wait_for_url('**/seller/apply?sent=1'); s.get_by_text('نراجع بيانات التوثيق').first.wait_for(); check('3 تقديم طلب بائع', True)
    check('الآيبان مشفّر في القاعدة', ib not in sql(f"select \"ibanEncrypted\" from \"Store\" where slug='sarah-{T}'"))
    s.goto('/seller/products/new'); check('بائع معلّق لا يضيف منتجات', '/seller/apply' in s.url)
    login(a, *ADMIN); a.goto('/admin/sellers?tab=PENDING'); a.locator('li.card').filter(has_text=f'سارة {T}').get_by_role('button', name='موافقة').click(); a.get_by_text('نُفّذ القرار').first.wait_for(); check('4 موافقة المدير', sql(f"select status from \"Store\" where slug='sarah-{T}'") == 'APPROVED')

    print('5-8 المنتج')
    bad_names = lambda p: p.evaluate("[...document.querySelectorAll('main form [aria-invalid=true]')].map(e => e.name || e.dataset.field)")
    s.goto('/seller/products/new'); submit(s, 'حفظ ومتابعة'); s.locator('[aria-invalid=true]').first.wait_for(); s.wait_for_timeout(900)
    check('الأخطاء تظهر معًا على حقولها', bad_names(s) == ['title', 'categoryId', 'summary', 'description', 'price'], bad_names(s))
    box = s.locator('input[name=title]').bounding_box(); check('ينتقل إلى أول حقل خاطئ', s.evaluate('document.activeElement.name') == 'title' and 100 < box['y'] < 800, box)
    check('الرسالة تحت الحقل', s.locator('label:has(input[name=title]) .field-error').inner_text() == 'اسم المنتج: هذا الحقل مطلوب')
    s.screenshot(path='/tmp/err1.png'); s.fill('input[name=title]', 'اسم جديد'); check('اللون يختفي عند التعديل', 'title' not in bad_names(s) and len(bad_names(s)) == 4)
    check('الباقة مقفلة مع شرح قبل نشر منتجين', s.locator('input[value=BUNDLE]').is_disabled() and s.get_by_text('الباقة تجمع منتجين أو أكثر').is_visible())
    s.goto('/seller/products/new'); s.fill('input[name=title]', title); s.select_option('select[name=categoryId]', label='قوالب Excel'); s.fill('input[name=summary]', 'منتج للتحقق من رحلة الشراء كاملة'); s.fill('textarea[name=description]', 'وصف تفصيلي كافٍ لمنتج الاختبار الشامل في المنصة.'); s.fill('input[name=price]', '٥٠'); submit(s, 'حفظ ومتابعة'); s.wait_for_url(re.compile(r'/seller/products/c\w+\?new=1'))
    pid = re.search(r'/products/(c\w+)', s.url)[1]; check('5 إضافة منتج (بأرقام عربية للسعر)', sql(f"select price from \"Product\" where id='{pid}'") == '5000')
    submit(s, 'إرسال للمراجعة'); s.get_by_text('ارفع ملفًا رقميًا واحدًا').first.wait_for(); check('لا إرسال بلا ملف', True)
    make('/tmp/e2e.zip', 11 * 1024 * 1024); png('/tmp/e2e.png'); open('/tmp/fake.pdf', 'wb').write(b'MZ' + b'\0' * 500)
    with zipfile.ZipFile('/tmp/evil.zip', 'w') as z: z.writestr('setup.exe', 'x')
    files = s.locator('input[type=file]').nth(1)
    files.set_input_files('/tmp/fake.pdf'); s.get_by_text('لا يطابق امتداده').first.wait_for(); check('ملف منتحل الامتداد مرفوض', True)
    files.set_input_files('/tmp/evil.zip'); s.get_by_text('لأسباب أمنية').first.wait_for(); check('أرشيف يحوي ملفًا تنفيذيًا مرفوض', True)
    cut = {'n': 0}
    def flaky(route):
        cut['n'] += 1
        route.abort() if cut['n'] in (2, 3) else route.continue_()
    s.route('**/api/uploads/*?part=*', flaky); files.set_input_files('/tmp/e2e.zip'); s.locator('li').filter(has_text='e2e.zip').get_by_text('بانتظار الموافقة').first.wait_for(timeout=60000); s.unroute('**/api/uploads/*?part=*')
    check('6 رفع ملف 11 م.ب مجزّأ مع انقطاع واستكمال', cut['n'] == 5 and sql(f"select f.status from \"StoredFile\" f join \"ProductFile\" p on p.\"fileId\"=f.id where p.\"productId\"='{pid}'") == 'READY', cut)
    s.locator('input[type=file]').first.set_input_files('/tmp/e2e.png'); s.get_by_text('الغلاف', exact=True).first.wait_for(timeout=30000); check('رفع صورة معاينة', True)
    submit(s, 'إرسال للمراجعة'); s.get_by_text('نراجعه الآن').first.wait_for()
    slug = sql(f"select slug from \"Product\" where id='{pid}'")
    r = u.request.get(f'/product/{slug}'); check('المنتج غير المعتمد لا يظهر للزوار', r.status == 404 or title not in r.text(), r.status)
    a.goto('/admin/products?tab=review'); a.locator('li.card').filter(has_text=T).get_by_role('button', name='موافقة ونشر').click(); a.get_by_text('تم', exact=True).first.wait_for(); check('7 الموافقة على المنتج', sql(f"select status from \"Product\" where id='{pid}'") == 'APPROVED')
    u.goto(f'/store/sarah-{T}'); check('8 ظهوره في المتجر', u.get_by_text(title).count() > 0)

    print('9-16 الشراء')
    u.goto('/explore?q=' + f'قوالب اختبار {T}'.replace('قوالب', 'قالب')); check('9 البحث عن المنتج', u.locator('article').filter(has_text=T).count() == 1)
    u.goto('/explore?q=تصمبم'); check('البحث يتحمل الخطأ الإملائي', u.locator('article').count() > 0)
    u.goto(f'/product/{slug}'); u.locator('aside').get_by_role('button', name='أضف للسلة').click(); u.get_by_text('أُضيف إلى السلة').first.wait_for(); check('10 إضافة زائر للسلة', True)
    fid = sql(f"select \"fileId\" from \"ProductFile\" where \"productId\"='{pid}'")
    check('ملف المنتج غير متاح من مسار الصور', u.request.get(f'/api/img/{fid}').status == 404); check('رابط تحميل مزوّر مرفوض', u.request.get('/api/download/abc.def').status == 410)
    register(u, 'بدر المشتري', be); u.goto('/cart'); check('السلة انتقلت للحساب بعد التسجيل', u.get_by_text(title).count() > 0)
    submit(u, 'ادفع 50 ر.س'); u.get_by_role('alert').filter(has_text='وافق على بدء').wait_for(); check('لا دفع دون موافقة المحتوى الرقمي', True)
    u.check('input[name=consent]'); submit(u, 'ادفع 50 ر.س'); u.wait_for_url('**/sandbox/pay/**')
    uid = sql(f"select id from \"User\" where email='{be}'"); ent = f"select count(*) from \"Entitlement\" where \"userId\"='{uid}'"
    oid = sql(f"select id from \"Order\" where \"userId\"='{uid}'"); u.goto(f'/checkout/result/{oid}'); check('عودة المتصفح وحدها لا تُنجح الدفع', u.get_by_text('ننتظر تأكيد الدفع').count() == 1 and sql(ent) == '0')
    pay = sql(f"select id from \"Payment\" where \"orderId\"='{oid}'"); u.goto(f'/sandbox/pay/{pay}'); submit(u, 'محاكاة رفض البنك'); u.get_by_text('لم تكتمل عملية الدفع').first.wait_for(); check('رفض البنك: لا ملفات، والسلة باقية', sql(ent) == '0' and sql(f"select count(*) from \"CartItem\" where \"cartKey\"='u:{uid}'") == '1')
    u.goto('/cart'); u.check('input[name=consent]'); submit(u, 'ادفع 50 ر.س'); u.wait_for_url('**/sandbox/pay/**'); submit(u, 'محاكاة دفع ناجح'); u.get_by_text('اكتمل طلبك').first.wait_for(); check('11 الدفع في بيئة الاختبار', True)
    o2 = sql(f"select id from \"Order\" where \"userId\"='{uid}' and status='PAID'"); ref = sql(f"select \"providerRef\" from \"Payment\" where \"orderId\"='{o2}'")
    check('12 التحقق عبر إشعار موقّع', sql(f"select result from \"PaymentEvent\" where provider='sandbox' and payload->>'ref'='{ref}'") == 'paid')
    check('إشعار بلا توقيع مرفوض', u.request.post('/api/webhooks/sandbox', data=json.dumps({'id': 'x', 'type': 'payment_paid', 'ref': ref})).status == 401)
    import hmac, hashlib, base64
    key = hmac.new(os.environ['APP_SECRET'].encode(), b'sandbox-webhook', hashlib.sha256).digest()
    def hook(i, same=False):
        raw = json.dumps({'id': 'evt_same' + T if same else f'evt_{T}_{i}', 'type': 'payment_paid', 'ref': ref}); sig = base64.urlsafe_b64encode(hmac.new(key, raw.encode(), hashlib.sha256).digest()).decode().rstrip('=')
        import urllib.request; q = urllib.request.Request(BASE + '/api/webhooks/sandbox', raw.encode(), {'x-sandbox-signature': sig, 'content-type': 'application/json'}); return urllib.request.build_opener(urllib.request.ProxyHandler({})).open(q).status
    with concurrent.futures.ThreadPoolExecutor(8) as ex: rs = list(ex.map(lambda i: hook(i, i % 2 == 0), range(12)))
    sid = sql(f"select id from \"Store\" where slug='sarah-{T}'")
    check('12 إشعارًا متزامنًا مكررًا لا يضاعف شيئًا', set(rs) == {200} and sql(ent) == '1' and sql(f"select count(*) from \"LedgerEntry\" where \"storeId\"='{sid}'") == '1')
    check('13 إنشاء الطلب مع البائع والمنتج', sql(f"select \"storeId\"||\"productId\" from \"OrderItem\" where \"orderId\"='{o2}'") == sid + pid)
    check('15 العمولة 10%', sql(f"select commission from \"OrderItem\" where \"orderId\"='{o2}'") == '500'); check('16 مستحقات البائع 45 ر.س', sql(f"select sum(amount) from \"LedgerEntry\" where \"storeId\"='{sid}'") == '4500')
    u.goto('/account/library')
    with u.expect_download() as d: submit(u, 'تحميل')
    p = d.value.path(); check('14 التحميل مطابق للأصل', open(p, 'rb').read() == open('/tmp/e2e.zip', 'rb').read()); link = d.value.url
    check('رابط التحميل لا يعمل لحساب آخر', s.request.get(link).status == 403); check('ولا يعمل دون دخول', b.new_context().request.get(link).status == 403)

    print('17-19 ما بعد الشراء')
    s.goto('/account/library'); check('البائع لا يقيّم منتجه (ليس في مكتبته)', s.get_by_text(title).count() == 0)
    u.get_by_text('قيّم المنتج').click(); u.locator('label:has(input[name=rating][value="4"])').click(); u.fill('textarea[name=body]', 'ملف واضح ومرتب.'); submit(u, 'نشر التقييم'); u.get_by_text('نُشر تقييمك').first.wait_for()
    u.goto(f'/product/{slug}'); check('17 التقييم مع علامة مشترٍ موثّق', u.get_by_text('مشترٍ موثّق').count() > 0 and sql(f"select \"ratingAvg\" from \"Product\" where id='{pid}'") == '4')
    s.goto('/seller/wallet'); check('السحب معطّل والرصيد معلّق', s.get_by_role('button', name='طلب السحب').is_disabled())
    sql(f"update \"LedgerEntry\" set \"availableAt\"=now()-interval '1 day', amount=20000 where \"storeId\"='{sid}'"); s.reload(); s.fill('input[name=amount]', '500'); submit(s, 'طلب السحب'); s.get_by_text('أكبر من رصيدك').first.wait_for(); check('لا سحب فوق الرصيد المتاح', True)
    s2 = sc.new_page(); s2.goto('/seller/wallet'); s.fill('input[name=amount]', '150'); s2.fill('input[name=amount]', '150')
    s.locator('main form').first.evaluate('f=>f.requestSubmit()'); s2.locator('main form').first.evaluate('f=>f.requestSubmit()'); time.sleep(3)
    check('18 طلب سحب، وطلبان متزامنان لا يتجاوزان الرصيد', sql(f"select count(*)||'/'||sum(amount) from \"Withdrawal\" where \"storeId\"='{sid}'") == '1/15000', sql(f"select count(*)||'/'||sum(amount) from \"Withdrawal\" where \"storeId\"='{sid}'"))
    a.goto('/admin/withdrawals'); c = a.locator('li.card').filter(has_text=T); c.get_by_text('رفض', exact=True).first.click(); c.locator('input[name=reason]').fill('بيانات ناقصة'); c.locator('form').filter(has=a.locator('input[name=reason]')).get_by_role('button').click(); a.get_by_text('عاد المبلغ').first.wait_for()
    check('رفض السحب يعيد المبلغ', sql(f"select sum(amount) from \"LedgerEntry\" where \"storeId\"='{sid}'") == '20000')
    s.goto('/seller/wallet'); s.fill('input[name=amount]', '100'); submit(s, 'طلب السحب'); s.get_by_text('أُرسل طلب السحب').first.wait_for()
    a.goto('/admin/withdrawals'); c = a.locator('li.card').filter(has_text=T).first; c.get_by_role('button', name='إظهار الآيبان').click(); a.get_by_text(ib).first.wait_for(); c.get_by_text('تم التحويل', exact=True).click(); c.locator('input[name=reference]').fill('TRX-99812'); c.get_by_role('button', name='تأكيد').click(); a.get_by_text('سُجّل التحويل').first.wait_for()
    check('19 مراجعة السحب وتسجيل المرجع', sql(f"select reference from \"Withdrawal\" where \"storeId\"='{sid}' and status='PAID'") == 'TRX-99812')

    print('إضافي')
    a.goto(f'/admin/orders?q={sql(chr(115)+"elect number from \"Order\" where id=" + chr(39) + o2 + chr(39))}'); a.locator('main li details summary').first.click(); a.get_by_text('استرداد', exact=True).click(); a.locator('input[name=reason]').first.fill('الملف تالف'); a.get_by_role('button', name='تنفيذ').click(); a.get_by_text('اكتمل الاسترداد').first.wait_for()
    check('الاسترداد يسحب التحميل ويخصم من البائع', sql(f"select status from \"Order\" where id='{o2}'") == 'REFUNDED' and sql(f"select sum(amount) from \"LedgerEntry\" where \"storeId\"='{sid}' and type='REFUND'") == '-4500')
    check('الرابط القديم بعد الاسترداد', u.request.get(link).status == 403, u.request.get(link).status)
    u.goto('/explore?free=1'); u.locator('article').first.get_by_role('button', name='أضف للسلة').click(); u.get_by_text('أُضيف إلى السلة').first.wait_for(); u.goto('/cart'); u.check('input[name=consent]'); submit(u, 'احصل عليها مجانًا'); u.get_by_text('اكتمل طلبك').first.wait_for(); check('المنتج المجاني بلا بوابة دفع', True)
    u.goto('/explore?min=50&max=100&sort=cheap'); ps = [float(x) for x in re.findall(r'([\d.]+) ر\.س', ' '.join(u.locator('article b.font-display').all_inner_texts()))]; check('فلتر السعر والترتيب', ps and ps == sorted(ps) and ps[0] >= 50 and ps[-1] <= 100, ps)
    print('الهبوط والأكواد')
    lc, g = ctx(); g.goto('/?utm_source=instagram'); g.wait_for_timeout(1500); check('صفحة الهبوط أول شاشة والحركة تعمل', g.locator('#hn').is_visible() and g.evaluate("getComputedStyle(document.getElementById('fb')).display") == 'none')
    check('الهبوط: منتجات وباقات من القاعدة', g.locator('#shop .it').count() == 3 and g.locator('#pl .pr').all_inner_texts()[1].startswith('49') and '10%' in g.locator('#pl').inner_text(), g.locator('#pl').inner_text())
    g.locator('[data-buy]').nth(1).click(); g.locator('[data-do]').click(); g.get_by_text('وصلك طلبك').wait_for(); check('تجربة الشراء تعمل', g.locator('#bal').inner_text() != '0 ر.س')
    g.evaluate('scrollTo(0,0)'); g.fill('#hn', f'متجر ريم {T[-5:]}'); g.locator('#hf button').click(); g.wait_for_url('**/register?store=*'); check('«افتحه» ينقل الاسم للتسجيل', g.input_value('input[name=store]') == f'متجر ريم {T[-5:]}')
    g.fill('input[name=name]', 'ريم'); g.fill('main input[name=email]', f'r{T}@t.test'); g.fill('input[name=password]', 'Test-pass-2026'); g.check('input[name=terms]'); submit(g, 'إنشاء الحساب'); g.wait_for_url('**/seller/apply?store=*'); check('والاسم يصل لطلب المتجر', g.input_value('main input[name=name]') == f'متجر ريم {T[-5:]}')
    _, z = ctx(); z.goto('/'); z.locator('header [data-open]').click(); z.wait_for_url('**/register'); check('«افتح متجرك» يفتح التسجيل', True)
    s.goto('/seller/products/new'); ct = f'مفتاح اختبار {T}'; s.fill('input[name=title]', ct); s.select_option('select[name=categoryId]', label='الأكواد والبرمجيات'); s.fill('input[name=summary]', 'مفتاح تفعيل للاختبار الآلي'); s.fill('textarea[name=description]', 'مفتاح تفعيل يصل فورًا بعد الدفع إلى مكتبة المشتري.'); s.fill('input[name=price]', '20'); s.locator('label:has(input[name=delivery][value=CODE])').click(); submit(s, 'حفظ ومتابعة'); s.wait_for_url(re.compile(r'/seller/products/c\w+\?new=1')); cid = re.search(r'/products/(c\w+)', s.url)[1]
    submit(s, 'إرسال للمراجعة'); s.get_by_text('أضف كودًا واحدًا').first.wait_for(); check('لا إرسال بلا أكواد', True)
    s.fill('textarea[name=codes]', f'AAA-{T}\nBBB-{T}\nAAA-{T}\n\n'); submit(s, 'إضافة الأكواد'); s.get_by_text('أُضيف 2 كود').first.wait_for(); check('المكرر يُتجاهل والقيم مشفّرة', sql(f"select count(*) from \"ProductCode\" where \"productId\"='{cid}' and \"valueEncrypted\" not like '%AAA%'") == '2')
    submit(s, 'إرسال للمراجعة'); s.get_by_text('نراجعه الآن').first.wait_for(); a.goto('/admin/products?tab=review'); a.locator('li.card').filter(has_text=ct).get_by_role('button', name='موافقة ونشر').click(); a.get_by_text('تم', exact=True).first.wait_for(); cs = sql(f"select slug from \"Product\" where id='{cid}'")
    def buycode(p):
        p.goto('/account/phone?next=/market'); p.fill('input[name=phone]', '5' + str(random.randint(10**7, 10**8 - 1))); submit(p, 'حفظ ومتابعة'); p.wait_for_url(BASE + '/market')
        p.goto(f'/product/{cs}'); p.locator('aside').get_by_role('button', name='شراء الآن').click(); p.wait_for_url('**/cart'); p.check('input[name=consent]'); submit(p, 'ادفع 20 ر.س'); p.wait_for_url('**/sandbox/pay/**')
    buycode(u); p1 = u.url; buycode(g); p2 = g.url
    _, w = ctx(); w.goto(f'/product/{cs}'); check('آخر كودين محجوزان: نفد المخزون للثالث', w.get_by_text('نفد المخزون').count() > 0)
    submit(u, 'محاكاة دفع ناجح'); u.get_by_text('اكتمل طلبك').first.wait_for(); submit(g, 'محاكاة دفع ناجح'); g.get_by_text('اكتمل طلبك').first.wait_for()
    got = []
    for p in (u, g):
        p.goto('/account/library'); check('الكود لا يُرسل قبل طلب إظهاره', f'AAA-{T}' not in p.content() and f'BBB-{T}' not in p.content()); p.get_by_role('button', name='إظهار الكود').first.click(); p.locator('main code').first.wait_for(); got.append(p.locator('main code').first.inner_text())
    check('كل زبون استلم كودًا مختلفًا', sorted(got) == [f'AAA-{T}', f'BBB-{T}'], got)
    check('مصدر الزيارة محفوظ مع الطلب', sql(f"select o.source from \"Order\" o join \"User\" x on x.id=o.\"userId\" where x.email='r{T}@t.test'") == 'instagram')
    s.goto(f'/seller/products/{cid}'); s.fill('textarea[name=codes]', f'CCC-{T}'); submit(s, 'إضافة الأكواد'); s.get_by_text('أُضيف 1 كود').first.wait_for(); buycode(u); check('شراء الكود مرة ثانية مسموح', True)
    sql(f"delete from \"ProductCode\" where \"productId\"='{cid}' and \"assignedAt\" is null"); submit(u, 'محاكاة دفع ناجح'); u.get_by_text('اكتمل طلبك').first.wait_for(); u.goto('/account/library'); check('دفع والمخزون فارغ: رسالة واضحة', u.get_by_text('كودك في الطريق').count() == 1)
    s.reload(); s.fill('textarea[name=codes]', f'DDD-{T}'); submit(s, 'إضافة الأكواد'); s.get_by_text('وسُلّم 1').first.wait_for(); u.reload(); check('إضافة كود تسلّم من ينتظر', u.get_by_role('button', name='إظهار الكود').count() == 2)
    s.goto('/seller'); check('لوحة البائع: مصادر الزبائن', s.get_by_text('من وين جاك الزبون').count() == 1 and s.get_by_text('إنستقرام').count() > 0)
    i = a.request.get('/api/health'); check('فحص الصحة', i.ok)
    h = u.request.get('/').headers; check('ترويسات الأمان', 'nonce-' in h['content-security-policy'] and h['x-frame-options'] == 'DENY')
    check('CSRF: رفض مصدر خارجي', u.request.post('/api/uploads', data='{}', headers={'origin': 'https://evil.test'}).status == 403)
    u.goto("/explore?q=%27%3B+DROP+TABLE+%22User%22%3B--<script>alert(1)</script>"); check('حقن SQL وXSS في البحث', sql('select count(*)>0 from "User"') == 't' and '<script>alert(1)' not in u.content())
    _, e = ctx(); e.goto('/market'); e.get_by_role('button', name='EN').first.click(); e.locator('html[dir=ltr]').wait_for(); check('الإنجليزية LTR', e.get_by_text('Best sellers').count() > 0)
    _, x = ctx()
    for _i in range(9):
        x.goto('/login'); x.fill('main input[name=email]', se); x.fill('main input[name=password]', 'wrong-pass'); submit(x, 'تسجيل الدخول'); x.locator('main [role=alert]').wait_for()
    check('إيقاف تخمين كلمة المرور', 'محاولات كثيرة' in x.locator('main [role=alert]').inner_text()); sql(f"delete from \"RateLimit\"")
    sql(f"update \"User\" set role='SUPPORT' where email='{be}'"); u.goto('/admin/tickets'); t1 = '/admin/tickets' in u.url; u.goto('/admin/withdrawals'); check('موظف الدعم يرى التذاكر ولا يرى الأموال', t1 and '/denied' in u.url and u.request.get('/admin/orders/export').status == 403); sql(f"update \"User\" set role='USER' where email='{be}'")
    check('لا أخطاء في المتصفح', not errs, errs[:6]); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
