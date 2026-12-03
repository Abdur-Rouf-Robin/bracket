CREATE TYPE "FeatherCurrency" AS ENUM ('BDT', 'USD');

CREATE TABLE "FeatherBook" (
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FeatherBook_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "FeatherPlayer" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FeatherPlayer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeatherDeposit" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "FeatherCurrency" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FeatherDeposit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeatherSession" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "featherNumber" INTEGER NOT NULL,
    "perPerson" DECIMAL(12,2) NOT NULL,
    "currency" "FeatherCurrency" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FeatherSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeatherSessionPlayer" (
    "sessionId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    CONSTRAINT "FeatherSessionPlayer_pkey" PRIMARY KEY ("sessionId","playerId")
);

CREATE INDEX "FeatherPlayer_ownerId_idx" ON "FeatherPlayer"("ownerId");
CREATE UNIQUE INDEX "FeatherPlayer_ownerId_name_key" ON "FeatherPlayer"("ownerId", "name");
CREATE INDEX "FeatherDeposit_playerId_date_idx" ON "FeatherDeposit"("playerId", "date");
CREATE INDEX "FeatherSession_ownerId_date_idx" ON "FeatherSession"("ownerId", "date");
CREATE INDEX "FeatherSessionPlayer_playerId_idx" ON "FeatherSessionPlayer"("playerId");

ALTER TABLE "FeatherBook" ADD CONSTRAINT "FeatherBook_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherPlayer" ADD CONSTRAINT "FeatherPlayer_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherDeposit" ADD CONSTRAINT "FeatherDeposit_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "FeatherPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherSession" ADD CONSTRAINT "FeatherSession_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherSessionPlayer" ADD CONSTRAINT "FeatherSessionPlayer_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "FeatherSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeatherSessionPlayer" ADD CONSTRAINT "FeatherSessionPlayer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "FeatherPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
