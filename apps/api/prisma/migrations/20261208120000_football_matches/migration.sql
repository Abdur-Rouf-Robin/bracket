CREATE TABLE "FootballEvent" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FootballEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FootballMatch" (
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

    CONSTRAINT "FootballMatch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FootballAction" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "playerName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FootballAction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FootballEvent_slug_key" ON "FootballEvent"("slug");
CREATE UNIQUE INDEX "FootballEvent_ownerId_name_key" ON "FootballEvent"("ownerId", "name");
CREATE INDEX "FootballEvent_ownerId_idx" ON "FootballEvent"("ownerId");

CREATE UNIQUE INDEX "FootballMatch_slug_key" ON "FootballMatch"("slug");
CREATE INDEX "FootballMatch_ownerId_idx" ON "FootballMatch"("ownerId");
CREATE INDEX "FootballMatch_eventId_idx" ON "FootballMatch"("eventId");

CREATE UNIQUE INDEX "FootballAction_matchId_sequence_key" ON "FootballAction"("matchId", "sequence");
CREATE INDEX "FootballAction_matchId_idx" ON "FootballAction"("matchId");

ALTER TABLE "FootballEvent" ADD CONSTRAINT "FootballEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FootballMatch" ADD CONSTRAINT "FootballMatch_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FootballMatch" ADD CONSTRAINT "FootballMatch_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "FootballEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FootballAction" ADD CONSTRAINT "FootballAction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "FootballMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
