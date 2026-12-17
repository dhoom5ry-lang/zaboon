/** مصدر الزيارة: من utm_source أولًا ثم من الموقع المحيل. لا نخزّن الرابط نفسه. */
export const SOURCES: Record<string, [string, string]> = { instagram: ['إنستقرام', 'Instagram'], tiktok: ['تيك توك', 'TikTok'], google: ['قوقل', 'Google'], snapchat: ['سناب شات', 'Snapchat'], x: ['إكس', 'X'], youtube: ['يوتيوب', 'YouTube'], whatsapp: ['واتساب', 'WhatsApp'], telegram: ['تيليجرام', 'Telegram'], qr: ['رمز QR', 'QR code'], direct: ['مباشر', 'Direct'], other: ['مواقع أخرى', 'Other'] };
const MATCH: [RegExp, string][] = [[/instagram|^ig$/, 'instagram'], [/tiktok/, 'tiktok'], [/google/, 'google'], [/snap/, 'snapchat'], [/^x$|(^|\.)x\.com|twitter|^t\.co$/, 'x'], [/youtu/, 'youtube'], [/whatsapp|^wa(\.me)?$/, 'whatsapp'], [/telegram|^t\.me$/, 'telegram'], [/^qr$/, 'qr']];
export function sourceOf(utm: string | null, referer: string | null, host: string | null): string | null {
  let v = utm?.trim().toLowerCase() ?? '';
  if (!v && referer) { try { const h = new URL(referer).host.toLowerCase(); if (h !== host?.toLowerCase()) v = h; } catch { /* محيل غير صالح */ } }
  return v ? MATCH.find(([r]) => r.test(v))?.[1] ?? 'other' : null;
}
