CREATE TABLE "FeatherCost" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "featherNumber" INTEGER NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "FeatherCurrency" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeatherCost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FeatherCost_eventId_featherNumber_key" ON "FeatherCost"("eventId", "featherNumber");

CREATE INDEX "FeatherCost_eventId_idx" ON "FeatherCost"("eventId");

ALTER TABLE "FeatherCost" ADD CONSTRAINT "FeatherCost_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "FeatherEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
