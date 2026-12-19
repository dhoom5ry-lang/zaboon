"""خطوات تجهيز المتجر. يحتاج خادمًا يعمل على BASE وقاعدة اختبار."""
import os, sys, time, random, subprocess
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); DB = os.environ['DATABASE_URL']; T = str(int(time.time())); ok = 0; bad = []
def sql(q): return subprocess.run(['psql', DB, '-tAc', q], capture_output=True, text=True, check=True).stdout.strip()
def check(n, c, i=''):
    global ok
    if c: ok += 1; print('  ok ', n)
    else: bad.append(n); print('FAIL', n, i)
def iban(code=''): b = code + ''.join(random.choice('0123456789') for _ in range(20 - len(code))); return f"SA{98 - int(b + '281000') % 97:02d}{b}"
def png(p):
    from PIL import Image; Image.new('RGB', (500, 500), '#b4235a').save(p)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); c = b.new_context(base_url=BASE, viewport={'width': 390, 'height': 844}); p = c.new_page(); p.set_default_timeout(15000); errs = []; p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'Failed to load' not in m.text else None)
    save = lambda n='حفظ': p.locator('main').get_by_role('button', name=n, exact=True).click()
    done = lambda k: p.locator(f'[data-step={k}]').get_attribute('data-done') == 'true'
    back = lambda k: p.wait_for_url(f'**/seller/setup?done={k}')
    p.goto('/register'); p.fill('input[name=name]', 'ريم'); p.fill('main input[name=email]', f'w{T}@t.test'); p.fill('input[name=password]', 'Test-pass-2026'); p.check('input[name=terms]'); save('إنشاء الحساب'); p.wait_for_url(BASE + '/market')
    ib = iban(); p.goto('/seller/apply'); p.fill('input[name=name]', f'متجر ريم {T}'); p.locator('[aria-live] .text-good').wait_for(); p.get_by_role('button', name='التالي').click(); p.get_by_role('button', name='تخطّي').click(); p.fill('input[name=legalName]', 'ريم بنت أحمد'); p.fill('input[name=phone]', '0551234567'); p.fill('input[name=iban]', ib); p.fill('input[name=ibanName]', 'ريم بنت أحمد'); p.check('input[name=terms]'); save('إنشاء المتجر'); p.wait_for_url('**/seller/apply?sent=1')
    sql(f"update \"Store\" set status='APPROVED', \"approvedAt\"=now() where slug='rym-{T}'"); sid = sql(f"select id from \"Store\" where slug='rym-{T}'")
    p.goto('/seller'); check('الخطوات أول ما يفتح لوحته', p.locator('[data-step]').count() == 7 and not any(done(k) for k in ('look', 'about', 'link', 'product', 'gateway', 'payout', 'share'))); p.screenshot(path='/tmp/s1.png', full_page=True)
    p.locator('[data-step=look]').click(); p.wait_for_url('**/setup/look'); png('/tmp/logo.png'); p.locator('input[type=file]').first.set_input_files('/tmp/logo.png'); p.locator('figure img').first.wait_for(); p.locator('button[aria-label="#B4235A"]').click(); check('المعاينة تتغير قبل الحفظ', 'rgb(180, 35, 90)' in p.locator('figure div[style]').first.get_attribute('style')); p.screenshot(path='/tmp/s2.png', full_page=True)
    save(); back('look'); check('صح جنب الواجهة', done('look') and p.get_by_text('حُفظت خطوة «واجهة المتجر»').is_visible()); check('اللون والشعار محفوظان', sql(f"select accent||('/'||(\"logoFileId\" is not null)) from \"Store\" where id='{sid}'") == '#B4235A/true'); p.wait_for_timeout(500); p.screenshot(path='/tmp/s3.png', full_page=True)
    p.goto('/seller/setup/about'); p.fill('textarea[name=description]', 'قصير'); save(); p.locator('main [role=alert]').first.wait_for(); check('وصف قصير مرفوض ولا صح', sql(f"select setup->>'about' from \"Store\" where id='{sid}'") == '')
    p.fill('textarea[name=description]', 'قوالب عروض وجداول جاهزة لأصحاب المشاريع الصغيرة'); p.fill('input[name=instagram]', '@reem.store'); save(); back('about'); check('صح جنب التعريف، واللون لم يتأثر', done('about') and sql(f"select accent from \"Store\" where id='{sid}'") == '#B4235A')
    p.goto('/seller/setup/link'); p.fill('input[name=slug]', 'admin'); save(); p.locator('main [role=alert]').first.wait_for(); check('رابط محجوز مرفوض', True)
    p.fill('input[name=slug]', f'reem-{T}'); p.get_by_text('متاح', exact=True).wait_for(); save(); back('link'); check('صح جنب الرابط', done('link')); p.goto(f'/rym-{T}'); check('الرابط القديم ينقل للجديد', p.url.endswith(f'/reem-{T}'), p.url)
    p.goto('/seller/setup/payout'); p.screenshot(path='/tmp/s4.png', full_page=True); p.locator('main details summary').click(); n = 'x'
    while n[4:6] != '80': n = iban('80')
    p.select_option('select[name=bank]', 'riyad'); p.fill('input[name=iban]', n); p.fill('input[name=ibanName]', 'ريم بنت أحمد'); save('تأكيد'); p.locator('label:has(select[name=bank]) .field-error').get_by_text('مصرف الراجحي').wait_for(); check('يكتشف أن الآيبان يتبع بنكًا آخر', True)
    p.select_option('select[name=bank]', 'rajhi'); p.fill('input[name=password]', 'wrong'); save('تأكيد'); p.get_by_text('كلمة المرور غير صحيحة').first.wait_for(); check('تغيير الآيبان يحتاج كلمة المرور', sql(f"select \"ibanLast4\" from \"Store\" where id='{sid}'") == ib[-4:])
    p.fill('input[name=password]', 'Test-pass-2026'); save('تأكيد'); back('payout'); check('صح جنب الدفع والآيبان تغيّر', done('payout') and sql(f"select \"ibanLast4\" from \"Store\" where id='{sid}'") == n[-4:]); check('تنبيه بتغيير الحساب', sql(f"select count(*) from \"Notification\" n join \"Store\" s on s.\"ownerId\"=n.\"userId\" where s.id='{sid}' and n.type='finance'") == '1')
    p.goto('/seller/setup/gateway'); p.locator('input[value=platform]').check(); save(); back('gateway'); check('صح جنب بوابة الدفع', done('gateway'))
    p.goto('/seller/setup/share'); p.screenshot(path='/tmp/s5.png', full_page=True); save('تم، أضفت الرابط'); back('share'); check('صح جنب المشاركة', done('share')); check('باقي المنتج فقط', p.get_by_text('6 من 7').is_visible() and p.locator('[data-step=product]').get_attribute('href') == '/seller/products/new')
    cat = sql("select id from \"Category\" limit 1"); sql(f"insert into \"Product\"(id,slug,\"storeId\",\"categoryId\",title,price,\"updatedAt\") values('p{T}','p{T}','{sid}','{cat}','قالب',1000,now())")
    p.goto('/seller/setup'); check('اكتمل المتجر', p.get_by_text('متجرك مكتمل').is_visible()); p.goto('/seller'); check('تختفي القائمة بعد الاكتمال', p.locator('[data-step]').count() == 0); check('صفحة غير معروفة 404', c.request.get('/seller/setup/xyz').status == 404); check('لا أخطاء', not errs, errs[:3]); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
