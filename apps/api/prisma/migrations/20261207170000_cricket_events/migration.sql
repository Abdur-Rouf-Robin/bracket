ALTER TABLE "CricketMatch" ADD COLUMN "ownerId" TEXT;

ALTER TABLE "CricketMatch"
  ADD CONSTRAINT "CricketMatch_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "CricketMatch_ownerId_idx" ON "CricketMatch"("ownerId");

CREATE TABLE "CricketEvent" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CricketEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CricketEvent_ownerId_name_key" ON "CricketEvent"("ownerId", "name");
CREATE UNIQUE INDEX "CricketEvent_slug_key" ON "CricketEvent"("slug");
CREATE INDEX "CricketEvent_ownerId_idx" ON "CricketEvent"("ownerId");

ALTER TABLE "CricketEvent"
  ADD CONSTRAINT "CricketEvent_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
