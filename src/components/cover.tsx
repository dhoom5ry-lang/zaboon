import type { ReactNode } from 'react';

type P = { bg: string; fg: string; ac: string; lo: string };
// درجات الهوية فقط: الأزرق الملكي، الكحلي، الأبيض، الرمادي، ومشتقاتها الفاتحة
const PALETTES: Record<string, P> = {
  royal: { bg: '#B85C38', fg: '#FFFFFF', ac: '#F0C9AE', lo: '#9E4C2D' },
  ink: { bg: '#292421', fg: '#FFFFFF', ac: '#E18A54', lo: '#3A322D' },
  mist: { bg: '#F6E4D8', fg: '#292421', ac: '#B85C38', lo: '#FFFFFF' },
  sand: { bg: '#F4F6FA', fg: '#292421', ac: '#D2774C', lo: '#FFFFFF' },
  sage: { bg: '#EDD2BF', fg: '#292421', ac: '#B85C38', lo: '#FAF1E8' },
  clay: { bg: '#D2774C', fg: '#FFFFFF', ac: '#F4DCC8', lo: '#B85C38' },
  night: { bg: '#0F1D3D', fg: '#FFFFFF', ac: '#5F8BFF', lo: '#292421' },
};
const KEYS = Object.keys(PALETTES);
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function wrap(s: string, n: number, max = 3) {
  const out: string[] = [];
  for (const w of s.split(' ')) {
    const last = out.at(-1);
    if (last != null && (last + ' ' + w).length <= n) out[out.length - 1] = last + ' ' + w; else out.push(w);
  }
  return out.slice(0, max);
}
function T({ s, x, y, size, fill, w = 700, lh = 1.3, n = 14, anchor = 'middle', max }: { s: string; x: number; y: number; size: number; fill: string; w?: number; lh?: number; n?: number; anchor?: 'start' | 'middle' | 'end'; max?: number }) {
  const ls = wrap(s, n, max);
  return <text x={x} y={y - ((ls.length - 1) * size * lh) / 2} fontSize={size} fontWeight={w} fill={fill} textAnchor={anchor} dominantBaseline="middle">{ls.map((l, i) => <tspan key={i} x={x} dy={i ? size * lh : 0}>{l}</tspan>)}</text>;
}
const R = (x: number, y: number, w: number, h: number, fill: string, r = 4, o = 1) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} opacity={o} />;
const bars = (h: number, n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => <g key={i + ':' + h}>{f(i)}</g>);

/** لكل نوع منتج رسم خاص به يوضّح ما هو قبل قراءة الاسم. يظهر حين لا يرفع البائع صورًا. */
const ART: Record<string, (p: P, t: string, h: number) => ReactNode> = {
  book: (p, t) => <><ellipse cx="206" cy="268" rx="92" ry="9" fill="#000" opacity=".14" />{R(128, 40, 150, 222, p.ac, 5)}{R(134, 36, 146, 222, '#fff', 4)}{R(122, 32, 150, 222, p.fg, 5)}<rect x="262" y="32" width="10" height="222" fill="#000" opacity=".2" /><path d="M138 62h104M138 216h60" stroke={p.ac} strokeWidth="3" /><T s={t} x={192} y={138} size={21} fill={p.bg} n={11} /></>,
  canva: (p, t) => <><g transform="rotate(-7 200 150)">{R(48, 52, 118, 118, p.lo.slice(0, 7), 10)}{R(48, 182, 118, 150, p.ac, 10)}{R(178, -30, 130, 118, p.ac, 10, .75)}{R(178, 100, 130, 162, '#fff', 10)}{R(320, 20, 118, 150, p.fg, 10)}{R(320, 182, 118, 118, '#fff', 10, .85)}<circle cx="107" cy="111" r="34" fill={p.ac} /><path d="M332 160l40-56 28 34 18-20 12 42z" fill={p.ac} /><T s={t} x={243} y={172} size={20} fill={p.bg === '#FFFFFF' ? p.fg : '#292421'} n={9} />{R(212, 224, 62, 14, p.ac, 7)}<path d="M66 214h70M66 232h50M66 250h62" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".85" /></g></>,
  slides: (p, t) => <>{R(104, 26, 250, 148, p.ac, 8, .4)}{R(80, 46, 264, 156, p.ac, 8, .75)}{R(52, 70, 290, 172, '#fff', 8)}{R(242, 70, 100, 172, p.bg === '#FFFFFF' ? p.ac : p.fg === '#FFFFFF' ? '#292421' : p.fg, 8)}<T s={t} x={146} y={128} size={20} fill="#172B59" n={13} /><g fill={p.ac}>{R(80, 196, 16, 28, p.ac, 3)}{R(104, 182, 16, 42, p.ac, 3)}{R(128, 190, 16, 34, p.ac, 3)}{R(152, 170, 16, 54, p.ac, 3)}</g><circle cx="292" cy="140" r="30" fill="none" stroke={p.ac} strokeWidth="13" strokeDasharray="126 63" /></>,
  graphic: (p, t) => <><circle cx="84" cy="54" r="74" fill={p.ac} /><path d="M400 300H208L400 96z" fill={p.fg} /><rect x="22" y="196" width="128" height="128" fill="none" stroke={p.fg} strokeWidth="12" /><path d="M250-10a90 90 0 0 0 180 0z" fill={p.ac} opacity=".55" /><T s={t} x={214} y={168} size={34} fill={p.fg === '#FFFFFF' ? '#FFFFFF' : p.fg} n={10} w={800} /></>,
  font: (p, t) => <><text x="200" y="136" fontSize="150" fontWeight="300" fill={p.fg} textAnchor="middle" dominantBaseline="middle">أبجد</text><path d="M28 214h344" stroke={p.ac} strokeWidth="2" /><T s={t} x={372} y={246} size={21} fill={p.fg} n={30} anchor="start" /><text x="28" y="246" fontSize="15" fill={p.ac} dominantBaseline="middle" direction="ltr" textAnchor="start">Aa 0123</text></>,
  photo: (p, t) => <>{R(34, 34, 332, 232, '#fff', 6)}<clipPath id="ph"><rect x="46" y="46" width="308" height="176" /></clipPath><g clipPath="url(#ph)">{R(46, 46, 308, 176, p.ac, 0, .55)}<circle cx="286" cy="96" r="28" fill="#fff" /><path d="M20 230l96-104 62 66 50-44 140 92z" fill={p.fg === '#FFFFFF' ? '#292421' : p.fg} /><path d="M120 230l90-60 60 34 100-40v70z" fill={p.bg} /></g><T s={t} x={200} y={245} size={16} fill="#172B59" n={34} /></>,
  psd: (p, t) => <>{R(40, 48, 214, 204, '#fff', 8)}<path d="M70 226c30-110 80-140 160-150-12 84-60 140-160 150z" fill={p.ac} /><path d="M70 226C118 150 160 118 230 76" stroke="#172B59" strokeWidth="3" fill="none" />{[[70, 226], [230, 76], [140, 143]].map(([x, y]) => <rect key={x} x={x - 5} y={y - 5} width="10" height="10" fill="#fff" stroke="#172B59" strokeWidth="3" />)}{R(270, 48, 94, 204, p.fg === '#FFFFFF' ? '#0F1D3D' : p.fg, 8)}{bars(1, 5, (i) => <>{R(282, 64 + i * 36, 20, 20, i === 1 ? p.ac : '#ffffff', 3, i === 1 ? 1 : .35)}{R(310, 70 + i * 36, 42 - i * 4, 7, '#fff', 3, .6)}</>)}<T s={t} x={147} y={274} size={16} fill={p.fg} n={34} /></>,
  video: (p, t) => <>{R(36, 34, 328, 176, '#0F1D3D', 10)}<circle cx="200" cy="122" r="33" fill={p.ac} /><path d="M190 105v34l27-17z" fill="#0F1D3D" /><g>{R(36, 224, 120, 20, p.ac, 4)}{R(162, 224, 80, 20, p.fg, 4, .85)}{R(248, 224, 116, 20, p.ac, 4, .6)}{R(70, 250, 150, 16, p.fg, 4, .4)}{R(228, 250, 90, 16, p.ac, 4)}</g><path d="M210 216v58" stroke={p.fg} strokeWidth="3" /><T s={t} x={200} y={186} size={16} fill="#fff" n={36} /></>,
  sfx: (p, t, h) => <>{bars(h, 41, (i) => { const a = 12 + Math.abs(Math.sin(i * 0.9 + (h % 7)) * Math.cos(i * 0.37)) * 118; return R(34 + i * 8.200, 122 - a / 2, 4.600, a, i < 17 ? p.ac : p.fg, 2.300); })}<T s={t} x={200} y={242} size={21} fill={p.fg} n={26} /></>,
  music: (p, t) => <><circle cx="126" cy="150" r="112" fill="#0D162B" />{[92, 76, 60].map((r) => <circle key={r} cx="126" cy="150" r={r} fill="none" stroke="#fff" strokeOpacity=".13" strokeWidth="2" />)}<circle cx="126" cy="150" r="38" fill={p.ac} /><circle cx="126" cy="150" r="6" fill="#0D162B" />{R(154, 34, 212, 232, p.lo.length > 7 ? '#2A4174' : p.lo, 6)}<T s={t} x={260} y={130} size={26} fill={p.fg} n={11} w={800} /><path d="M196 214h128" stroke={p.ac} strokeWidth="5" strokeLinecap="round" /></>,
  web: (p, t) => <>{R(34, 38, 332, 262, '#fff', 10)}<path d="M34 48a10 10 0 0 1 10-10h312a10 10 0 0 1 10 10v16H34z" fill={p.fg === '#FFFFFF' ? '#0F1D3D' : p.fg} />{[50, 64, 78].map((x) => <circle key={x} cx={x} cy="51" r="4" fill={p.ac} />)}{R(54, 82, 292, 98, p.ac, 8, .28)}<T s={t} x={252} y={118} size={19} fill="#172B59" n={15} />{R(278, 150, 56, 16, p.bg === '#DFE8FD' ? p.ac : p.ac, 8)}<circle cx="106" cy="131" r="32" fill={p.ac} />{[54, 154, 254].map((x) => <g key={x}>{R(x, 196, 92, 60, '#EEF2FA', 6)}{R(x + 12, 270, 60, 8, '#D5DDEC', 4)}</g>)}</>,
  code: (p, t) => <>{R(34, 34, 332, 232, '#1A1613', 10)}<g opacity=".95">{[[58, 64, 46, 1], [112, 64, 90, 0], [74, 88, 70, 2], [152, 88, 40, 0], [90, 112, 120, 0], [90, 136, 54, 1], [152, 136, 84, 2], [74, 160, 30, 0], [58, 184, 22, 0]].map(([x, y, w, c], i) => <g key={i}>{R(x, y, w, 9, c === 1 ? p.ac : c === 2 ? '#E18A54' : '#ffffff', 4, c ? 1 : .38)}</g>)}</g><T s={t} x={346} y={230} size={21} fill="#fff" n={26} anchor="start" /><text x="330" y="84" fontSize="44" fontWeight="300" fill={p.ac} textAnchor="middle" direction="ltr">{'{ }'}</text></>,
  plugin: (p, t) => <><g transform="translate(200 116)"><path d="M-84-52h54a20 20 0 1 1 40 0h54v50a20 20 0 1 1 0 40v46H10a20 20 0 1 0-40 0h-54v-46a20 20 0 1 0 0-40z" fill={p.ac} /><path d="M-40 6l20 20 44-44" stroke={p.bg} strokeWidth="11" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g><T s={t} x={200} y={250} size={20} fill={p.fg} n={28} /></>,
  ai: (p, t) => <><g stroke={p.ac} strokeWidth="2" opacity=".7">{[[92, 66], [308, 60], [70, 170], [330, 176], [148, 214], [262, 212]].map(([x, y]) => <path key={x} d={`M200 124L${x} ${y}`} />)}</g>{[[92, 66, 9], [308, 60, 13], [70, 170, 13], [330, 176, 9], [148, 214, 8], [262, 212, 11]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={p.ac} />)}<path d="M200 56c7 46 22 61 68 68-46 7-61 22-68 68-7-46-22-61-68-68 46-7 61-22 68-68z" fill={p.fg} /><T s={t} x={200} y={256} size={20} fill={p.fg} n={28} /></>,
  course: (p, t) => <>{R(34, 40, 220, 138, '#0F1D3D', 8)}<path d="M128 84v50l42-25z" fill={p.ac} />{bars(2, 4, (i) => <>{R(268, 40 + i * 36, 98, 28, i === 0 ? p.ac : '#ffffff', 6, i === 0 ? 1 : .55)}<circle cx="352" cy={54 + i * 36} r="5" fill="#172B59" />{R(282, 51 + i * 36, 50, 6, '#292421', 3, .65)}</>)}{R(34, 192, 332, 7, p.fg, 3, .2)}{R(236, 192, 130, 7, p.ac, 3)}<T s={t} x={366} y={240} size={22} fill={p.fg} n={26} anchor="start" /></>,
  sheet: (p, t) => <><g transform="rotate(5 200 150)">{R(86, 22, 220, 290, p.ac, 5, .5)}</g><g transform="rotate(-3 200 150)">{R(88, 26, 220, 290, '#fff', 5)}<T s={t} x={198} y={72} size={18} fill="#172B59" n={18} />{bars(3, 6, (i) => <>{R(270, 112 + i * 28, 16, 16, 'none', 3)}<rect x="270" y={112 + i * 28} width="16" height="16" rx="3" fill={i < 2 ? p.ac : 'none'} stroke={p.ac} strokeWidth="2.500" />{R(110 + (i % 3) * 18, 117 + i * 28, 148 - (i % 3) * 18, 6, '#C9D3E6', 3)}</>)}</g></>,
  excel: (p, t) => <>{R(34, 38, 332, 226, '#fff', 8)}{R(34, 38, 332, 44, p.fg === '#FFFFFF' ? '#292421' : p.fg, 8)}<T s={t} x={348} y={61} size={17} fill="#fff" n={30} anchor="start" /><g stroke="#DDE4F1" strokeWidth="1.500">{[112, 142, 172, 202, 232].map((y) => <path key={y} d={`M34 ${y}h332`} />)}{[117, 200, 283].map((x) => <path key={x} d={`M${x} 82v182`} />)}</g>{R(200, 112, 83, 30, p.ac, 0, .3)}{bars(4, 5, (i) => <>{R(300, 94 + i * 30, 48, 7, '#B9C5DC', 3)}{R(216, 94 + i * 30, 30 + ((i * 17) % 24), 7, p.ac, 3)}</>)}<path d="M50 240l26-34 22 14 34-52 28 20 22-40" fill="none" stroke={p.ac} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /></>,
  notion: (p, t) => <>{R(34, 34, 332, 240, '#fff', 8)}{R(34, 34, 332, 58, p.ac, 8, .6)}{R(302, 70, 42, 42, p.fg === '#FFFFFF' ? '#292421' : p.fg, 10)}<path d="M314 91l7 8 13-16" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" /><T s={t} x={344} y={134} size={19} fill="#172B59" n={26} anchor="start" />{[54, 154, 254].map((x, k) => <g key={x}>{R(x, 158, 90, 10, '#DDE4F1', 5)}{R(x, 178, 90, 34, k === 1 ? p.ac : '#EEF2FA', 6, k === 1 ? .45 : 1)}{R(x, 220, 90, 34, k === 2 ? p.ac : '#EEF2FA', 6, k === 2 ? .45 : 1)}</g>)}</>,
  tools: (p, t) => <>{R(38, 40, 150, 106, '#fff', 10)}{R(200, 40, 162, 50, p.ac, 10)}{R(200, 100, 75, 46, '#fff', 10, .7)}{R(287, 100, 75, 46, p.fg, 10)}<path d="M62 120l24-26 20 14 40-42" stroke={p.ac} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" /><T s={t} x={362} y={206} size={26} fill={p.fg} n={18} anchor="start" /></>,
  misc: (p, t) => <><g transform="translate(200 112)"><path d="M0-74l78 36v76L0 74l-78-36v-76z" fill={p.ac} /><path d="M0-74l78 36L0-2l-78-36z" fill={p.fg} opacity=".9" /><path d="M0-2v76" stroke={p.bg} strokeWidth="4" /></g><T s={t} x={200} y={248} size={20} fill={p.fg} n={28} /></>,
};
export const COVER_KINDS = Object.keys(ART);

export function Cover({ kind, title, style, seed = title, className = '' }: { kind: string; title: string; style?: string | null; seed?: string; className?: string }) {
  const [pal, short] = (style ?? '').split('|');
  const h = hash(seed);
  const p = PALETTES[pal] ?? PALETTES[KEYS[h % KEYS.length]];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={`block size-full ${className}`} role="img" aria-label={title} direction="rtl">
      <rect width="400" height="300" fill={p.bg} />
      {(ART[kind] ?? ART.misc)(p, short || title.split(/[:\-–|]/)[0].split(' ').slice(0, 5).join(' '), h)}
    </svg>
  );
}
