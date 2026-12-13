ALTER TABLE "CricketEvent" ADD COLUMN "shareSlug" TEXT;

CREATE UNIQUE INDEX "CricketEvent_shareSlug_key" ON "CricketEvent"("shareSlug");
