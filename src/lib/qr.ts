import 'server-only';
import QRCode from 'qrcode';

export const QR_COLORS = ['#335C9A', '#B85C38', '#292421', '#2457E6', '#111827', '#0E7C66', '#7A3FF2', '#B4235A'];
/** آخر 10 خانات من معرّف المنتج، ليبقى الرابط قصيرًا والرمز قليل النقاط وسهل القراءة */
export const qrCode = (id: string) => id.slice(-10);

/** رمز QR دائري النقاط بأربع حلقات في الزوايا. الحلقة الرابعة زينة تغطي 64 خانة، ويعوّضها تصحيح الخطأ H (30%). */
export function qrSvg(text: string, color: string) {
  // نختار القناع الذي تكون خانات الزاوية فيه أقرب إلى شكل الحلقة، فيقل ما يحتاج تصحيحًا
  const ring = (x: number, y: number) => x < 0 || y < 0 ? false : x === 0 || y === 0 || x === 6 || y === 6 || (x > 1 && x < 5 && y > 1 && y < 5);
  let best: { size: number; on: (r: number, c: number) => boolean; bad: number } | null = null;
  for (let mask = 0; mask < 8; mask++) {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: 'H', maskPattern: mask as 0 }), size = modules.size, on = (r: number, c: number) => !!modules.get(r, c);
    let bad = 0;
    for (let r = size - 8; r < size; r++) for (let c = size - 8; c < size; c++) if (on(r, c) !== ring(c - size + 7, r - size + 7)) bad++;
    if (!best || bad < best.bad) best = { size, on, bad };
  }
  const { size, on } = best!, quiet = 4, full = size + quiet * 2;
  const corner = (r: number, c: number) => (r < 8 || r >= size - 8) && (c < 8 || c >= size - 8);
  let dots = '';
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (on(r, c) && !corner(r, c)) dots += `<circle cx="${c + quiet + 0.5}" cy="${r + quiet + 0.5}" r=".5"/>`;
  for (const y of [3.5, size - 3.5]) for (const x of [3.5, size - 3.5]) dots += `<circle cx="${x + quiet}" cy="${y + quiet}" r="3" fill="none" stroke="${color}"/><circle cx="${x + quiet}" cy="${y + quiet}" r="1.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${full * 10}" height="${full * 10}"><rect width="${full}" height="${full}" fill="#fff"/><g fill="${color}">${dots}</g></svg>`;
}
