import 'server-only';
import { db } from './db';
import { env } from './env';
import { getSettings } from './settings';
import type { Role } from '@/generated/prisma/client';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export async function sendEmail(to: string, subject: string, body: string, link?: { href: string; label: string }) {
  let status = 'not_configured', error: string | undefined;
  if (env.smtpUrl) {
    try {
      const { createTransport } = await import('nodemailer');
      await createTransport(env.smtpUrl).sendMail({
        from: env.mailFrom, to, subject, text: `${body}\n\n${link ? env.appUrl + link.href : ''}`,
        html: `<div dir="auto" style="font-family:Tahoma,Arial,sans-serif;background:#F4F6FA;padding:32px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px;color:#172B59;line-height:1.8"><b style="color:#2457E6;font-size:20px">زَبون</b><h2 style="font-size:18px">${esc(subject)}</h2><p>${esc(body).replace(/\n/g, '<br>')}</p>${link ? `<a href="${env.appUrl}${link.href}" style="display:inline-block;background:#2457E6;color:#fff;padding:10px 22px;border-radius:10px;text-decoration:none">${esc(link.label)}</a>` : ''}</div></div>`,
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
