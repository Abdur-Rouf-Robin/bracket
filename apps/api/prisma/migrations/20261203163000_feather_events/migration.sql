CREATE TABLE "FeatherEvent" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FeatherEvent_pkey" PRIMARY KEY ("id")
);

INSERT INTO "FeatherEvent" ("id", "ownerId", "name", "sortOrder", "updatedAt")
SELECT gen_random_uuid()::text, owners."ownerId", 'Event 1', 0, CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT "ownerId" FROM "FeatherPlayer"
    UNION
    SELECT DISTINCT "ownerId" FROM "FeatherSession"
) AS owners;

ALTER TABLE "FeatherPlayer" ADD COLUMN "eventId" TEXT;
UPDATE "FeatherPlayer" AS player
SET "eventId" = event."id"
FROM "FeatherEvent" AS event
WHERE event."ownerId" = player."ownerId";
ALTER TABLE "FeatherPlayer" ALTER COLUMN "eventId" SET NOT NULL;

ALTER TABLE "FeatherSession" ADD COLUMN "eventId" TEXT;
UPDATE "FeatherSession" AS session
SET "eventId" = event."id"
FROM "FeatherEvent" AS event
WHERE event."ownerId" = session."ownerId";
ALTER TABLE "FeatherSession" ALTER COLUMN "eventId" SET NOT NULL;

ALTER TABLE "FeatherPlayer" DROP CONSTRAINT "FeatherPlayer_ownerId_fkey";
DROP INDEX "FeatherPlayer_ownerId_name_key";
DROP INDEX "FeatherPlayer_ownerId_idx";
ALTER TABLE "FeatherPlayer" DROP COLUMN "ownerId";

ALTER TABLE "FeatherSession" DROP CONSTRAINT "FeatherSession_ownerId_fkey";
DROP INDEX "FeatherSession_ownerId_date_idx";
ALTER TABLE "FeatherSession" DROP COLUMN "ownerId";

CREATE UNIQUE INDEX "FeatherEvent_ownerId_name_key" ON "FeatherEvent"("ownerId", "name");
CREATE INDEX "FeatherEvent_ownerId_idx" ON "FeatherEvent"("ownerId");
CREATE UNIQUE INDEX "FeatherPlayer_eventId_name_key" ON "FeatherPlayer"("eventId", "name");
CREATE INDEX "FeatherPlayer_eventId_idx" ON "FeatherPlayer"("eventId");
CREATE INDEX "FeatherSession_eventId_date_idx" ON "FeatherSession"("eventId", "date");

ALTER TABLE "FeatherEvent" ADD CONSTRAINT "FeatherEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherPlayer" ADD CONSTRAINT "FeatherPlayer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "FeatherEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherSession" ADD CONSTRAINT "FeatherSession_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "FeatherEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
