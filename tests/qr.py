"""رمز QR للمنتج: ملكيته، وقراءته بقارئين مختلفين بأحجام وزوايا، ووجهته."""
import os, sys, time, subprocess
import cv2, numpy as np, zxingcpp
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:3000'); DB = os.environ['DATABASE_URL']; LINK = os.environ['APP_URL']; ok = 0; bad = []
def sql(q): return subprocess.run(['psql', DB, '-tAc', q], capture_output=True, text=True, check=True).stdout.strip()
def check(n, c, i=''):
    global ok
    if c: ok += 1; print('  ok ', n)
    else: bad.append(n); print('FAIL', n, i)
def cv(im): return cv2.QRCodeDetector().detectAndDecode(im)[0]
def zx(im): r = zxingcpp.read_barcodes(im); return r[0].text if r else ''
def variants(im):
    s = lambda n: cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA); m = s(700); c = cv2.copyMakeBorder(m, 250, 250, 250, 250, cv2.BORDER_CONSTANT, value=(225, 228, 232)); w = c.shape[0]
    rot = lambda a: cv2.warpAffine(c, cv2.getRotationMatrix2D((w/2, w/2), a, 1), (w, w), borderValue=(225, 228, 232))
    p = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, w], [0, w]]), np.float32([[90, 60], [w-40, 0], [w-120, w-50], [20, w]]))
    return {'كبير': s(1200), 'صغير 220': s(220), 'مائل 12': rot(12), 'مقلوب': rot(180), 'مائل 45': rot(45), 'من زاوية': cv2.warpPerspective(c, p, (w, w), borderValue=(225, 228, 232)), 'ضبابي': cv2.GaussianBlur(m, (7, 7), 0), 'إضاءة ضعيفة': (c * 0.45 + 20).astype(np.uint8)}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); c = b.new_context(base_url=BASE, viewport={'width': 390, 'height': 844}, accept_downloads=True); p = c.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    row = sql("select p.id||'|'||p.slug||'|'||u.email from \"Product\" p join \"Store\" s on s.id=p.\"storeId\" join \"User\" u on u.id=s.\"ownerId\" where p.status='APPROVED' and u.email='seller1@demo.zaboon.test' and length(p.id)>=20").split('\n'); pid, slug, mail = row[0].split('|')
    check('غير المسجل لا يولّد', c.request.get(f'/api/qr/{pid}').status == 401)
    sql(f"update \"User\" set \"passwordHash\"=(select \"passwordHash\" from \"User\" where email='{os.environ['ADMIN_EMAIL']}') where email='{mail}'")
    p.goto('/login'); p.fill('main input[name=email]', mail); p.fill('main input[name=password]', os.environ['ADMIN_PASSWORD']); p.locator('main').get_by_role('button', name='تسجيل الدخول', exact=True).first.click(); p.wait_for_url(BASE + '/market')
    other = sql("select p.id from \"Product\" p join \"Store\" s on s.id=p.\"storeId\" join \"User\" u on u.id=s.\"ownerId\" where u.email<>'seller1@demo.zaboon.test' limit 1"); check('لا يولّد لمنتج غيره', c.request.get(f'/api/qr/{other}').status == 404)
    p.goto('/seller/products'); p.locator(f'a[href="/seller/products/{pid}#qr"]').click(); p.locator('#qr img').wait_for(); p.locator('#qr').scroll_into_view_if_needed(); p.wait_for_timeout(1200); p.locator('#qr').screenshot(path='/tmp/qr-panel.png')
    with p.expect_download() as d: p.get_by_text('تحميل الصورة').click()
    d.value.save_as('/tmp/qr.png'); im = cv2.imread('/tmp/qr.png'); want = f'{LINK}/q/{pid[-10:]}'; check('صورة 1800', im.shape == (1800, 1800, 3), im.shape)
    for n, v in variants(im).items(): a, o = zx(v), cv(v); check(f'يُقرأ: {n}', want in (a, o), (a, o)); print('      zxing', a == want, ' opencv', o == want)
    fails = 0; ids = [r.split('|')[0] for r in row] ; cols = ['335C9A', '2457E6', '172B59', '111827', '0E7C66', '7A3FF2', 'B4235A']
    for i, x in enumerate(ids * 7):
        col = cols[(i + i // max(1, len(ids))) % 7]; g = cv2.resize(cv2.imdecode(np.frombuffer(c.request.get(f'/api/qr/{x}?type=png&color={col}').body(), np.uint8), 1), (500, 500), interpolation=cv2.INTER_AREA); fails += zx(g) != f'{LINK}/q/{x[-10:]}'
        if i > 60: break
    check(f'كل المنتجات والألوان تُقرأ ({min(62, len(ids)*7)})', fails == 0, fails)
    v = b.new_context(base_url=BASE).new_page(); v.goto(want.replace(LINK, BASE)); check('يفتح صفحة المنتج', f'/product/{slug}' in __import__('urllib.parse').parse.unquote(v.url), v.url); check('الوجهة تحمل مصدر QR', 'utm_source=qr' in v.url, v.url)
    check('رمز غير معروف لا يعلّق', c.request.get('/q/zzzzzzzzzz').url.endswith('/market')); check('لا أخطاء', not errs, errs[:2]); b.close()
print(f'\nنجح {ok}، فشل {len(bad)}', bad); sys.exit(bool(bad))
