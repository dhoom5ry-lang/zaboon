// Zaboon WhatsApp verification codes.
// POST /wa-otp/send  {phone:"+9665XXXXXXXX"}         -> sends a 6-digit code on WhatsApp
// POST /wa-otp/check {phone:"+9665XXXXXXXX", code}   -> {ok:true} when the code matches
// GET  /wa-otp/status                                -> {ready:true} once WhatsApp is configured
// Settings come from environment variables set in Render (never in code):
//   WA_TOKEN            WhatsApp Cloud API access token (secret, entered by the owner in Render)
//   WA_PHONE_ID         WhatsApp business phone number ID
//   WA_TEMPLATE         approved authentication template name
//   WA_LANG             template language code, e.g. ar
//   GRAPH_VERSION       Graph API version, default v25.0
//   ALLOW_ORIGINS       comma-separated sites allowed to call this server
const http = require('http');
const crypto = require('crypto');

const env = process.env;
const GRAPH = env.GRAPH_VERSION || 'v25.0';
const ORIGINS = (env.ALLOW_ORIGINS || 'https://zaboon-web.onrender.com').split(',').map(s => s.trim()).filter(Boolean);
const ready = () => !!(env.WA_TOKEN && env.WA_PHONE_ID && env.WA_TEMPLATE);

const TTL = 5 * 60e3, MAX_TRIES = 5;
const codes = new Map();   // phone -> {hash, exp, tries}
const sends = new Map();   // key -> [timestamps]

const hash = (phone, code) => crypto.createHash('sha256').update(phone + ':' + code).digest('hex');
const okPhone = p => /^\+9665\d{8}$/.test(p);
const limited = (key, perMin, perHour) => {
  const now = Date.now(), arr = (sends.get(key) || []).filter(t => now - t < 3600e3);
  if (arr.filter(t => now - t < 60e3).length >= perMin || arr.length >= perHour) { sends.set(key, arr); return true; }
  arr.push(now); sends.set(key, arr); return false;
};
setInterval(() => { const n = Date.now(); for (const [k, v] of codes) if (v.exp < n) codes.delete(k); }, 60e3).unref();

const send = (res, status, obj, origin) => {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin && ORIGINS.includes(origin)) { h['Access-Control-Allow-Origin'] = origin; h['Vary'] = 'Origin'; }
  res.writeHead(status, h); res.end(JSON.stringify(obj));
};
const body = req => new Promise((ok, no) => {
  let b = ''; req.on('data', c => { b += c; if (b.length > 2000) { no(new Error('big')); req.destroy(); } });
  req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } });
});

const waSend = async (phone, code) => {
  const r = await fetch(`https://graph.facebook.com/${GRAPH}/${env.WA_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.WA_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', recipient_type: 'individual', to: phone.slice(1), type: 'template',
      template: {
        name: env.WA_TEMPLATE, language: { code: env.WA_LANG || 'ar' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] }
        ]
      }
    })
  });
  if (!r.ok) { const t = await r.text().catch(() => ''); console.error('whatsapp send failed', r.status, t.slice(0, 300)); throw new Error('wa'); }
};

http.createServer(async (req, res) => {
  const origin = req.headers.origin, url = req.url.split('?')[0];
  if (req.method == 'OPTIONS') {
    const h = { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' };
    if (origin && ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
    res.writeHead(204, h); return res.end();
  }
  if (url == '/healthz') return send(res, 200, { ok: true }, origin);
  if (url == '/wa-otp/status') return send(res, 200, { ready: ready() }, origin);
  if (req.method != 'POST' || !['/wa-otp/send', '/wa-otp/check'].includes(url)) return send(res, 404, { error: 'not_found' }, origin);
  if (origin && !ORIGINS.includes(origin)) return send(res, 403, { error: 'origin' }, origin);
  let b; try { b = await body(req); } catch (e) { return send(res, 400, { error: 'bad_request' }, origin); }
  const phone = String(b.phone || '');
  if (!okPhone(phone)) return send(res, 400, { error: 'phone' }, origin);
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  if (url == '/wa-otp/send') {
    if (!ready()) return send(res, 503, { error: 'not_configured' }, origin);
    if (limited('p' + phone, 1, 5) || limited('i' + ip, 3, 20)) return send(res, 429, { error: 'too_many' }, origin);
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try { await waSend(phone, code); } catch (e) { return send(res, 502, { error: 'send_failed' }, origin); }
    codes.set(phone, { hash: hash(phone, code), exp: Date.now() + TTL, tries: 0 });
    return send(res, 200, { ok: true }, origin);
  }
  const c = codes.get(phone), code = String(b.code || '');
  if (!c || c.exp < Date.now()) { codes.delete(phone); return send(res, 200, { ok: false, expired: true }, origin); }
  if (++c.tries > MAX_TRIES) { codes.delete(phone); return send(res, 200, { ok: false, expired: true }, origin); }
  const ok = /^\d{6}$/.test(code) && crypto.timingSafeEqual(Buffer.from(hash(phone, code)), Buffer.from(c.hash));
  if (ok) codes.delete(phone);
  return send(res, 200, { ok }, origin);
}).listen(env.PORT || 10000, () => console.log('zaboon wa-otp listening'));
