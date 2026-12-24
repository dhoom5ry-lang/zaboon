-- مركز التحقق والأمان لموقع زَبون: جداول جديدة فقط، لا تعديل على الجداول الحالية
CREATE TABLE "WebStaff" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL,
  "grantedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "WebSec" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "totpEnc" TEXT,
  "totpOn" BOOLEAN NOT NULL DEFAULT false,
  "totpAt" TIMESTAMP(3),
  "recovery" JSONB NOT NULL DEFAULT '[]',
  "devices" JSONB NOT NULL DEFAULT '[]',
  "pwChangedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "WebSecEvent" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT,
  "kind" TEXT NOT NULL,
  "level" INTEGER NOT NULL DEFAULT 1,
  "ip" TEXT,
  "ua" TEXT,
  "data" JSONB NOT NULL DEFAULT '{}',
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WebSecEvent_createdAt_idx" ON "WebSecEvent"("createdAt");
CREATE INDEX "WebSecEvent_userId_createdAt_idx" ON "WebSecEvent"("userId", "createdAt");

CREATE TABLE "WebKyc" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "slug" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "docType" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'new',
  "fullName" TEXT NOT NULL,
  "nameEn" TEXT,
  "idEnc" TEXT,
  "idLast4" TEXT,
  "idHmac" TEXT,
  "dob" TEXT,
  "expiry" TEXT,
  "crEnc" TEXT,
  "crLast4" TEXT,
  "crHmac" TEXT,
  "crName" TEXT,
  "crExpiry" TEXT,
  "repRole" TEXT,
  "phoneMask" TEXT,
  "phoneTrial" BOOLEAN NOT NULL DEFAULT true,
  "checks" JSONB NOT NULL DEFAULT '{}',
  "provider" JSONB NOT NULL DEFAULT '{}',
  "risk" INTEGER NOT NULL DEFAULT 0,
  "reason" TEXT,
  "reviewerId" TEXT,
  "decidedAt" TIMESTAMP(3),
  "purgeAfter" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WebKyc_status_createdAt_idx" ON "WebKyc"("status", "createdAt");
CREATE INDEX "WebKyc_userId_idx" ON "WebKyc"("userId");
CREATE INDEX "WebKyc_idHmac_idx" ON "WebKyc"("idHmac");
CREATE INDEX "WebKyc_crHmac_idx" ON "WebKyc"("crHmac");

CREATE TABLE "WebKycDoc" (
  "id" TEXT PRIMARY KEY,
  "kycId" TEXT NOT NULL REFERENCES "WebKyc"("id") ON DELETE CASCADE,
  "part" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "sha" TEXT NOT NULL,
  "ahash" TEXT,
  "w" INTEGER NOT NULL DEFAULT 0,
  "h" INTEGER NOT NULL DEFAULT 0,
  "sharp" DOUBLE PRECISION,
  "data" BYTEA,
  "purgedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WebKycDoc_kycId_idx" ON "WebKycDoc"("kycId");
CREATE INDEX "WebKycDoc_sha_idx" ON "WebKycDoc"("sha");

CREATE TABLE "WebTrust" (
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "slug" TEXT NOT NULL,
  "idOk" BOOLEAN NOT NULL DEFAULT false,
  "bizOk" BOOLEAN NOT NULL DEFAULT false,
  "state" TEXT NOT NULL DEFAULT 'active',
  "since" TIMESTAMP(3),
  "note" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId", "slug")
);
CREATE INDEX "WebTrust_slug_idx" ON "WebTrust"("slug");

CREATE TABLE "WebBank" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "ibanEnc" TEXT NOT NULL,
  "last4" TEXT NOT NULL,
  "bank" TEXT NOT NULL,
  "holder" TEXT NOT NULL,
  "nameMatch" BOOLEAN NOT NULL DEFAULT false,
  "ownership" TEXT NOT NULL DEFAULT 'unverified',
  "holdUntil" TIMESTAMP(3),
  "changes" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "WebWithdrawal" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "slug" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "last4" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'review',
  "idem" TEXT NOT NULL,
  "flags" JSONB NOT NULL DEFAULT '[]',
  "reason" TEXT,
  "reference" TEXT,
  "decidedBy" TEXT,
  "decidedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "WebWithdrawal_userId_idem_key" ON "WebWithdrawal"("userId", "idem");
CREATE INDEX "WebWithdrawal_status_createdAt_idx" ON "WebWithdrawal"("status", "createdAt");

-- سجل التدقيق: سلسلة بصمات، والقاعدة نفسها ترفض أي تعديل أو حذف
CREATE TABLE "WebTrustLog" (
  "seq" BIGSERIAL PRIMARY KEY,
  "actorId" TEXT,
  "actor" TEXT NOT NULL,
  "role" TEXT,
  "action" TEXT NOT NULL,
  "target" TEXT,
  "result" TEXT NOT NULL DEFAULT 'ok',
  "money" BOOLEAN NOT NULL DEFAULT false,
  "ip" TEXT,
  "data" JSONB NOT NULL DEFAULT '{}',
  "prev" TEXT NOT NULL,
  "hash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "WebTrustLog_createdAt_idx" ON "WebTrustLog"("createdAt");
CREATE INDEX "WebTrustLog_action_idx" ON "WebTrustLog"("action");

CREATE OR REPLACE FUNCTION zb_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'WebTrustLog is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "WebTrustLog_no_update" BEFORE UPDATE OR DELETE ON "WebTrustLog" FOR EACH ROW EXECUTE FUNCTION zb_append_only();
CREATE TRIGGER "WebTrustLog_no_truncate" BEFORE TRUNCATE ON "WebTrustLog" FOR EACH STATEMENT EXECUTE FUNCTION zb_append_only();
