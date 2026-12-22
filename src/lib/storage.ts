import 'server-only';
import net from 'node:net';
import { db } from './db';
import { env } from './env';
import { randomToken } from './crypto';
import { DB_FILE_LIMIT, NETLIFY } from './host';
import type { StoredFile } from '@/generated/prisma/client';

const MB = 1024 * 1024;
// حدود Netlify: الطلب 4.5 م.ب، والرد المتدفق 20 م.ب. التخزين السحابي يتجاوزها في التحميل لأنه رابط مباشر.
// أجزاء S3 لا تقل عن 5 م.ب، لذلك يحتاج رفع S3 على Netlify إلى رابط رفع مباشر من المتصفح.
export const PART_SIZE = (NETLIFY ? 4 : 5) * MB;

/** ما يقبله كل غرض رفع. الصور العامة محصورة في صيغ يعاد ترميزها في الخادم. */
export const PURPOSES = {
  PRODUCT_IMAGE: { exts: ['png', 'jpg', 'jpeg', 'webp'], max: 12 * MB, public: true },
  STORE_IMAGE: { exts: ['png', 'jpg', 'jpeg', 'webp'], max: 16 * MB, public: true },
  REVIEW_IMAGE: { exts: ['png', 'jpg', 'jpeg', 'webp'], max: 8 * MB, public: true },
  SITE_IMAGE: { exts: ['png', 'jpg', 'jpeg', 'webp'], max: 12 * MB, public: true },
  PRODUCT_FILE: {
    exts: ['pdf', 'zip', 'rar', 'png', 'jpg', 'jpeg', 'svg', 'psd', 'ai', 'eps', 'mp4', 'mov', 'mp3', 'wav', 'xlsx', 'pptx', 'docx', 'epub', 'ttf', 'otf', 'woff2', 'txt', 'md', 'json', 'csv', 'js', 'ts', 'css', 'html', 'php', 'py'],
    max: env.storage === 's3' ? 5 * 1024 * MB : DB_FILE_LIMIT * MB, public: false,
  },
} as const;
export type Purpose = keyof typeof PURPOSES;

const BLOCKED_IN_ZIP = /\.(exe|bat|cmd|com|scr|pif|msi|vbs|vbe|jse|wsf|ps1|lnk|jar|apk|dll|hta)$/i;

function matchesType(ext: string, head: Buffer): boolean {
  const asc = head.toString('latin1');
  const zip = asc.startsWith('PK\x03\x04') || asc.startsWith('PK\x05\x06');
  switch (ext) {
    case 'pdf': return asc.slice(0, 1024).includes('%PDF-');
    case 'zip': case 'xlsx': case 'pptx': case 'docx': case 'epub': return zip;
    case 'rar': return asc.startsWith('Rar!\x1a\x07');
    case 'png': return asc.startsWith('\x89PNG\r\n\x1a\n');
    case 'jpg': case 'jpeg': return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    case 'webp': return asc.startsWith('RIFF') && asc.slice(8, 12) === 'WEBP';
    case 'psd': return asc.startsWith('8BPS');
    case 'ai': case 'eps': return asc.includes('%PDF-') || asc.startsWith('%!PS') || head.readUInt32BE(0) === 0xc5d0d3c6;
    case 'mp4': case 'mov': return asc.slice(4, 8) === 'ftyp' || asc.slice(4, 8) === 'moov';
    case 'mp3': return asc.startsWith('ID3') || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
    case 'wav': return asc.startsWith('RIFF') && asc.slice(8, 12) === 'WAVE';
    case 'ttf': return head.readUInt32BE(0) === 0x00010000 || asc.startsWith('true');
    case 'otf': return asc.startsWith('OTTO');
    case 'woff2': return asc.startsWith('wOF2');
    case 'svg': return /<svg[\s>]/i.test(asc) && !head.includes(0);
    default: return !head.includes(0); // ملفات نصية وبرمجية
  }
}

let s3Client: import('@aws-sdk/client-s3').S3Client | undefined;
async function s3() {
  const m = await import('@aws-sdk/client-s3');
  s3Client ??= new m.S3Client({
    region: env.s3.region, endpoint: env.s3.endpoint, forcePathStyle: !!env.s3.endpoint,
    credentials: { accessKeyId: env.s3.accessKeyId, secretAccessKey: env.s3.secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { m, c: s3Client, Bucket: env.s3.bucket };
}

export async function startUpload(ownerId: string, purpose: Purpose, name: string, size: number) {
  const rule = PURPOSES[purpose];
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (!(rule.exts as readonly string[]).includes(ext)) return { error: 'type' as const };
  if (!Number.isSafeInteger(size) || size <= 0) return { error: 'empty' as const };
  if (size > rule.max) return { error: 'size' as const, max: rule.max };
  const key = `${purpose.toLowerCase()}/${ownerId}/${randomToken(18)}.${ext}`;
  let uploadId: string | undefined;
  if (env.storage === 's3') {
    const { m, c, Bucket } = await s3();
    uploadId = (await c.send(new m.CreateMultipartUploadCommand({ Bucket, Key: key, ContentType: 'application/octet-stream' }))).UploadId;
  }
  const clean = name.replace(/[\u0000-\u001f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g, '_').slice(-120);
  const f = await db.storedFile.create({ data: { ownerId, purpose, driver: env.storage, key, uploadId, name: clean, ext, size: BigInt(size), partSize: PART_SIZE } });
  return { file: f };
}

export async function putPart(f: StoredFile, index: number, data: Buffer<ArrayBuffer>) {
  const total = Number(f.size), count = Math.ceil(total / f.partSize);
  const expected = index === count - 1 ? total - index * f.partSize : f.partSize;
  if (index < 0 || index >= count || data.length !== expected) return false;
  let etag: string | undefined;
  if (f.driver === 's3') {
    const { m, c, Bucket } = await s3();
    etag = (await c.send(new m.UploadPartCommand({ Bucket, Key: f.key, UploadId: f.uploadId!, PartNumber: index + 1, Body: data }))).ETag;
  }
  const row = { size: data.length, etag, data: f.driver === 'db' ? data : null };
  await db.filePart.upsert({ where: { fileId_index: { fileId: f.id, index } }, create: { fileId: f.id, index, ...row }, update: row });
  return true;
}

export async function* readFile(f: StoredFile): AsyncGenerator<Uint8Array<ArrayBuffer>> {
  if (f.driver === 's3') {
    const { m, c, Bucket } = await s3();
    const o = await c.send(new m.GetObjectCommand({ Bucket, Key: f.key }));
    for await (const chunk of o.Body as AsyncIterable<Uint8Array<ArrayBuffer>>) yield chunk;
    return;
  }
  const count = Math.ceil(Number(f.size) / f.partSize);
  for (let index = 0; index < count; index++) {
    const p = await db.filePart.findUnique({ where: { fileId_index: { fileId: f.id, index } } });
    if (!p?.data) throw new Error('missing file part');
    yield p.data;
  }
}
export async function readAll(f: StoredFile) {
  const out: Uint8Array[] = [];
  for await (const c of readFile(f)) out.push(c);
  return Buffer.concat(out);
}

/** بروتوكول INSTREAM لمحرك ClamAV */
async function clamScan(f: StoredFile): Promise<'clean' | string> {
  const sock = net.connect(env.clamPort, env.clamHost);
  sock.setTimeout(120_000, () => sock.destroy(new Error('clamav timeout')));
  const answer = new Promise<string>((res, rej) => {
    let s = '';
    sock.on('data', (d) => { s += d; }); sock.on('end', () => res(s)); sock.on('error', rej);
  });
  sock.write('zINSTREAM\0');
  for await (const c of readFile(f)) {
    const len = Buffer.alloc(4); len.writeUInt32BE(c.length);
    sock.write(len); if (!sock.write(c)) await new Promise((r) => sock.once('drain', r));
  }
  sock.write(Buffer.alloc(4));
  const r = (await answer).replace(/\0/g, '').trim();
  if (/ OK$/.test(r)) return 'clean';
  if (/FOUND$/.test(r)) return r;
  throw new Error(r || 'clamav: empty answer');
}

export async function completeUpload(f: StoredFile): Promise<{ ok: true } | { ok: false; reason: 'incomplete' | 'type' | 'malware' | 'scan' }> {
  if (f.status === 'READY') return { ok: true };
  const parts = await db.filePart.findMany({ where: { fileId: f.id }, orderBy: { index: 'asc' }, select: { index: true, size: true, etag: true } });
  if (parts.reduce((a, p) => a + p.size, 0) !== Number(f.size)) return { ok: false, reason: 'incomplete' };
  if (f.driver === 's3') {
    const { m, c, Bucket } = await s3();
    await c.send(new m.CompleteMultipartUploadCommand({ Bucket, Key: f.key, UploadId: f.uploadId!, MultipartUpload: { Parts: parts.map((p) => ({ PartNumber: p.index + 1, ETag: p.etag! })) } }));
  }
  const reject = async (reason: 'type' | 'malware' | 'scan', note: string) => {
    await db.storedFile.update({ where: { id: f.id }, data: { status: 'REJECTED', scan: reason === 'malware' ? 'INFECTED' : 'PENDING', scanNote: note.slice(0, 200) } });
    await removeBytes(f);
    return { ok: false as const, reason };
  };
  let head = Buffer.alloc(0), tail = Buffer.alloc(0), bad = '';
  const zipLike = ['zip', 'xlsx', 'pptx', 'docx', 'epub'].includes(f.ext);
  for await (const c of readFile(f)) {
    if (head.length < 4096) head = Buffer.concat([head, c]).subarray(0, 4096);
    const win = Buffer.concat([tail, c]);
    if (win.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')) bad = 'EICAR';
    if (zipLike) for (let i = win.indexOf('PK\x03\x04'); i >= 0 && i + 30 < win.length; i = win.indexOf('PK\x03\x04', i + 4)) {
      const n = win.subarray(i + 30, i + 30 + win.readUInt16LE(i + 26)).toString('utf8');
      if (BLOCKED_IN_ZIP.test(n)) bad = `blocked entry ${n}`;
    }
    if (f.ext === 'svg' && /<script|\son\w+\s*=|javascript:/i.test(win.toString('latin1'))) bad = 'active svg content';
    tail = win.subarray(-600);
  }
  if (!matchesType(f.ext, Buffer.concat([head, Buffer.alloc(8)]).subarray(0, Math.max(head.length, 8)))) return reject('type', 'content does not match extension');
  if (bad) return reject('malware', bad);
  let scan: 'CLEAN' | 'UNSCANNED' = 'UNSCANNED';
  if (env.clamHost) {
    try {
      const r = await clamScan(f);
      if (r !== 'clean') return reject('malware', r);
      scan = 'CLEAN';
    } catch (e) { return reject('scan', String((e as Error).message)); }
  }
  if (PURPOSES[f.purpose as Purpose].public) {
    try { const sharp = (await import('sharp')).default; await sharp(await readAll(f), { limitInputPixels: 60e6 }).metadata(); } catch { return reject('type', 'unreadable image'); }
  }
  await db.storedFile.update({ where: { id: f.id }, data: { status: 'READY', scan } });
  return { ok: true };
}

export async function removeBytes(f: StoredFile) {
  if (f.driver === 's3') {
    const { m, c, Bucket } = await s3();
    await c.send(new m.DeleteObjectCommand({ Bucket, Key: f.key })).catch(() => {});
  }
  await db.filePart.deleteMany({ where: { fileId: f.id } });
}
export async function presign(f: StoredFile, seconds: number) {
  const { m, c, Bucket } = await s3();
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  return getSignedUrl(c, new m.GetObjectCommand({ Bucket, Key: f.key, ResponseContentDisposition: disposition(f.name) }), { expiresIn: seconds });
}
export const disposition = (name: string) =>
  `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`;
/** ملف رفعه المستخدم نفسه، مكتمل ومفحوص، وللغرض الصحيح */
export async function ownReadyFile(id: string, ownerId: string, purpose: Purpose) {
  return db.storedFile.findFirst({ where: { id, ownerId, purpose, status: 'READY' } });
}
