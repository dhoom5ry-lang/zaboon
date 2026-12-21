"""بوابة ميسر الخاصة بالبائع، مقابل خادم محلي يحاكي ميسر على 9100. شغّل زَبون بـ MOYASAR_API_URL=http://localhost:9100/v1 وPAYMENT_PROVIDER=sandbox."""
import os, re, sys, json, time, random, threading, subprocess, base64, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); DB = os.environ['DATABASE_URL']; T = str(int(time.time())); ok = 0; bad = []; inv = {}; refunds = []
K1, K2 = 'sk_live_' + 'a' * 20, 'sk_test_' + 'b' * 20
class M(BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def out(s, d, c=200): b = json.dumps(d).encode(); s.send_response(c); s.send_header('content-type', 'application/json'); s.end_headers(); s.wfile.write(b)
    def key(s): return base64.b64decode(s.headers.get('authorization', 'Basic Og==')[6:]).decode()[:-1]
    def do_POST(s):
        d = json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path == '/v1/invoices': i = f'inv-{len(inv)+1}-{T}'; inv[i] = {**d, 'id': i, 'key': s.key(), 'status': 'initiated', 'url': f'http://localhost:9100/pay/{i}', 'payments': []}; return s.out(inv[i], 201)
        refunds.append((re.match(r'/v1/payments/(.+)/refund', s.path)[1], d['amount'], s.key())); s.out({'status': 'refunded'})
    def do_GET(s):
        if s.path.startswith('/pay/'): return s.out({'page': 'hosted'})
        if s.key() not in (K1, K2): return s.out({'message': 'Invalid authorization credentials'}, 401)
        m = re.match(r'/v1/invoices/(.+)', s.path); s.out(inv[m[1]] if m else {'invoices': []})
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1', 9100), M).serve_forever, daemon=True).start()
def sql(q): return subprocess.run(['psql', DB, '-tAc', q], capture_output=True, text=True, check=True).stdout.strip()
def check(n, c, i=''):
    global ok
    if c: ok += 1; print('  ok ', n)
    else: bad.append(n); print('FAIL', n, i)
def iban(code): b = code + ''.join(random.choice('0123456789') for _ in range(18)); return f"SA{98 - int(b + '281000') % 97:02d}{b}"
def hook(i): return urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(BASE + '/api/webhooks/moyasar', json.dumps({'id': i, 'status': inv[i]['status']}).encode(), {'content-type': 'application/json'})).status
def paid(i, n): inv[i].update(status='paid', payments=[{'id': 'pay-' + i, 'status': 'paid', 'amount': n, 'source': {'type': 'creditcard', 'company': 'mada'}}])
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); errs = []
    def page(w=390): p = b.new_context(base_url=BASE, viewport={'width': w, 'height': 844}).new_page(); p.set_default_timeout(15000); p.on('pageerror', lambda e: errs.append(str(e))); return p
    go = lambda p, x: p.locator('main').get_by_role('button', name=x, exact=True).first.click()
    def register(p, n, e): p.goto('/register'); p.fill('input[name=name]', n); p.fill('main input[name=email]', e); p.fill('input[name=password]', 'Test-pass-2026'); p.check('input[name=terms]'); go(p, 'إنشاء الحساب'); p.wait_for_url(BASE + '/market'); p.goto('/account/phone?next=/market'); p.fill('input[name=phone]', '5' + str(random.randint(10**7, 10**8 - 1))); go(p, 'حفظ ومتابعة'); p.wait_for_url(BASE + '/market')
    s = page(); register(s, 'سالم', f'g{T}@t.test'); ib = iban('20'); s.goto('/seller/apply'); s.fill('input[name=name]', f'Salem {T}'); s.locator('[aria-live] .text-good').wait_for(); s.get_by_role('button', name='التالي').click(); s.get_by_role('button', name='تخطّي').click()
    for k, v in (('legalName', 'سالم بن علي'), ('phone', '0551234567'), ('iban', ib), ('ibanName', 'سالم بن علي')): s.fill(f'input[name={k}]', v)
    s.check('input[name=terms]'); go(s, 'إنشاء المتجر'); s.wait_for_url('**/seller/apply?sent=1'); sql(f"update \"Store\" set status='APPROVED', \"approvedAt\"=now() where slug='salem-{T}'"); sid = sql(f"select id from \"Store\" where slug='salem-{T}'")
    cat = sql('select id from "Category" limit 1'); sql(f"insert into \"Product\"(id,slug,\"storeId\",\"categoryId\",title,price,status,\"publishedAt\",\"updatedAt\") values('g{T}','g{T}','{sid}','{cat}','منتج سالم',10000,'APPROVED',now(),now())")
    print('إضافة البوابة'); s.goto('/seller/setup/gateway'); s.screenshot(path='/tmp/g1.png', full_page=True)
    def keys(pk, sk, pw_='Test-pass-2026'): s.fill('input[name=pk]', pk); s.fill('input[name=sk]', sk); s.fill('input[name=password]', pw_); go(s, 'حفظ')
    keys('pk_live_' + 'p' * 20, 'abc'); s.get_by_text('المفتاح السري يبدأ').first.wait_for(); check('صيغة خاطئة مرفوضة', True)
    keys('pk_test_' + 'p' * 20, K1); s.get_by_text('أحد المفتاحين تجريبي').first.wait_for(); check('خلط تجريبي وحقيقي مرفوض', True)
    keys('pk_live_' + 'p' * 20, K1, 'nope'); s.get_by_text('كلمة المرور غير صحيحة').first.wait_for(); check('يحتاج كلمة المرور', True)
    keys('pk_live_' + 'z' * 20, 'sk_live_' + 'z' * 20); s.get_by_text('ميسر رفض المفتاح').first.wait_for(); check('مفتاح يرفضه ميسر لا يُحفظ', sql(f"select \"payEnabled\" from \"Store\" where id='{sid}'") == 'f')
    keys('pk_live_' + 'p' * 20, K1); s.wait_for_url('**/seller/setup?done=gateway'); check('صح جنب بوابة الدفع', s.locator('[data-step=gateway]').get_attribute('data-done') == 'true'); check('السري مشفّر', K1 not in sql(f"select \"paySecretEncrypted\" from \"Store\" where id='{sid}'"))
    s.goto('/seller/setup/gateway'); check('السري لا يظهر بعد الحفظ', K1 not in s.content()); s.screenshot(path='/tmp/g2.png', full_page=True)
    print('الشراء'); u = page(1280); register(u, 'مشتري', f'gb{T}@t.test'); uid = sql(f"select id from \"User\" where email='gb{T}@t.test'"); ent = f"select count(*) from \"Entitlement\" where \"userId\"='{uid}'"
    other = sql("select slug from \"Product\" where status='APPROVED' and price>0 and delivery='FILE' and \"isDemo\" order by price limit 1")
    for x in (f'g{T}', other): u.goto(f'/product/{x}'); u.locator('aside').get_by_role('button', name='أضف للسلة').click(); u.get_by_text('أُضيف إلى السلة').first.wait_for()
    u.goto('/cart'); check('متجران: دفع منفصل لكل حساب', u.locator('input[name=payee]').count() == 2 and u.get_by_text('تدفع لكل متجر وحده').is_visible()); u.screenshot(path='/tmp/g3.png', full_page=True)
    f = u.locator('form').filter(has=u.locator(f'input[name=payee][value="{sid}"]')); f.locator('input[name=consent]').check(); f.get_by_role('button', name='ادفع 100 ر.س').click(); u.wait_for_url('http://localhost:9100/pay/**'); i = u.url.split('/')[-1]
    check('الفاتورة أُنشئت بمفتاح البائع والمبلغ صحيح', inv[i]['key'] == K1 and inv[i]['amount'] == 10000); hook(i); check('إشعار قبل الدفع لا يسلّم', sql(ent) == '0')
    paid(i, 100); hook(i); check('مبلغ ناقص لا يسلّم', sql(ent) == '0'); paid(i, 10000); hook(i); hook(i); check('الدفع يسلّم مرة واحدة', sql(ent) == '1')
    led = lambda: sql(f"select string_agg(type||':'||amount, ',' order by \"createdAt\") from \"LedgerEntry\" where \"storeId\"='{sid}'")
    check('المبلغ لا يدخل محفظة زَبون، والعمولة مسجّلة عليه', led() == 'ADJUSTMENT:-1000', led()); check('المنتج الآخر باقٍ في السلة', sql(f"select count(*) from \"CartItem\" where \"cartKey\"='u:{uid}'") == '1')
    check('طلب حقيقي مباشر', sql(f"select direct||'/'||\"isDemo\" from \"Order\" where \"userId\"='{uid}'") == 'true/false'); s.goto('/seller/wallet'); check('المحفظة توضّح العمولة', s.get_by_text('عليك عمولة مستحقة لزَبون 10 ر.س').is_visible())
    print('الإدارة'); a = page(); a.goto('/login'); a.fill('main input[name=email]', os.environ['ADMIN_EMAIL']); a.fill('main input[name=password]', os.environ['ADMIN_PASSWORD']); go(a, 'تسجيل الدخول'); a.wait_for_url('**/admin'); a.set_viewport_size({'width': 1280, 'height': 900})
    a.goto('/admin/sellers?tab=APPROVED'); c = a.locator('li.card').filter(has_text=f'Salem {T}'); c.get_by_text('تسجيل سداد العمولة').click(); c.locator('input[name=amount]').fill('11'); c.get_by_role('button', name='تسجيل', exact=True).click(); a.get_by_text('المبلغ بين').first.wait_for(); check('لا يُسجّل أكثر من المستحق', led().count(',') == 0); c.locator('input[name=amount]').fill('4'); c.get_by_role('button', name='تسجيل', exact=True).click(); a.get_by_text('سُجّل السداد').first.wait_for(); check('تسجيل سداد جزئي', led() == 'ADJUSTMENT:-1000,ADJUSTMENT:400', led())
    a.goto(f'/admin/orders?q=gb{T}@t.test'); a.locator('main li details summary').first.click(); a.get_by_text('استرداد', exact=True).click(); a.locator('input[name=reason]').first.fill('اختبار استرداد'); a.get_by_role('button', name='تنفيذ').click(); a.get_by_text('اكتمل الاسترداد').first.wait_for(); check('الاسترداد من حساب البائع، والعمولة تعود', refunds == [('pay-' + i, 10000, K1)] and led().endswith('REFUND:1000'), (refunds, led()))
    print('السحب'); sql(f"insert into \"LedgerEntry\"(id,\"storeId\",type,amount,\"availableAt\") values('l{T}','{sid}','SALE',30000,now()-interval '1 day')"); s.goto('/seller/wallet'); s.screenshot(path='/tmp/g4.png', full_page=True); s.fill('input[name=amount]', '100'); s.get_by_text('السحب إلى بنك آخر').click(); n = iban('80'); s.select_option('select[name=bank]', 'rajhi'); s.fill('input[name=ibanName]', 'سالم بن علي'); s.fill('input[name=iban]', n); sql('delete from "RateLimit"'); s.fill('input[name=password]', 'Test-pass-2026'); go(s, 'طلب السحب'); s.get_by_text('أُرسل طلب السحب').first.wait_for()
    check('السحب محفوظ بالبنك المختار', sql(f"select bank||'/'||\"ibanLast4\"||'/'||amount from \"Withdrawal\" where \"storeId\"='{sid}'") == f'rajhi/{n[-4:]}/10000')
    a.goto('/admin/withdrawals'); c = a.locator('li.card').filter(has_text=f'Salem {T}'); check('المدير يرى البنك', c.get_by_text('مصرف الراجحي').is_visible()); c.get_by_role('button', name='إظهار الآيبان').click(); a.get_by_text(n).first.wait_for(); check('والآيبان الجديد', True)
    print('الإيقاف'); s.goto('/seller/setup/gateway'); s.locator('input[value=platform]').check(); go(s, 'حفظ'); s.wait_for_url('**/seller/setup?done=gateway'); v = page(1280); v.goto(f'/product/g{T}'); v.locator('aside').get_by_role('button', name='شراء الآن').click(); v.wait_for_url('**/cart'); check('بعد الإيقاف يستقبل زَبون الدفع', sql(f"select \"payEnabled\" from \"Store\" where id='{sid}'") == 'f')
    check('لا أخطاء', not errs, errs[:3]); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
