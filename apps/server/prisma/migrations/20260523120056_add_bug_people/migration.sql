-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Bug" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reproduceSteps" TEXT NOT NULL,
    "expectedResult" TEXT NOT NULL,
    "actualResult" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "projectKey" TEXT NOT NULL,
    "repoUrl" TEXT NOT NULL,
    "targetBranch" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "prUrl" TEXT,
    "branchName" TEXT,
    "commitSha" TEXT,
    "reviewUrl" TEXT,
    "previewUrl" TEXT,
    "qaStatus" TEXT NOT NULL DEFAULT 'NOT_READY',
    "qaFeedback" TEXT,
    "agentSummary" TEXT,
    "reporterId" TEXT,
    "assigneeId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Bug_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bug_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Bug" ("actualResult", "agentSummary", "branchName", "commitSha", "createdAt", "description", "environment", "expectedResult", "id", "maxRetries", "prUrl", "previewUrl", "projectKey", "qaFeedback", "qaStatus", "repoUrl", "reproduceSteps", "retryCount", "reviewUrl", "status", "targetBranch", "title", "updatedAt") SELECT "actualResult", "agentSummary", "branchName", "commitSha", "createdAt", "description", "environment", "expectedResult", "id", "maxRetries", "prUrl", "previewUrl", "projectKey", "qaFeedback", "qaStatus", "repoUrl", "reproduceSteps", "retryCount", "reviewUrl", "status", "targetBranch", "title", "updatedAt" FROM "Bug";
DROP TABLE "Bug";
ALTER TABLE "new_Bug" RENAME TO "Bug";
CREATE INDEX "Bug_status_idx" ON "Bug"("status");
CREATE INDEX "Bug_projectKey_idx" ON "Bug"("projectKey");
CREATE INDEX "Bug_reporterId_idx" ON "Bug"("reporterId");
CREATE INDEX "Bug_assigneeId_idx" ON "Bug"("assigneeId");
CREATE INDEX "Bug_createdAt_idx" ON "Bug"("createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
