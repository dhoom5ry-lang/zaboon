import { PrismaPg } from '@prisma/adapter-pg';
import { NETLIFY } from './host';
import { PrismaClient } from '@/generated/prisma/client';

const g = globalThis as unknown as { prisma?: PrismaClient };

export const db = g.prisma ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: NETLIFY ? 4 : 8, idleTimeoutMillis: NETLIFY ? 5000 : 10_000, connectionTimeoutMillis: 15_000 }),
});
g.prisma = db;
export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;
