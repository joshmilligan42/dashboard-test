import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { ACT_STATUS_VALUES } from "./acts";

export const SERVICE_TYPE_VALUES = [
  "DEVELOPMENT",
  "SEO",
  "ADS",
  "SUPPORT",
  "DESIGN",
  "CONTENT",
  "OTHER",
] as const;

export type ServiceType = (typeof SERVICE_TYPE_VALUES)[number];

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  DEVELOPMENT: "Разработка",
  SEO: "SEO",
  ADS: "Реклама",
  SUPPORT: "Сопровождение",
  DESIGN: "Дизайн",
  CONTENT: "Контент",
  OTHER: "Прочее",
};

/** Shared query-param schema for /api/payments, /api/projects, /api/summary. */
export const filterSchema = z.object({
  projectId: z.string().min(1).optional(),
  clientId: z.string().min(1).optional(),
  serviceType: z.enum(SERVICE_TYPE_VALUES).optional(),
  actStatus: z.enum(ACT_STATUS_VALUES).optional(),
  dateFrom: z.string().optional(), // yyyy-MM-dd
  dateTo: z.string().optional(), // yyyy-MM-dd
  q: z.string().optional(),
});

export type Filters = z.infer<typeof filterSchema>;

/** Parse + validate filters from a request's search params (empty -> undefined). */
export function parseFilters(
  input: URLSearchParams | Record<string, string | undefined>
): Filters {
  const raw =
    input instanceof URLSearchParams
      ? Object.fromEntries(input.entries())
      : input;
  const cleaned = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v === "" ? undefined : v])
  );
  return filterSchema.parse(cleaned);
}

/** Serialize active filters into a query string (drops empty values). */
export function filtersToQueryString(filters: Filters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, value);
  }
  return params.toString();
}

/**
 * Build the Prisma `where` for filters that CAN be expressed in SQL.
 * `actStatus` is intentionally excluded — it is computed in memory after fetch.
 */
export function buildPaymentWhere(filters: Filters): Prisma.PaymentWhereInput {
  const where: Prisma.PaymentWhereInput = {};

  if (filters.projectId) where.projectId = filters.projectId;
  if (filters.clientId) where.clientId = filters.clientId;
  if (filters.serviceType) where.serviceType = filters.serviceType;

  if (filters.dateFrom || filters.dateTo) {
    const paidAt: { gte?: Date; lte?: Date } = {};
    if (filters.dateFrom) paidAt.gte = new Date(filters.dateFrom);
    if (filters.dateTo) paidAt.lte = new Date(`${filters.dateTo}T23:59:59.999`);
    where.paidAt = paidAt;
  }

  if (filters.q) {
    where.OR = [
      { purpose: { contains: filters.q, mode: "insensitive" } },
      { client: { name: { contains: filters.q, mode: "insensitive" } } },
      { client: { legalName: { contains: filters.q, mode: "insensitive" } } },
    ];
  }

  return where;
}
