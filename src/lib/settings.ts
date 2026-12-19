import 'server-only';
import { cache } from 'react';
import { db } from './db';

export const defaults = {
  nameAr: 'زَبون', nameEn: 'ZABOON',
  taglineAr: 'كل ما تبحث عنه رقميًا، تجده في زَبون.', taglineEn: 'Everything digital you are looking for, on ZABOON.',
  primary: '#EA580C', ink: '#1A1A1F', logoFileId: '',
  currency: 'SAR',
  commissionBps: 1000,
  payoutHoldDays: 7,
  minWithdrawal: 5000,
  vatEnabled: false, vatBps: 1500, vatNumber: '', crNumber: '', legalName: '', address: '',
  supportEmail: '', x: '', instagram: '', tiktok: '', youtube: '',
  freePlanMaxProducts: 10,
  referralReward: 1000,
  emailNotifications: true,
  maintenance: false,
};
export type Settings = typeof defaults;

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany();
  return { ...defaults, ...Object.fromEntries(rows.filter((r) => r.key in defaults).map((r) => [r.key, r.value])) } as Settings;
});
