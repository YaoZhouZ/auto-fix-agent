-- AlterTable
ALTER TABLE "Bug" ADD COLUMN "failureDetail" TEXT;
ALTER TABLE "Bug" ADD COLUMN "failureReason" TEXT;

-- CreateIndex
CREATE INDEX "Bug_failureReason_idx" ON "Bug"("failureReason");
