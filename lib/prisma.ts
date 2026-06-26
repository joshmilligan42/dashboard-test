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
 *
 * The client is created LAZILY (on first query), never at import time — so
 * `next build` can import the API route modules without DATABASE_URL present.
 */
function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL ?? "";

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

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

/**
 * Lazy proxy: the real client (and its DATABASE_URL validation) is created on
 * the first property access, i.e. at request time — not when this module is
 * imported during the build.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient() as unknown as Record<string | symbol, unknown>;
    const value = client[prop];
    // Bind methods to the real client; return delegates/values as-is so Prisma's
    // own getters run with `this = client`, not the proxy.
    return typeof value === "function" ? value.bind(client) : value;
  },
}) as PrismaClient;
