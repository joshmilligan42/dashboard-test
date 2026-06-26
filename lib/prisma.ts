import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma 7 is driver-adapter based (no built-in Rust engine), so the runtime
 * client must be given an adapter. We pick the adapter by target:
 *  - Local dev  -> @prisma/adapter-pg against the local Prisma Postgres server.
 *  - Production -> @prisma/adapter-neon when DATABASE_URL points at Neon
 *    (or DB_TARGET=neon is set). Swapped purely by connection-string host so the
 *    same code deploys unchanged.
 */
const connectionString = process.env.DATABASE_URL ?? "";
const useNeon =
  /neon\.tech/i.test(connectionString) || process.env.DB_TARGET === "neon";

function createPrismaClient(): PrismaClient {
  if (useNeon) {
    // Loaded lazily: only production (Neon) needs the serverless adapter.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaNeon } = require("@prisma/adapter-neon");
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
  }
  // Modest pool: the local Prisma Postgres dev server has a low connection
  // limit; cap the pool and fail fast instead of hanging if it is saturated.
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 5,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    }),
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
