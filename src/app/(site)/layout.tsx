import type { ReactNode } from 'react';
import { Shell } from '@/components/shell';
/** صفحات الموقع العامة برأسه وتذييله. لوحات البائع والإدارة خارج هذه المجموعة بإطارها الخاص. */
export default function SiteLayout({ children }: { children: ReactNode }) { return <Shell>{children}</Shell>; }
