"""رابط المتجر التلقائي وشريط التقدم. يحتاج خادمًا يعمل على BASE وقاعدة اختبار."""
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); T = str(int(time.time())); ok = 0; bad = []
def check(n, c, i=''):
    global ok
    if c: ok += 1; print('  ok ', n)
    else: bad.append(n); print('FAIL', n, i)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); c = b.new_context(base_url=BASE, viewport={'width': 390, 'height': 844}); p = c.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto('/register'); p.fill('input[name=name]', 'ريم'); p.fill('main input[name=email]', f'l{T}@t.test'); p.fill('input[name=password]', 'Test-pass-2026'); p.check('input[name=terms]'); p.locator('main').get_by_role('button', name='إنشاء الحساب', exact=True).click(); p.wait_for_url(BASE + '/market')
    p.goto('/seller/apply'); p.fill('input[name=name]', f'متجر ريم {T}'); slug = p.locator('input[name=slug]')
    check('الرابط يتكوّن من الاسم', slug.input_value() == f'rym-{T}', slug.input_value()); p.get_by_text('متاح', exact=True).wait_for(); check('يظهر أنه متاح', True); p.screenshot(path='/tmp/apply.png')
    for bad_name in ('market', 'admin', 'ab', 'iconic'):
        slug.fill(bad_name); p.get_by_text('محجوز، جرّب اسمًا آخر').wait_for(); check(f'«{bad_name}» مرفوض', True); p.wait_for_timeout(100)
    owned = c.request.get('/stores').text(); check('رابط قديم ينقل', c.request.get('/store/abc?page=2', max_redirects=0).headers.get('location') == '/abc?page=2')
    check('اسم غير موجود 404', c.request.get('/no-such-store').status == 404)
    slug.fill('market'); p.locator('main').get_by_role('button', name='إرسال الطلب').click(); p.locator('main [role=alert]').first.wait_for(); check('الخادم يرفضه أيضًا', p.locator('label:has(input[name=slug]) .field-error').inner_text() != '')
    p.goto('/market'); p.route('**/*_rsc*', lambda r: (time.sleep(1.2), r.continue_())); p.locator('a[href="/explore"]:visible').first.click(); p.locator('.progress').wait_for(timeout=900); check('الشريط يظهر فور الضغط', True); p.wait_for_url('**/explore'); p.locator('.progress').wait_for(state='detached'); check('ويختفي عند الوصول', True)
    check('لا أخطاء', not errs, errs[:3]); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
