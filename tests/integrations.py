"""اختبار ميسر وS3 مقابل خوادم محلية تحاكي واجهاتهما الموثّقة. يحتاج خادم زَبون بمتغيرات PAYMENT_PROVIDER=moyasar وSTORAGE_DRIVER=s3."""
import os, re, json, time, threading, zipfile, subprocess, sys, base64, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
BASE=os.environ['BASE']; DB=os.environ['DATABASE_URL']; inv={}; refunds=[]; auth=[]
class M(BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def out(s,d,c=200): b=json.dumps(d).encode(); s.send_response(c); s.send_header('content-type','application/json'); s.end_headers(); s.wfile.write(b)
    def do_POST(s):
        auth.append(s.headers['authorization']); d=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/v1/invoices': i=f'inv-{len(inv)+1}-{int(time.time())}'; inv[i]={**d,'id':i,'status':'initiated','url':f'http://localhost:9100/pay/{i}','payments':[]}; return s.out(inv[i],201)
        m=re.match(r'/v1/payments/(.+)/refund',s.path); refunds.append((m[1],d['amount'])); s.out({'id':m[1],'status':'refunded'})
    def do_GET(s):
        m=re.match(r'/v1/invoices/(.+)',s.path); s.out(inv[m[1]]) if m else s.out({'page':'hosted'})
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9100),M).serve_forever,daemon=True).start()
def sql(q): return subprocess.run(['psql',DB,'-tAc',q],capture_output=True,text=True,check=True).stdout.strip()
bad=0
def check(n,c,i=''):
    global bad; bad+=not c; print('  ok ' if c else 'FAIL',n,'' if c else i)
def hook(d):
    try: return urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(BASE+'/api/webhooks/moyasar',json.dumps(d).encode(),{'content-type':'application/json'})).status
    except urllib.error.HTTPError as e: return e.code
T=str(int(time.time()))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    def page():
        p=b.new_context(base_url=BASE,accept_downloads=True).new_page(); p.set_default_timeout(15000); return p
    def go(p,x): p.locator('main').get_by_role('button',name=x,exact=True).first.click()
    s=page(); s.goto('/login'); s.fill('main input[name=email]','seller1@demo.zaboon.test'); s.fill('main input[name=password]',os.environ['ADMIN_PASSWORD']); go(s,'تسجيل الدخول'); s.wait_for_url(BASE+'/market')
    pid=sql("select p.id from \"Product\" p join \"Store\" s on s.id=p.\"storeId\" where s.slug='waraqa' and p.price=3900"); s.goto(f'/seller/products/{pid}')
    with zipfile.ZipFile('/tmp/s3.zip','w') as z: z.writestr('a.bin',os.urandom(12*1024*1024))
    s.locator('input[type=file]').nth(1).set_input_files('/tmp/s3.zip'); s.locator('li').filter(has_text='s3.zip').first.wait_for(timeout=60000)
    f=sql("select id||'|'||driver||'|'||status from \"StoredFile\" where name='s3.zip' order by \"createdAt\" desc limit 1").split('|'); check('S3: رفع متعدد الأجزاء واكتمل',f[1:]==['s3','READY'],f); check('S3: لا بيانات في القاعدة',sql(f"select count(*) from \"FilePart\" where \"fileId\"='{f[0]}' and data is not null")=='0')
    sql(f"update \"ProductFile\" set approved=true where \"fileId\"='{f[0]}'")
    u=page(); u.goto('/register'); u.fill('input[name=name]','مشتري ميسر'); u.fill('main input[name=email]',f'm{T}@t.test'); u.fill('input[name=password]','Test-pass-2026'); u.check('input[name=terms]'); go(u,'إنشاء الحساب'); u.wait_for_url(BASE+'/market'); u.goto('/account/phone?next=/market'); u.fill('input[name=phone]','5'+str(int(time.time()*1000)%10**8).zfill(8)); go(u,'حفظ ومتابعة'); u.wait_for_url(BASE+'/market')
    slug=sql(f"select slug from \"Product\" where id='{pid}'"); u.goto(f'/product/{slug}'); u.locator('aside').get_by_role('button',name='شراء الآن').click(); u.wait_for_url('**/cart'); u.check('input[name=consent]'); go(u,'ادفع 39 ر.س'); u.get_by_role('alert').filter(has_text='منتج تجريبي').wait_for(); check('منتج العرض لا يُباع بأموال حقيقية',not inv); sql(f"update \"Product\" set \"isDemo\"=false where id='{pid}'; update \"Store\" set \"isDemo\"=false where slug='waraqa'; update \"User\" set \"isDemo\"=false where email='seller1@demo.zaboon.test'"); go(u,'ادفع 39 ر.س'); u.wait_for_url('http://localhost:9100/pay/**'); i=u.url.split('/')[-1]
    check('ميسر: المبلغ بالهللة والمفتاح بـ Basic',inv[i]['amount']==3900 and inv[i]['currency']=='SAR' and auth[0]=='Basic '+base64.b64encode(b'sk_test_stub:').decode())
    uid=sql(f"select id from \"User\" where email='m{T}@t.test'"); E=f"select count(*) from \"Entitlement\" where \"userId\"='{uid}'"
    ev=lambda n,sec='whsec_stub': {'id':n+T,'type':'payment_paid','secret_token':sec,'data':{'id':'pay-1','invoice_id':i,'status':'paid','amount':3900}}
    check('ميسر: سر خاطئ مرفوض',hook(ev('a','wrong'))==401); check('ميسر: إشعار «مدفوع» كاذب والفاتورة غير مدفوعة',hook(ev('b'))==200 and sql(E)=='0')
    inv[i].update(status='paid',payments=[{'id':'pay-1','status':'paid','amount':100,'source':{'type':'creditcard','company':'mada'}}]); hook(ev('c')); check('ميسر: مبلغ غير مطابق لا يسلّم',sql(E)=='0')
    inv[i]['payments'][0]['amount']=3900; hook(ev('d')); check('ميسر: دفع صحيح يسلّم',sql(E)=='1' and sql(f"select method from \"Payment\" where \"providerRef\"='{i}'")=='mada')
    check('طلب ميسر ليس تجريبيًا',sql(f"select \"isDemo\" from \"Order\" where \"userId\"='{uid}'")=='f')
    u.goto('/account/library'); r=u.locator('li').filter(has_text='s3.zip').last
    with u.expect_download() as d: r.get_by_role('button',name='تحميل').click()
    check('S3: تحميل برابط موقّع مطابق',open(d.value.path(),'rb').read()==open('/tmp/s3.zip','rb').read() and 'X-Amz-Expires=60' in d.value.url,d.value.url)
    a=page(); a.goto('/login'); a.fill('main input[name=email]',os.environ['ADMIN_EMAIL']); a.fill('main input[name=password]',os.environ['ADMIN_PASSWORD']); go(a,'تسجيل الدخول'); a.wait_for_url('**/admin')
    a.goto(f"/admin/orders?q=m{T}@t.test"); a.locator('main li details summary').first.click(); a.get_by_text('استرداد',exact=True).click(); a.locator('input[name=reason]').first.fill('اختبار استرداد'); a.get_by_role('button',name='تنفيذ').click(); a.get_by_text('اكتمل الاسترداد').first.wait_for(); check('ميسر: الاسترداد وصل للمزود',refunds==[('pay-1',3900)],refunds)
    rp=sql("select count(*) from \"User\" where not \"isDemo\""); a.goto('/admin/settings'); a.fill('input[name=confirm]','حذف'); a.get_by_role('button',name='حذف نهائي').click(); a.wait_for_url('**/admin?purged=1')
    check('حذف بيانات العرض',sql("select (select count(*) from \"Product\" where \"isDemo\")+(select count(*) from \"Store\" where \"isDemo\")+(select count(*) from \"User\" where \"isDemo\")+(select count(*) from \"Order\" where \"isDemo\")")=='0',''); check('طلب المال الحقيقي ومنتجه باقيان بعد الحذف',sql(f"select count(*) from \"OrderItem\" i join \"Order\" o on o.id=i.\"orderId\" where o.\"userId\"='{uid}'")=='1'); check('الحسابات الحقيقية باقية',sql("select count(*) from \"User\"")==rp)
    a.goto('/market'); check('السوق يعمل فارغًا',a.get_by_text('تسوّق حسب التصنيف').count()==1 and a.get_by_text('نسخة عرض').count()==0); a.goto('/'); check('الهبوط يعمل دون متجر فيه 3 منتجات',a.locator('#hn').is_visible()); b.close()
sys.exit(bool(bad))
