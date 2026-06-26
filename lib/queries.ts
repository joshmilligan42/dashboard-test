import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import { buildPaymentWhere, type Filters } from "./filters";
import { computeActStatus, type ActStatus } from "./acts";
import { computeProjectDocStatus } from "./project-status";
import { decimalToString, dateToISO } from "./serialize";
import type {
  PaymentDTO,
  ProjectAggregateDTO,
  SummaryDTO,
} from "./types";

export type { PaymentDTO, ProjectAggregateDTO, SummaryDTO } from "./types";

const paymentInclude = {
  client: true,
  project: true,
  stage: true,
  act: true,
} satisfies Prisma.PaymentInclude;

type RawPayment = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;
export type EnrichedPayment = RawPayment & { actStatus: ActStatus };

/**
 * Fetch payments matching the DB-expressible filters, compute each act status
 * in memory, then apply the `actStatus` filter (which cannot be expressed in
 * SQL). Seed-size data — intentionally fetch-all + filter-in-memory, no DB
 * pagination (mixing LIMIT with post-fetch status filtering would be wrong).
 */
export async function fetchPaymentsWithStatus(
  filters: Filters
): Promise<EnrichedPayment[]> {
  const payments = await prisma.payment.findMany({
    where: buildPaymentWhere(filters),
    include: paymentInclude,
    orderBy: { paidAt: "desc" },
  });

  const now = new Date();
  const enriched: EnrichedPayment[] = payments.map((p) => ({
    ...p,
    actStatus: computeActStatus(
      {
        paidAt: p.paidAt,
        projectId: p.projectId,
        stageId: p.stageId,
        isSent: p.act?.isSent ?? false,
        isSigned: p.act?.isSigned ?? false,
      },
      now
    ),
  }));

  return filters.actStatus
    ? enriched.filter((p) => p.actStatus === filters.actStatus)
    : enriched;
}

function sumAmounts(payments: EnrichedPayment[]): Prisma.Decimal {
  return payments.reduce(
    (acc, p) => acc.add(p.amount),
    new Prisma.Decimal(0)
  );
}

// ---------------------------------------------------------------------------
// DTOs (serialized for the wire: Decimal -> string, Date -> ISO)
// ---------------------------------------------------------------------------

export function toPaymentDTO(p: EnrichedPayment): PaymentDTO {
  return {
    id: p.id,
    paidAt: p.paidAt.toISOString(),
    amount: decimalToString(p.amount)!,
    purpose: p.purpose,
    serviceType: p.serviceType,
    source: p.source,
    statementDate: dateToISO(p.statementDate),
    managerComment: p.managerComment,
    client: {
      id: p.client.id,
      name: p.client.name,
      legalName: p.client.legalName,
      inn: p.client.inn,
      kpp: p.client.kpp,
      legalForm: p.client.legalForm,
    },
    project: p.project ? { id: p.project.id, name: p.project.name } : null,
    stage: p.stage
      ? { id: p.stage.id, name: p.stage.name, serviceType: p.stage.serviceType }
      : null,
    act: p.act
      ? {
          id: p.act.id,
          actNumber: p.act.actNumber,
          isSent: p.act.isSent,
          sentAt: dateToISO(p.act.sentAt),
          isSigned: p.act.isSigned,
          signedAt: dateToISO(p.act.signedAt),
        }
      : null,
    actStatus: p.actStatus,
  };
}

/** Group the (already filtered) payments by project and build aggregates. */
export function aggregateProjects(
  payments: EnrichedPayment[]
): ProjectAggregateDTO[] {
  const groups = new Map<string, EnrichedPayment[]>();
  for (const p of payments) {
    if (!p.project) continue; // unlinked payments are not part of any project
    const list = groups.get(p.project.id) ?? [];
    list.push(p);
    groups.set(p.project.id, list);
  }

  const result: ProjectAggregateDTO[] = [];
  for (const [projectId, group] of groups) {
    const first = group[0];
    const project = first.project!;
    const statuses = group.map((p) => p.actStatus);
    const closedActs = statuses.filter((s) => s === "CLOSED").length;
    result.push({
      id: projectId,
      name: project.name,
      ourEntity: project.ourEntity,
      client: {
        id: first.client.id,
        name: first.client.name,
        legalName: first.client.legalName,
        inn: first.client.inn,
        legalForm: first.client.legalForm,
      },
      paymentsCount: group.length,
      totalAmount: sumAmounts(group).toString(),
      closedActs,
      openActs: group.length - closedActs,
      docStatus: computeProjectDocStatus(statuses),
    });
  }

  return result.sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

export function computeSummary(payments: EnrichedPayment[]): SummaryDTO {
  const closed = payments.filter((p) => p.actStatus === "CLOSED");
  const open = payments.filter((p) => p.actStatus !== "CLOSED");
  const needsAttention = payments.filter(
    (p) => p.actStatus === "NEEDS_ATTENTION"
  );
  const distinctProjects = new Set(
    payments.filter((p) => p.projectId).map((p) => p.projectId)
  );

  return {
    totalAmount: sumAmounts(payments).toString(),
    projectsCount: distinctProjects.size,
    paymentsCount: payments.length,
    closedAmount: sumAmounts(closed).toString(),
    openAmount: sumAmounts(open).toString(),
    notSentCount: payments.filter((p) => !(p.act?.isSent ?? false)).length,
    awaitingCount: payments.filter(
      (p) => (p.act?.isSent ?? false) && !(p.act?.isSigned ?? false)
    ).length,
    needsAttentionCount: needsAttention.length,
    needsAttentionAmount: sumAmounts(needsAttention).toString(),
  };
}
