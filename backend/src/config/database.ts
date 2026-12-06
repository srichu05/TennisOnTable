import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Ensures NeonDB PostgreSQL URLs use SSL mode and safe pooling parameters
 * without mutating placeholder or non-URL strings.
 */
function buildDatasourceUrl(rawUrl: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const url = new URL(rawUrl);
    if (!url.searchParams.has('sslmode')) {
      url.searchParams.set('sslmode', 'require');
    }
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '15');
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

const datasourceUrl = buildDatasourceUrl(env.databaseUrl);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: env.isProduction ? ['error', 'warn'] : ['error', 'warn'],
  });

if (!env.isProduction) {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!env.databaseUrl) {
    return { ok: false, error: 'DATABASE_URL is not configured' };
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database error';
    return { ok: false, error: message };
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
