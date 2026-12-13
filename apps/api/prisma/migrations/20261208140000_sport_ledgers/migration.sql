CREATE TYPE "LedgerSport" AS ENUM ('CRICKET', 'FOOTBALL');

CREATE TABLE "LedgerEvent" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "sport" "LedgerSport" NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LedgerPlayer" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerPlayer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LedgerDeposit" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "FeatherCurrency" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerDeposit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LedgerCost" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "label" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "FeatherCurrency" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerCost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LedgerCostShare" (
    "costId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "share" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "LedgerCostShare_pkey" PRIMARY KEY ("costId","playerId")
);

CREATE UNIQUE INDEX "LedgerEvent_ownerId_sport_name_key" ON "LedgerEvent"("ownerId", "sport", "name");
CREATE INDEX "LedgerEvent_ownerId_sport_idx" ON "LedgerEvent"("ownerId", "sport");
CREATE UNIQUE INDEX "LedgerPlayer_eventId_name_key" ON "LedgerPlayer"("eventId", "name");
CREATE INDEX "LedgerPlayer_eventId_idx" ON "LedgerPlayer"("eventId");
CREATE INDEX "LedgerDeposit_playerId_date_idx" ON "LedgerDeposit"("playerId", "date");
CREATE INDEX "LedgerCost_eventId_date_idx" ON "LedgerCost"("eventId", "date");
CREATE INDEX "LedgerCostShare_playerId_idx" ON "LedgerCostShare"("playerId");

ALTER TABLE "LedgerEvent" ADD CONSTRAINT "LedgerEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerPlayer" ADD CONSTRAINT "LedgerPlayer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "LedgerEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerDeposit" ADD CONSTRAINT "LedgerDeposit_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "LedgerPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerCost" ADD CONSTRAINT "LedgerCost_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "LedgerEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerCostShare" ADD CONSTRAINT "LedgerCostShare_costId_fkey" FOREIGN KEY ("costId") REFERENCES "LedgerCost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LedgerCostShare" ADD CONSTRAINT "LedgerCostShare_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "LedgerPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
