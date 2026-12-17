"""اختبار الفاحص التلقائي: يزرع أعطالًا في قاعدة الاختبار ويتأكد أن الفاحص يكتشفها ثم يغلقها. لا تشغّله على الموقع الحقيقي."""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); DB = os.environ['DATABASE_URL']; ok = 0; bad = []
def sql(q): return subprocess.run(['psql', DB, '-tAc', q], capture_output=True, text=True, check=True).stdout.strip()
def check(n, c, i=''):
    global ok
    if c: ok += 1; print('  ok ', n)
    else: bad.append(n); print('FAIL', n, i)
def has(key, st='OPEN'): return sql(f"select count(*) from \"Issue\" where key='{key}' and status='{st}'") == '1'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    p = b.new_context(base_url=BASE, viewport={'width': 390, 'height': 844}).new_page(); p.set_default_timeout(90000)
    p.goto('/login'); p.fill('main input[name=email]', os.environ['ADMIN_EMAIL']); p.fill('main input[name=password]', os.environ['ADMIN_PASSWORD']); p.locator('main').get_by_role('button', name='تسجيل الدخول', exact=True).first.click(); p.wait_for_url(lambda u: '/login' not in u)
    def scan():
        before = sql("select value->>'at' from \"Setting\" where key='monitor.last'"); p.goto('/admin/monitor'); p.get_by_role('button', name='افحص الآن').click()
        for _ in range(90):
            if sql("select value->>'at' from \"Setting\" where key='monitor.last'") != before: break
            time.sleep(1)
        time.sleep(1)
    sql('delete from "Issue"'); views = sql('select sum("viewsCount") from "Product"'), sql('select count(*) from "StoreVisit"'); scan()
    check('الفحص اكتمل دون أجزاء متعطلة', sql("select value->'failed' from \"Setting\" where key='monitor.last'") == '[]', sql("select value from \"Setting\" where key='monitor.last'"))
    check('فتح صفحات كثيرة', int(sql("select value->>'pages' from \"Setting\" where key='monitor.last'")) > 40)
    check('زيارات الفاحص لا تُحسب', views == (sql('select sum("viewsCount") from "Product"'), sql('select count(*) from "StoreVisit"')))
    print(sql('select severity, key, "titleAr", left(detail,120) from "Issue" order by severity, key'))
    pid = sql("select id from \"Product\" where status='APPROVED' and delivery='FILE' and kind='SINGLE' and exists (select 1 from \"ProductFile\" f where f.\"productId\"=\"Product\".id and f.approved) limit 1")
    item = sql("select i.id from \"OrderItem\" i join \"Order\" o on o.id=i.\"orderId\" where o.status='PAID' and i.\"sellerNet\">0 and exists (select 1 from \"LedgerEntry\" l where l.\"orderItemId\"=i.id) limit 1"); oid = sql(f"select \"orderId\" from \"OrderItem\" where id='{item}'")
    base = {k: has(k) for k in ('check:no-file', 'check:paid-no-access', 'check:order-sum')}; print(base)
    sql(f'create table if not exists _ent as select * from "Entitlement" where false; truncate _ent; insert into _ent select * from "Entitlement" where "orderItemId"=\'{item}\'')
    sql(f"update \"ProductFile\" set approved=false where \"productId\"='{pid}'"); sql(f"delete from \"Entitlement\" where \"orderItemId\"='{item}'"); sql(f"update \"Order\" set total=total+1 where id='{oid}'")
    sql("update \"Page\" set slug='terms-x' where slug='terms'"); scan()
    for k in ('check:no-file', 'check:paid-no-access', 'check:order-sum'): check(f'يكتشف {k}', has(k))
    check('يكتشف الرابط المكسور', sql("select count(*) from \"Issue\" where key like 'check:page:%' and path='/page/terms' and status='OPEN'") == '1')
    check('تنبيه للمدير', int(sql("select count(*) from \"Notification\" where type='monitor'")) > 0)
    sql(f"update \"ProductFile\" set approved=true where \"productId\"='{pid}'"); sql('insert into "Entitlement" select * from _ent; drop table _ent'); sql(f"update \"Order\" set total=total-1 where id='{oid}'"); sql("update \"Page\" set slug='terms' where slug='terms-x'"); scan()
    for k, was in base.items(): check(f'يغلقها بعد الإصلاح {k}', has(k) == was)
    check('يغلق الرابط بعد إصلاحه', sql("select status from \"Issue\" where path='/page/terms'") == 'FIXED')
    sql('alter table "Plan" rename to "Plan_x"'); p.request.get('/seller/plan'); p.request.get('/'); time.sleep(1); sql('alter table "Plan_x" rename to "Plan"')
    check('يلتقط خطأ الخادم', int(sql("select count(*) from \"Issue\" where source='server'")) >= 1, sql('select * from "Issue" where source=\'server\''))
    for path in ('/market', '/'):
        p.goto(path); p.evaluate("setTimeout(() => { throw new Error('خطأ تجريبي user@mail.com') }, 0)"); time.sleep(1.5)
        check(f'يلتقط خطأ متصفح الزائر {path}', sql(f"select count(*) from \"Issue\" where source='browser' and path='{path}' and detail like '%[email]%'") == '1')
    check('يرفض البلاغات الخارجية', p.request.post('/api/monitor', data='{"message":"x"}', headers={'origin': 'https://evil.test'}).status == 403)
    p.goto('/admin/monitor'); p.screenshot(path='/tmp/monitor.png'); n = p.locator('main li.card').count(); p.get_by_role('button', name='تجاهل', exact=True).first.click(); p.wait_for_timeout(2000); check('زر التجاهل', p.locator('main li.card').count() == n - 1)
    g = b.new_context(base_url=BASE).new_page(); g.goto('/admin/monitor'); check('الصفحة للمدير فقط', '/login' in g.url)
    sql("delete from \"Issue\" where source in ('server','browser')"); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
