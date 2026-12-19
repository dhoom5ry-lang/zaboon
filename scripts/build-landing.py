"""يحوّل صفحة الهبوط الأصلية إلى قالب: كل تبديل مذكور هنا، وما عداه يبقى حرفيًا كما صُمم.
الاستخدام: python3 scripts/build-landing.py original.html src/landing/landing.html"""
import sys
s=open(sys.argv[1],encoding='utf8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)>=1,a[:90]; s=s.replace(a,b) if n==0 else s.replace(a,b,n)
def cut(a,b,new=''):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
# كلمة «زَبون» بخط ثمانية Serif Display Black ونون ممدودة (مسارات فقط)، ورمز الزاي كما هو
cut('<symbol id="lg"','<symbol id="sy"',open('src/landing/wordmark.svg',encoding='utf8').read())
r('.lo svg{width:168px;height:46px}','.lo svg{width:194px;height:46px}'); r('.lo svg{width:132px;height:36px}','.lo svg{width:152px;height:36px}')
r('<svg width="128" height="35">','<svg width="148" height="35">'); r('<svg width="180" height="49"','<svg width="207" height="49"')
# الرأس: وصف، أيقونات، والخط من خادمنا
cut('<meta name="claude:search"','<meta name="viewport"','<meta name="description" content="بِع ملفاتك وأكوادك الرقمية من متجرك الخاص في زَبون. سمِّ متجرك وشوفه يتكوّن قدامك."><meta property="og:title" content="زَبون | بِع منتجاتك الرقمية"><meta property="og:image" content="/icon-512.png"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/apple-icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#EA580C">\n')
AR='U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'
LA='U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
ff=''.join(f'@font-face{{font-family:"IBM Plex Sans Arabic";font-weight:{w};font-display:swap;src:url(/fonts/plex-{n}-{w}.woff2) format("woff2");unicode-range:{u}}}' for w in (400,500,600,700) for n,u in (('arabic',AR),('latin',LA)))
cut('<link rel="stylesheet"','<style>'); r('<style>\n:root','<style>\n'+ff+'\n.tg{display:inline-flex;align-self:flex-start;align-items:center;gap:7px;font-size:13px;font-weight:500;line-height:1.7;border-radius:8px;padding:3px 10px;background:var(--tint);color:var(--blue);white-space:nowrap}.tg::before{content:"";width:8px;height:8px;background:currentColor;transform:rotate(45deg) scale(.8)}h3 .tg{margin-inline-start:8px;vertical-align:middle}\n:root')
TG='<span class="tg">قريباً</span>'
# القائمة: السوق والدخول الحقيقيان
r('<nav id="nav"><a href="#tools">','<nav id="nav"><a href="/market">السوق</a><a href="#tools">')
r('<a href="#faq">الأسئلة</a></nav><button class="btn" data-open>','<a href="#faq">الأسئلة</a><a href="__ACCOUNT_HREF__">__ACCOUNT_LABEL__</a></nav><button class="btn" data-open>')
# ما لم يُبنَ بعد يحمل وسم «قريباً»
r('حدّد سعرك واستقبل الطلبات.</p>','حدّد سعرك واستقبل الطلبات.</p><span class="tg" style="margin-top:16px">قريباً</span>')
r('<h3>السلة المتروكة</h3>',f'<h3>السلة المتروكة{TG}</h3>'); r('<h3>فريقك بصلاحيات</h3>',f'<h3>فريقك بصلاحيات{TG}</h3>')
r('<p class="m" style="margin-top:16px">هذا الربط من خطة المنصة، وما هو مفعّل في النموذج.</p>','<span class="tg" style="margin-top:16px">قريباً</span>')
# أرقام حقيقية
r('<section class="try">','<!--TRY--><section class="try">'); r('<style>.steps{','<!--/TRY--><style>.steps{')
cut('<i style="height:34%"></i>','</div></div><h3>مبيعاتك','__BARS__')
r('رصيدك<b>1,840 ر.س</b>متاح للسحب','رصيدك<b>__BAL__ ر.س</b>متاح للسحب'); r('طلبات اليوم<b>12</b>','طلبات اليوم<b>__ORDERS__</b>'); r('زباين جدد<b>5</b>','زباين جدد<b>__NEW__</b>')
cut('<div class="ln"><b>قالب سيرة ذاتية</b><span class="dot">','</div></div></section>\n\n<style>.sw','__SALES__')
# الباقات من قاعدة البيانات، شهري فقط
cut('<div class="sw" id="sw">','<div class="pl" id="pl">'); r('الأسعار والرسوم مقترحة، وتتحدد قبل الإطلاق.','العمولة تُخصم من كل عملية بيع. مدة الباقة 30 يوم، وما تتجدد تلقائياً.')
cut('<a href="#tools">الأدوات</a><a href="#links">الربط</a><a href="#app">التطبيق</a><a href="#plans">الباقات</a><a href="#faq">الأسئلة</a></nav><p class="m">','</p></div></footer>','<a href="/market">السوق</a><a href="#plans">الباقات</a><a href="/page/help">المساعدة</a><a href="/page/terms">الشروط</a><a href="/page/privacy">الخصوصية</a><a href="/contact">تواصل معنا</a></nav><p class="m">__NOTE__')
# النافذة التجريبية استُبدلت بصفحة التسجيل الحقيقية
cut('<style>dialog{','<script>{'); r('<script>{\nconst $=','<script type="application/json" id="zb">__DATA__</script>\n<script nonce="__NONCE__">{\nconst Z=JSON.parse(document.getElementById("zb").textContent);\nconst $=')
cut("const P=[['قالب سيرة","let bal=0","const C=['#EA580C','#1A1A1F','#F07A3A'],P=(Z.shop?.items||[]).map((x,i)=>[x.title,x.sub,x.price,C[i%3],x.kind,x.file,x.slug]);\n")
r('<i>ن</i><div><b>متجر نورة</b><span class="m">متجر تجريبي</span></div>','<i>${esc(Z.shop?.initial||"")}</i><div><b>${esc(Z.shop?.name||"")}</b><span class="m">من متاجر زَبون</span></div>')
r('<b>${p[0]}</b><span class="m">${p[1]}</span></span><b>${p[2]} ر.س</b></button>','<b>${esc(p[0])}</b><span class="m">${esc(p[1])}</span></span><b>${p[2]} ر.س</b></button>')
r('<b>${cur[0]}</b><span class="m">${cur[1]}</span>','<b>${esc(cur[0])}</b><span class="m">${esc(cur[1])}</span>')
r('<span class="m">${cur[0]}</span></div><div class="code" dir="ltr">${cur[4]==\'key\'?\'ZBN4-72KQ-DEMO\':cur[4]==\'file\'?\'cv-template.docx\':\'icons-120.zip\'}</div>','<span class="m">${esc(cur[0])}</span></div><div class="code" dir="auto" style="overflow-wrap:anywhere">${cur[4]==\'key\'?\'ZBN4-72KQ-DEMO\':esc(cur[5])}</div><a class="btn" style="margin-bottom:8px" href="/product/${encodeURIComponent(cur[6])}">افتح صفحة المنتج</a>')
r("shop('list');\n$('shop').onclick","if($('shop')){shop('list');\n$('shop').onclick"); r("$('bal').textContent=bal+' ر.س'},800)}};","$('bal').textContent=bal+' ر.س'},800)}}};")
r("{bal+=cur[2];","{bal=Math.round((bal+cur[2]*(1-Z.fee))*100)/100;"); r('<span>${cur[0]}، تم التسليم</span>','<span>${esc(cur[0])}، صافيك بعد العمولة</span>')
cut("$('src').innerHTML=[[","const T=[[","$('src').innerHTML=Z.sources.map(r=>`<div class=\"hb\"><span>${r[0]}</span><div><i style=\"width:${r[1]/Z.sources[0][1]*100}%\"></i></div><b>${Z.sourcesReal?r[1]+'%':''}</b></div>`).join('');\n")
r("['خدمات','pen','تصميم، ترجمة، استشارات',","['خدمات','pen','تصميم، ترجمة، استشارات "+TG.replace('"','\\"').replace('\\"','"')+"',"); r("['دورات','play','دروس مسجلة',","['دورات','play','دروس مسجلة "+TG+"',")
cut("const L=[['البداية'","const pl=y","const L=Z.plans;\n")
r('<h3>${p[0]}</h3><div class="pr">${p[1]?Math.round(p[1]*(y?.8:1)):0}','<h3>${esc(p[0])}</h3><div class="pr">${p[1]}'); r("${x}</li>`).join('')}</ul><button class=\"btn ${i==1","${esc(x)}</li>`).join('')}</ul><button class=\"btn ${i==1"); r("ر.س${p[1]?' شهرياً':''}","ر.س${p[1]!='0'?' شهرياً':''}"); r('data-open>${p[4]}</button></div>','data-open>${esc(p[4])}</button></div>')
cut("$('sw').onclick","$('fl').innerHTML"); r(' الخدمات تسلّمها أنت من صفحة الطلب.','')
cut("// dialog\n","document.addEventListener('click'","""// الأزرار تفتح التسجيل الحقيقي، ومعها الاسم الذي كتبه الزائر
const join=v=>{location.href=Z.cta+(v&&!Z.seller?'?store='+encodeURIComponent(v):'')};
""")
r("{form();$('dg').showModal();$('sn').focus()}if(e.target.closest('[data-x]')||e.target==$('dg'))$('dg').close();","join($('hn').value.trim());")
cut("const show=v=>{","$('hf').onsubmit"); r("$('hn').blur();show(v);$('dg').showModal()};","join(v)};")
for bad in ("$('dg')","$('sn')","show(v)","googleapis"): assert bad not in s,bad
open(sys.argv[2],'w',encoding='utf8').write(s); print('ok',len(s))
