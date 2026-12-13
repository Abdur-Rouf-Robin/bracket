ALTER TABLE "CricketMatch" ADD COLUMN "eventId" TEXT;

CREATE INDEX "CricketMatch_eventId_idx" ON "CricketMatch"("eventId");

ALTER TABLE "CricketMatch"
  ADD CONSTRAINT "CricketMatch_eventId_fkey"
  FOREIGN KEY ("eventId") REFERENCES "CricketEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "CricketMatch" AS m
SET "eventId" = e."id"
FROM "CricketEvent" AS e
WHERE e."slug" IS NOT NULL
  AND e."slug" = m."slug"
  AND m."eventId" IS NULL;
