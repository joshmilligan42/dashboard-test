import { Badge } from "@/components/ui/badge";
import { ACT_STATUS_LABELS, type ActStatus } from "@/lib/acts";
import {
  PROJECT_DOC_STATUS_LABELS,
  type ProjectDocStatus,
} from "@/lib/project-status";

type BadgeVariant = "secondary" | "warning" | "success" | "destructive";

const ACT_VARIANT: Record<ActStatus, BadgeVariant> = {
  NOT_SENT: "secondary",
  AWAITING_SIGNATURE: "warning",
  CLOSED: "success",
  NEEDS_ATTENTION: "destructive",
};

export function ActStatusBadge({ status }: { status: ActStatus }) {
  return <Badge variant={ACT_VARIANT[status]}>{ACT_STATUS_LABELS[status]}</Badge>;
}

const PROJECT_VARIANT: Record<ProjectDocStatus, BadgeVariant> = {
  NO_PAYMENTS: "secondary",
  IN_PROGRESS: "warning",
  CLOSED: "success",
  NEEDS_ATTENTION: "destructive",
};

export function ProjectStatusBadge({ status }: { status: ProjectDocStatus }) {
  return (
    <Badge variant={PROJECT_VARIANT[status]}>
      {PROJECT_DOC_STATUS_LABELS[status]}
    </Badge>
  );
}
