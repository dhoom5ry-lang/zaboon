import Link from '@/components/link';
import { db } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { dateTime } from '@/lib/format';
import { lastScan } from '@/lib/monitor';
import { issueOp, runScan } from '@/actions/admin';
import { Op, Tabs } from '@/components/admin-bits';
import { CopyText } from '@/components/client';
import { Empty, PageTitle, Stat, Tag } from '@/components/ui';
import type { IssueStatus } from '@/generated/prisma/client';

const TABS = ['OPEN', 'FIXED', 'IGNORED'] as const;
export default async function Monitor({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePerm('settings'); const { t, locale: l } = await getT();
  const want = (await searchParams).tab, tab: IssueStatus = TABS.find((x) => x === want) ?? 'OPEN';
  const [xs, by, sev, last] = await Promise.all([db.issue.findMany({ where: { status: tab }, orderBy: [{ severity: 'asc' }, { lastSeen: 'desc' }], take: 100 }), db.issue.groupBy({ by: ['status'], _count: true }), db.issue.groupBy({ by: ['severity'], where: { status: 'OPEN' }, _count: true }), lastScan()]);
  const n = (s: IssueStatus) => by.find((x) => x.status === s)?._count ?? 0, k = (s: string) => sev.find((x) => x.severity === s)?._count ?? 0;
  const SEV = { HIGH: ['bad', t('مهمة', 'Important')], MEDIUM: ['warn', t('متوسطة', 'Medium')], LOW: ['mute', t('بسيطة', 'Minor')] } as const;
  const SRC: Record<string, string> = { server: t('خطأ حدث في الخادم', 'Server error'), browser: t('من جهاز زائر', 'From a visitor device'), check: t('فحص دوري', 'Scheduled check') };
  return <>
    <PageTitle title={t('فحص المشاكل', 'Issue checker')} sub={last ? t(`آخر فحص ${dateTime(last.at, l)}، وشمل ${last.pages} صفحة. يتكرر كل 6 ساعات تقريبًا.`, `Last check ${dateTime(last.at, l)}, covering ${last.pages} pages. Repeats about every 6 hours.`) : t('لم يكتمل أول فحص بعد.', 'The first check has not finished yet.')}><Op action={runScan} data={{}} label={t('افحص الآن', 'Check now')} cls="btn-primary" /></PageTitle>
    {!!last?.failed.length && <p role="alert" className="mb-4 rounded-xl bg-[#fff4e0] p-4 text-[15px] text-warn">{t('تعذّر إكمال جزء من آخر فحص، لذلك قد تكون النتيجة ناقصة.', 'Part of the last check did not finish, so results may be incomplete.')}</p>}
    <div className="mb-5 grid grid-cols-3 gap-3"><Stat label={SEV.HIGH[1]} value={k('HIGH')} /><Stat label={SEV.MEDIUM[1]} value={k('MEDIUM')} /><Stat label={SEV.LOW[1]} value={k('LOW')} /></div>
    <Tabs items={[{ href: '/admin/monitor', label: t('مفتوحة', 'Open'), on: tab === 'OPEN', n: n('OPEN') }, { href: '/admin/monitor?tab=FIXED', label: t('انحلّت', 'Fixed'), on: tab === 'FIXED', n: n('FIXED') }, { href: '/admin/monitor?tab=IGNORED', label: t('متجاهَلة', 'Ignored'), on: tab === 'IGNORED', n: n('IGNORED') }]} />
    {!xs.length && <Empty icon="ShieldCheck" title={tab === 'OPEN' ? (last ? t('لا مشاكل مفتوحة', 'No open issues') : t('بانتظار أول فحص', 'Waiting for the first check')) : t('لا شيء هنا', 'Nothing here')} />}
    <ul className="grid gap-3">{xs.map((x) => { const title = l === 'ar' ? x.titleAr : x.titleEn, fix = l === 'ar' ? x.fixAr : x.fixEn; return <li key={x.id} className="card p-5">
      <p className="flex flex-wrap items-center gap-2"><Tag tone={SEV[x.severity][0]}>{SEV[x.severity][1]}</Tag><span className="text-[13px] text-muted">{SRC[x.source]}</span></p>
      <h2 className="mt-2 text-base break-words">{title}</h2>{fix && <p className="mt-1 text-[15px]">{fix}</p>}
      <p className="num mt-1 text-[13px] text-muted">{t('آخر ظهور', 'Last seen')} {dateTime(x.lastSeen, l)}{x.source !== 'check' && x.count > 1 && ` · ${t(`تكرر ${x.count} مرة`, `${x.count} times`)}`}</p>
      {x.detail && <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-primary">{t('التفاصيل', 'Details')}</summary><pre dir="auto" className="mt-2 max-h-60 overflow-auto rounded-xl bg-paper p-3 text-[13px] whitespace-pre-wrap break-words">{x.detail}</pre></details>}
      <div className="mt-4 flex flex-wrap items-center gap-2">{x.href && <Link href={x.href} className="btn-line btn-sm">{t('افتح المكان', 'Open')}</Link>}<CopyText text={`مشكلة في تطبيق زبون (dhoom5ry-lang/zaboon)\n${x.titleAr}\n${x.path ? `المسار: ${x.path}\n` : ''}التكرار: ${x.count}\n${x.detail}`} />{x.status === 'OPEN' ? <>{x.source !== 'check' && <Op action={issueOp} data={{ id: x.id, op: 'FIXED' }} label={t('انحلّت', 'Mark fixed')} />}<Op action={issueOp} data={{ id: x.id, op: 'IGNORED' }} label={t('تجاهل', 'Ignore')} /></> : <Op action={issueOp} data={{ id: x.id, op: 'OPEN' }} label={t('أعد فتحها', 'Reopen')} />}</div>
    </li>; })}</ul>
  </>;
}
