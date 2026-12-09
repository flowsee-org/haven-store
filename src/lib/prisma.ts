import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const baseClient = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

/**
 * Prisma Client.
 *
 * When DATABASE_URL is a `prisma://` Accelerate connection string, Prisma
 * automatically routes queries through Prisma's HTTP Data Proxy, which works
 * on Cloudflare Workers (no direct TCP to PostgreSQL).
 *
 * Falls back to direct PostgreSQL for local development.
 */
export const prisma = globalForPrisma.prisma ?? baseClient;

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
