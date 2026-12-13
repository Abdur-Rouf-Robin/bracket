CREATE TABLE "BadmintonRosterPlayer" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BadmintonRosterPlayer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BadmintonRosterPlayer_eventId_name_key" ON "BadmintonRosterPlayer"("eventId", "name");
CREATE INDEX "BadmintonRosterPlayer_eventId_idx" ON "BadmintonRosterPlayer"("eventId");

ALTER TABLE "BadmintonRosterPlayer" ADD CONSTRAINT "BadmintonRosterPlayer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "BadmintonEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
