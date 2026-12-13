ALTER TABLE "LedgerEvent" ADD COLUMN "boardEventId" TEXT;
ALTER TABLE "FeatherEvent" ADD COLUMN "boardEventId" TEXT;

CREATE UNIQUE INDEX "LedgerEvent_ownerId_sport_boardEventId_key" ON "LedgerEvent"("ownerId", "sport", "boardEventId");
CREATE UNIQUE INDEX "FeatherEvent_boardEventId_key" ON "FeatherEvent"("boardEventId");

CREATE TABLE "FootballRosterPlayer" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FootballRosterPlayer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FootballRosterPlayer_eventId_name_key" ON "FootballRosterPlayer"("eventId", "name");
CREATE INDEX "FootballRosterPlayer_eventId_idx" ON "FootballRosterPlayer"("eventId");

ALTER TABLE "FootballRosterPlayer" ADD CONSTRAINT "FootballRosterPlayer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "FootballEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
