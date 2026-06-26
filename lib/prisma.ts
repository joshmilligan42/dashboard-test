import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma 7 is driver-adapter based. We use @prisma/adapter-pg (node-postgres)
 * for any standard `postgres://` / `postgresql://` URL — the same code path
 * works for the local Prisma Postgres dev server, Neon (use the POOLED
 * connection string), Supabase, or any plain Postgres.
 *
 * A `prisma+postgres://` URL (Prisma Postgres / Accelerate protocol) is NOT
 * supported by adapter-pg and fails fast with a clear message.
 *
 * IMPORTANT (deployment): on Vercel, DATABASE_URL must point at a CLOUD
 * database. The local `npx prisma dev` server only exists on your machine and
 * is unreachable from Vercel's servers.
 */
const connectionString = process.env.DATABASE_URL ?? "";

function createPrismaClient(): PrismaClient {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Locally: run `npx prisma dev` and copy its TCP " +
        "url into .env. On Vercel: set DATABASE_URL to a cloud Postgres (e.g. a " +
        "Neon pooled connection string)."
    );
  }
  if (connectionString.startsWith("prisma+postgres://")) {
    throw new Error(
      "DATABASE_URL uses the prisma+postgres:// scheme, which this app's " +
        "node-postgres adapter cannot use. Provide a standard postgres:// / " +
        "postgresql:// connection string (e.g. a Neon pooled URL)."
    );
  }

  // Small pool — friendly to serverless (Vercel) and to the local dev server;
  // fail fast instead of hanging if the database is unreachable.
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 3,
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
