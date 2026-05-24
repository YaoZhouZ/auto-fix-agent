-- DropIndex
DROP INDEX IF EXISTS "Project_enabled_idx";

-- DropIndex
DROP INDEX IF EXISTS "User_enabled_idx";

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "repoUrl" TEXT NOT NULL,
    "defaultBranch" TEXT NOT NULL DEFAULT 'main',
    "defaultEnvironment" TEXT,
    "validationCommands" JSONB NOT NULL,
    "previewConfig" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Project" ("createdAt", "defaultBranch", "defaultEnvironment", "description", "id", "name", "previewConfig", "projectKey", "repoUrl", "updatedAt", "validationCommands") SELECT "createdAt", "defaultBranch", "defaultEnvironment", "description", "id", "name", "previewConfig", "projectKey", "repoUrl", "updatedAt", "validationCommands" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE UNIQUE INDEX "Project_projectKey_key" ON "Project"("projectKey");
CREATE INDEX "Project_createdAt_idx" ON "Project"("createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
