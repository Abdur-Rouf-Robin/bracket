ALTER TABLE "CricketMatch" ADD COLUMN "resultSettled" BOOLEAN NOT NULL DEFAULT false;

UPDATE "CricketMatch" SET "resultSettled" = true WHERE "homePoints" IS NOT NULL;

CREATE TABLE "LiveListing" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveListing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LiveListing_kind_targetId_key" ON "LiveListing"("kind", "targetId");

CREATE INDEX "LiveListing_kind_idx" ON "LiveListing"("kind");
