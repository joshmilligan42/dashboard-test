import type { ActStatus } from "./acts";

/** Document-flow status of a project, aggregated from its payments' act statuses. */
export const PROJECT_DOC_STATUS_VALUES = [
  "NO_PAYMENTS",
  "NEEDS_ATTENTION",
  "CLOSED",
  "IN_PROGRESS",
] as const;

export type ProjectDocStatus = (typeof PROJECT_DOC_STATUS_VALUES)[number];

export const PROJECT_DOC_STATUS_LABELS: Record<ProjectDocStatus, string> = {
  NO_PAYMENTS: "Нет оплат",
  NEEDS_ATTENTION: "Требует внимания",
  CLOSED: "Закрыт документами",
  IN_PROGRESS: "В работе",
};

/**
 * Aggregate per-payment act statuses into a project document-flow status:
 *   no payments            -> NO_PAYMENTS
 *   any NEEDS_ATTENTION     -> NEEDS_ATTENTION
 *   all CLOSED              -> CLOSED
 *   otherwise               -> IN_PROGRESS
 */
export function computeProjectDocStatus(
  actStatuses: ActStatus[]
): ProjectDocStatus {
  if (actStatuses.length === 0) return "NO_PAYMENTS";
  if (actStatuses.some((s) => s === "NEEDS_ATTENTION")) return "NEEDS_ATTENTION";
  if (actStatuses.every((s) => s === "CLOSED")) return "CLOSED";
  return "IN_PROGRESS";
}
