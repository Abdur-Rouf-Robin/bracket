CREATE TABLE "BadmintonEvent" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BadmintonEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BadmintonMatch" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "ownerId" TEXT,
    "eventId" TEXT,
    "editTokenHash" TEXT,
    "homeTeamName" TEXT NOT NULL,
    "awayTeamName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'LIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BadmintonMatch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BadmintonPoint" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "side" TEXT NOT NULL,
    "playerName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BadmintonPoint_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BadmintonEvent_slug_key" ON "BadmintonEvent"("slug");
CREATE UNIQUE INDEX "BadmintonEvent_ownerId_name_key" ON "BadmintonEvent"("ownerId", "name");
CREATE INDEX "BadmintonEvent_ownerId_idx" ON "BadmintonEvent"("ownerId");

CREATE UNIQUE INDEX "BadmintonMatch_slug_key" ON "BadmintonMatch"("slug");
CREATE INDEX "BadmintonMatch_ownerId_idx" ON "BadmintonMatch"("ownerId");
CREATE INDEX "BadmintonMatch_eventId_idx" ON "BadmintonMatch"("eventId");

CREATE UNIQUE INDEX "BadmintonPoint_matchId_sequence_key" ON "BadmintonPoint"("matchId", "sequence");
CREATE INDEX "BadmintonPoint_matchId_idx" ON "BadmintonPoint"("matchId");

ALTER TABLE "BadmintonEvent" ADD CONSTRAINT "BadmintonEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BadmintonMatch" ADD CONSTRAINT "BadmintonMatch_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BadmintonMatch" ADD CONSTRAINT "BadmintonMatch_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "BadmintonEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BadmintonPoint" ADD CONSTRAINT "BadmintonPoint_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "BadmintonMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
