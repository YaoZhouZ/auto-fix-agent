import "dotenv/config";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

function resolveDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith("file:")) {
    return databaseUrl;
  }

  const sqlitePath = databaseUrl.slice("file:".length);

  if (sqlitePath === ":memory:" || sqlitePath.startsWith("/")) {
    return databaseUrl;
  }

  return `file:${resolve(__dirname, sqlitePath)}`;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveDatabaseUrl(process.env["DATABASE_URL"] ?? "file:../dev.db"),
  },
});
