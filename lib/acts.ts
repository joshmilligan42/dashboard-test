/**
 * Domain logic for act statuses. Status is COMPUTED on read (never stored),
 * because the "needs attention" rule depends on the current date.
 *
 * Pure module — no Prisma / DB imports — so it is trivially unit-testable and
 * safe to import from both server and client code.
 */

/** Days after payment without a sent act before it is flagged "needs attention". */
export const ATTENTION_DAYS = 10;

export const ACT_STATUS_VALUES = [
  "NOT_SENT",
  "AWAITING_SIGNATURE",
  "CLOSED",
  "NEEDS_ATTENTION",
] as const;

export type ActStatus = (typeof ACT_STATUS_VALUES)[number];

export const ACT_STATUS_LABELS: Record<ActStatus, string> = {
  NOT_SENT: "Не отправлен",
  AWAITING_SIGNATURE: "Ожидает подписи",
  CLOSED: "Закрыт",
  NEEDS_ATTENTION: "Требует внимания",
};

/** Minimal shape needed to compute a status. Decoupled from Prisma models. */
export interface ActStatusInput {
  paidAt: Date;
  projectId: string | null;
  stageId: string | null;
  isSent: boolean;
  isSigned: boolean;
}

/** Whole days between `date` and `now` (floored). */
export function daysSince(date: Date, now: Date): number {
  const ms = now.getTime() - date.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

/**
 * Compute the act status. NEEDS_ATTENTION has the highest priority — it is a
 * "go look at this" signal triggered by EITHER rule:
 *   (A) act not sent and more than ATTENTION_DAYS since payment, or
 *   (B) payment not linked to a project and/or stage.
 */
export function computeActStatus(input: ActStatusInput, now: Date): ActStatus {
  const needsAttention =
    (!input.isSent && daysSince(input.paidAt, now) > ATTENTION_DAYS) ||
    input.projectId === null ||
    input.stageId === null;

  if (needsAttention) return "NEEDS_ATTENTION";
  if (input.isSigned) return "CLOSED";
  if (input.isSent) return "AWAITING_SIGNATURE";
  return "NOT_SENT";
}
