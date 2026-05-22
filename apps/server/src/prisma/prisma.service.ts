import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      datasources: {
        db: {
          url: resolveDatabaseUrl(process.env.DATABASE_URL ?? 'file:./dev.db'),
        },
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

function resolveDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith('file:')) {
    return databaseUrl;
  }

  const sqlitePath = databaseUrl.slice('file:'.length);

  if (sqlitePath === ':memory:' || sqlitePath.startsWith('/')) {
    return databaseUrl;
  }

  return `file:${resolve(findServerRoot(), 'prisma', sqlitePath)}`;
}

function findServerRoot() {
  let currentDirectory = __dirname;

  while (currentDirectory !== dirname(currentDirectory)) {
    const packageJsonPath = join(currentDirectory, 'package.json');

    if (existsSync(packageJsonPath)) {
      const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8')) as {
        name?: string;
      };

      if (packageJson.name === '@autofix/server') {
        return currentDirectory;
      }
    }

    currentDirectory = dirname(currentDirectory);
  }

  return process.cwd();
}
