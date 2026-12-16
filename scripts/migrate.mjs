// مطبّق ترحيلات متوافق مع جدول _prisma_migrations، لا يحتاج تنزيل محرك خارجي.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL غير مضبوط'); process.exit(1); }
// القفل والترحيل يحتاجان اتصالًا مباشرًا، لا عبر مجمّع الاتصالات في Neon
const client = new pg.Client({ connectionString: url.replace('-pooler.', '.') });
await client.connect();
await client.query('SELECT pg_advisory_lock(72707369)');
await client.query(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
  "id" VARCHAR(36) PRIMARY KEY, "checksum" VARCHAR(64) NOT NULL, "finished_at" TIMESTAMPTZ,
  "migration_name" VARCHAR(255) NOT NULL, "logs" TEXT, "rolled_back_at" TIMESTAMPTZ,
  "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(), "applied_steps_count" INTEGER NOT NULL DEFAULT 0)`);
const done = new Set((await client.query('SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL')).rows.map((r) => r.migration_name));
const dir = path.resolve('prisma/migrations');
for (const name of fs.readdirSync(dir).sort()) {
  const file = path.join(dir, name, 'migration.sql');
  if (!fs.existsSync(file) || done.has(name)) continue;
  const sql = fs.readFileSync(file, 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('INSERT INTO "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1,$2,$3,now(),1)',
      [crypto.randomUUID(), crypto.createHash('sha256').update(sql).digest('hex'), name]);
    await client.query('COMMIT');
    console.log('applied', name);
  } catch (e) { await client.query('ROLLBACK'); console.error('failed', name, e.message); process.exit(1); }
}
await client.end();
console.log('database is up to date');
