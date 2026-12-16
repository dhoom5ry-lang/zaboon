"""استعادة كلمة المرور والبريد مقابل خادم محلي يحاكي Brevo. شغّل الخادم بـ BREVO_API_KEY=test-key وBREVO_API_URL=http://localhost:9200/v3/smtp/email"""
import os, re, json, threading, sys, time, subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BASE','http://localhost:3000'); DB=os.environ['DATABASE_URL']; mail=[]; mode={'c':201}; bad=0
class M(BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):
        bad=mode['c']!=201; b=json.dumps({'ok':not bad,'error':'Key not found'} if bad else {'ok':True}).encode(); s.send_response(200); s.end_headers(); s.wfile.write(b)
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['content-length'])))
        if s.path=='/exec': mail.append((d['key'],{'to':[{'email':d['to']}],'sender':{'email':os.environ['ADMIN_EMAIL']},'htmlContent':d['html'],'textContent':d['text']})); s.send_response(302); s.send_header('location','http://localhost:9200/echo'); s.end_headers(); return
        mail.append((s.headers['api-key'],d)); b=json.dumps({'messageId':'x'} if mode['c']==201 else {'code':'unauthorized','message':'Key not found'}).encode(); s.send_response(mode['c']); s.end_headers(); s.wfile.write(b)
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9200),M).serve_forever,daemon=True).start()
def sql(q): return subprocess.run(['psql',DB,'-tAc',q],capture_output=True,text=True,check=True).stdout.strip()
def check(n,c,i=''):
    global bad; bad+=not c; print('  ok ' if c else 'FAIL',n,'' if c else i)
T=str(int(time.time())); E=f'forgot{T}@t.test'; sql('delete from "RateLimit"')
def links(): return [re.search(r'http\S+/reset\?token=\S+',d['textContent'])[0] for _,d in mail if '/reset?' in d['textContent']]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    def page(w=1280): p=b.new_context(base_url=BASE,viewport={'width':w,'height':850}).new_page(); p.set_default_timeout(15000); return p
    go=lambda p,x: p.locator('main').get_by_role('button',name=x,exact=True).first.click()
    def login(p,e,w): p.goto('/login'); p.fill('main input[name=email]',e); p.fill('main input[name=password]',w); go(p,'تسجيل الدخول')
    def setpw(p,link,w): p.goto(link); p.fill('input[name=password]',w); go(p,'حفظ')
    def forgot(e):
        n=len(links()); p=page(); p.goto('/forgot'); p.fill('main input[name=email]',e); go(p,'أرسل الرابط'); p.get_by_text('إن كان البريد مسجّلًا').first.wait_for(); p.wait_for_timeout(1200); return links()[n:]
    u=page(); u.goto('/register'); u.fill('input[name=name]','ناسي الكلمة'); u.fill('main input[name=email]',E); u.fill('input[name=password]','Old-pass-2026'); u.check('input[name=terms]'); go(u,'إنشاء الحساب'); u.wait_for_url(BASE+'/market')
    first=forgot(E); k,d=mail[-1]; check('الرسالة تصل لصاحبها عبر Brevo',len(first)==1 and k=='test-key' and d['to']==[{'email':E}] and d['sender']['email']==os.environ['ADMIN_EMAIL'] and d['htmlContent'],mail[-1:])
    check('بريد غير مسجّل: نفس الرد ولا رسالة',forgot('nobody@t.test')==[])
    second=forgot(E); x=page(); setpw(x,first[0],'New-pass-2026'); x.get_by_text('انتهت صلاحية الرابط').first.wait_for(); check('طلب رابط جديد يلغي القديم',True)
    for _ in range(9): login(x,E,'wrong-pass-xx'); x.locator('main [role=alert]').first.wait_for()
    setpw(x,second[0],'New-pass-2026'); x.wait_for_url('**/login?reset=1'); u.goto('/account'); check('التغيير يُخرج كل الأجهزة','/login' in u.url)
    login(x,E,'New-pass-2026'); x.wait_for_url(BASE+'/market'); check('يدخل بالجديدة حتى لو كان مقفلًا من المحاولات',True)
    login(u,E,'Old-pass-2026'); u.locator('main [role=alert]').first.wait_for(); check('القديمة لا تعمل',True)
    y=page(); setpw(y,second[0],'Other-pass-2026'); y.locator('main [role=alert]').first.wait_for(); check('الرابط لمرة واحدة',True)
    a=page(390); login(a,os.environ['ADMIN_EMAIL'],os.environ['ADMIN_PASSWORD']); a.wait_for_url('**/admin'); n=len(mail); go(a,'أرسل لي رسالة تجربة'); a.get_by_text('أُرسلت إلى').first.wait_for(); check('رسالة التجربة',len(mail)==n+1)
    mode['c']=401; go(a,'أرسل لي رسالة تجربة'); a.get_by_text('Key not found').first.wait_for(); check('خطأ المفتاح يظهر للمدير',True); mode['c']=201
    a.goto(f'/admin/users?q={E}'); go(a,'رابط استعادة كلمة المرور'); L=a.locator('input[readonly]'); L.wait_for(); link=L.input_value(); a.screenshot(path='/tmp/rl.png')
    check('لا تمدد أفقي',a.evaluate('document.documentElement.scrollWidth<=innerWidth')); check('لا يُحفظ الرابط في السجل',sql(f"select count(*) from \"AuditLog\" where action='user.resetLink' and \"AuditLog\"::text like '%{E}%'")=='1' and sql(f"select count(*) from \"AuditLog\" where \"AuditLog\"::text like '%{link.split('=')[1]}%'")=='0')
    setpw(y,link,'Admin-link-2026'); y.wait_for_url('**/login?reset=1'); login(y,E,'Admin-link-2026'); y.wait_for_url(BASE+'/market'); check('رابط المدير يعمل',True)
    a.goto('/admin/users?q='+os.environ['ADMIN_EMAIL']); check('المدير لا يولّد رابطًا لنفسه',a.get_by_role('button',name='رابط استعادة كلمة المرور').count()==0); b.close()
print('فشل',bad); sys.exit(bool(bad))
