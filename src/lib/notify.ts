import 'server-only';
import { db } from './db';
import { emailReady, env } from './env';
import { getSettings } from './settings';
import type { Role } from '@/generated/prisma/client';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

type Mail = { to: string; subject: string; text: string; html: string };
// سكربت Google Apps Script في حساب صاحب الموقع (docs/gmail-script.gs)
async function viaGmail(m: Mail) {
  const r = await fetch(env.gmailUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ key: env.gmailKey, ...m }) });
  const raw = await r.text(); let d: { ok?: boolean; error?: string } = {};
  try { d = JSON.parse(raw); } catch { throw new Error(`Gmail ${r.status}: الرابط لا يرد كما يجب. تأكد أن النشر «Web app» ومتاح لـ Anyone`); }
  if (!d.ok) throw new Error(`Gmail: ${d.error ?? r.status}`);
}
// Brevo عبر HTTPS من دومين زبون، لأن رسائل جيميل الشخصي تروح لمجلد الرسائل غير المرغوبة
async function viaBrevo(m: Mail) {
  const from = env.mailFrom.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  const r = await fetch(env.brevoUrl, {
    method: 'POST', headers: { 'api-key': env.brevoKey, 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ sender: from ? { name: from[1] || 'زَبون', email: from[2] } : { email: env.mailFrom.trim() }, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 240)}`);
}
/** Brevo أولًا إذا انضاف مفتاحه (ولو فشل نرجع لجيميل)، ثم جيميل، ثم خادم SMTP */
async function deliver(m: Mail) {
  const gmail = !!(env.gmailUrl && env.gmailKey);
  if (env.brevoKey) {
    try { return await viaBrevo(m); } catch (e) { if (!gmail) throw e; console.error('Brevo failed, using Gmail:', (e as Error).message); }
  }
  if (gmail) return viaGmail(m);
  const { createTransport } = await import('nodemailer');
  await createTransport(env.smtpUrl).sendMail({ from: env.mailFrom, ...m });
}

export async function sendEmail(to: string, subject: string, body: string, link?: { href: string; label: string }) {
  const full = link ? (/^https:\/\//.test(link.href) ? link.href : env.appUrl + link.href) : '';
  let status = 'not_configured', error: string | undefined;
  if (emailReady()) {
    try {
      await deliver({
        to, subject, text: `${body}\n\n${full}`,
        html: `<div dir="auto" style="font-family:Tahoma,Arial,sans-serif;background:#F4F6FA;padding:32px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px;color:#172B59;line-height:1.8"><b style="color:#2457E6;font-size:20px">زَبون</b><h2 style="font-size:18px">${esc(subject)}</h2><p>${esc(body).replace(/\n/g, '<br>')}</p>${link ? `<a href="${esc(full)}" style="display:inline-block;background:#2457E6;color:#fff;padding:10px 22px;border-radius:10px;text-decoration:none">${esc(link.label)}</a>` : ''}</div></div>`,
      });
      status = 'sent';
    } catch (e) { status = 'failed'; error = String((e as Error).message).slice(0, 300); }
  }
  await db.emailLog.create({ data: { to, subject, status, error } });
  return status === 'sent';
}

type Note = { type: string; ar: string; en: string; href?: string; email?: boolean };
export async function notify(userId: string, n: Note) {
  await db.notification.create({ data: { userId, type: n.type, titleAr: n.ar, titleEn: n.en, href: n.href } });
  if (n.email && (await getSettings()).emailNotifications) {
    const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, isDemo: true } });
    if (u && !u.isDemo) await sendEmail(u.email, n.ar, n.en, n.href ? { href: n.href, label: 'فتح زَبون' } : undefined);
  }
}
export async function notifyMany(userIds: string[], n: Note) {
  if (userIds.length) await db.notification.createMany({ data: userIds.map((userId) => ({ userId, type: n.type, titleAr: n.ar, titleEn: n.en, href: n.href })) });
}
export async function notifyStaff(roles: Role[], n: Note) {
  const staff = await db.user.findMany({ where: { role: { in: ['ADMIN', ...roles] }, status: 'ACTIVE' }, select: { id: true } });
  await notifyMany(staff.map((s) => s.id), n);
}
