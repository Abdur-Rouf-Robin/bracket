ALTER TABLE "FootballEvent" ADD COLUMN "shareSlug" TEXT;
ALTER TABLE "BadmintonEvent" ADD COLUMN "shareSlug" TEXT;

CREATE UNIQUE INDEX "FootballEvent_shareSlug_key" ON "FootballEvent"("shareSlug");
CREATE UNIQUE INDEX "BadmintonEvent_shareSlug_key" ON "BadmintonEvent"("shareSlug");
