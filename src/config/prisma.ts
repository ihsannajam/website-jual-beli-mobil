import { PrismaClient } from '@prisma/client';
import { env } from './env';

// Single PrismaClient instance reused across the app (and across HMR in dev).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isProd ? ['error'] : ['query', 'warn', 'error'],
  });

if (!env.isProd) globalForPrisma.prisma = prisma;
