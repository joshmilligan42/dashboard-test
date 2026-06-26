import type { Prisma } from "@/generated/prisma/client";

/**
 * Prisma `Decimal` does not survive `JSON.stringify` and serializes to an
 * ambiguous shape. We convert money to a STRING (preserving exact precision —
 * never `Number()` money) at the API boundary. The client parses to a number
 * only for formatting/sorting; the string stays the source of truth.
 */
export function decimalToString(
  d: Prisma.Decimal | null | undefined
): string | null {
  return d == null ? null : d.toString();
}

export function dateToISO(d: Date | null | undefined): string | null {
  return d == null ? null : d.toISOString();
}
