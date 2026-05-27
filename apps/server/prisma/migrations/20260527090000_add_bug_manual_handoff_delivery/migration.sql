ALTER TABLE "Bug" ADD COLUMN "manualHandoffAt" DATETIME;
ALTER TABLE "Bug" ADD COLUMN "manualHandoffUserId" TEXT;

CREATE INDEX "Bug_manualHandoffUserId_idx" ON "Bug"("manualHandoffUserId");
