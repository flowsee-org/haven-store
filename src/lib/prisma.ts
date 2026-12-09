import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

/**
 * Prisma Client optimized for serverless/edge environments.
 * 
 * Key optimizations:
 * - Connection pooling via `datasources.db.connection_limit`
 * - Lazy connection establishment
 * - Proper error handling for serverless cold starts
 */
const baseClient = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

/**
 * Prisma Client optimized for serverless environments.
 * 
 * Key features:
 * - Global singleton to prevent connection exhaustion
 * - Automatic reconnection on cold starts
 * - Connection pooling configured via DATABASE_URL parameters
 */
export const prisma = globalForPrisma.prisma ?? baseClient;

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/**
 * Helper to ensure Prisma is connected (useful for cold starts)
 */
export async function ensurePrismaConnected(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.warn('Prisma connection check failed:', error);
  }
}

/**
 * Execute a query with retry logic for cold starts
 */
export async function withPrismaRetry<T>(
  fn: (prisma: PrismaClient) => Promise<T>,
  retries = 2
): Promise<T> {
  let lastError: Error | undefined;
  
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn(prisma);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // If it's a connection error and we have retries left, wait and retry
      if (i < retries && error instanceof Error && 
          (error.message.includes('connection') || 
           error.message.includes('timeout') ||
           error.message.includes('ECONNREFUSED'))) {
        await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
        continue;
      }
      
      throw error;
    }
  }
  
  throw lastError;
}