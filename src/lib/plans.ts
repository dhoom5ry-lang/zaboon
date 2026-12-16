import 'server-only';
import { db } from './db';
import type { Store } from '@/generated/prisma/client';

/** الباقة المدفوعة ما دامت سارية، وإلا المجانية */
export const planOf = async (store: Store) => {
  const p = store.planId && store.planExpiresAt && store.planExpiresAt > new Date() ? await db.plan.findUnique({ where: { id: store.planId } }) : null;
  return p ?? (await db.plan.findFirst({ where: { price: 0 }, orderBy: { position: 'asc' } }));
};
