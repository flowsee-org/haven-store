import { PrismaClient } from '@prisma/client';

const prismaGlobal = globalThis as unknown as { havenPrisma?: PrismaClient };
export const prisma = prismaGlobal.havenPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') prismaGlobal.havenPrisma = prisma;
