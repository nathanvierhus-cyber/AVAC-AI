import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * One shared Prisma client per server process.
 * Created on first use, not on import, so `next build` works without a database.
 */
export function getDb(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }

  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  // Always cache. In production this keeps one connection pool per process instead of a new
  // pool on every call; in development it also survives hot reloads.
  globalForPrisma.prisma = client;
  return client;
}
