/** الشعار: زبون متوَّج. التاج نفسه هو نقطة حرف الزاي في الشعار اللفظي. */
export const MARK = (
  <>
    <path d="M19.2 14.6l6.5 5.2L32 11l6.3 8.800 6.500-5.200-1.900 11.200H21.100z" />
    <path d="M22.200 28.300h19.600v1.200a9.800 9.800 0 0 1-19.600 0z" />
    <path d="M14 53c0-7.400 5.600-11.600 12.400-11.600L32 47l5.600-5.600C44.400 41.400 50 45.600 50 53z" />
  </>
);
export function AppIcon({ size = 36, bg = 'var(--color-primary)', fg = '#fff' }: { size?: number; bg?: string; fg?: string }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden><rect width="64" height="64" rx="15" fill={bg} /><g fill={fg}>{MARK}</g></svg>;
}
export function Wordmark({ height = 34, color = 'var(--color-ink)', accent = 'var(--color-primary)', label = 'زَبون' }: { height?: number; color?: string; accent?: string; label?: string }) {
  return (
    <svg height={height} viewBox="22 6 204 88" role="img" aria-label={label}>
      <g fill="none" stroke={color} strokeWidth="13" strokeLinejoin="round">
        <path d="M216 45v19c0 15-8.500 24-24 26" />
        <path d="M168 45v13c0 5.500-3 8.500-8.500 8.500H133" />
        <path d="M139.500 66.500c0 15-9 22-24 23.500" /><circle cx="126" cy="56" r="13.500" />
        <path d="M83 45v17c0 16-10 26-26 26S31 78 31 62V52" />
      </g>
      <g fill={accent}>
        <path d="M206.500 32.500h19l2-15-6.800 5-4.700-8-4.700 8-6.800-5z" />
        <rect x="154" y="76" width="13" height="13" rx="2.500" transform="rotate(45 160.500 82.500)" />
        <rect x="50.500" y="38" width="13" height="13" rx="2.500" transform="rotate(45 57 44.500)" />
      </g>
    </svg>
  );
}
export function Crown({ className = '', size = 20 }: { className?: string; size?: number }) {
  return <svg className={className} width={size} height={size * 0.72} viewBox="18 10 28 17" fill="currentColor" aria-hidden><path d="M19.200 14.600l6.500 5.200L32 11l6.300 8.800 6.500-5.200-1.900 11.200H21.100z" /></svg>;
}
