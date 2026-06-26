import type { ActStatus } from "./acts";
import type { ProjectDocStatus } from "./project-status";

/**
 * Wire DTOs (serialized): money as STRING, dates as ISO string. Pure module —
 * no Prisma/server imports — so client components can import these freely.
 */

export interface PaymentDTO {
  id: string;
  paidAt: string;
  amount: string;
  purpose: string;
  serviceType: string;
  source: string;
  statementDate: string | null;
  managerComment: string | null;
  client: {
    id: string;
    name: string;
    legalName: string;
    inn: string;
    kpp: string | null;
    legalForm: string;
  };
  project: { id: string; name: string } | null;
  stage: { id: string; name: string; serviceType: string } | null;
  act: {
    id: string;
    actNumber: string | null;
    isSent: boolean;
    sentAt: string | null;
    isSigned: boolean;
    signedAt: string | null;
  } | null;
  actStatus: ActStatus;
}

export interface ProjectAggregateDTO {
  id: string;
  name: string;
  ourEntity: string | null;
  client: {
    id: string;
    name: string;
    legalName: string;
    inn: string;
    legalForm: string;
  };
  paymentsCount: number;
  totalAmount: string;
  closedActs: number;
  openActs: number;
  docStatus: ProjectDocStatus;
}

export interface SummaryDTO {
  totalAmount: string;
  projectsCount: number;
  paymentsCount: number;
  closedAmount: string;
  openAmount: string;
  notSentCount: number;
  awaitingCount: number;
  needsAttentionCount: number;
  needsAttentionAmount: string;
}

export interface ClientOption {
  id: string;
  name: string;
  legalName: string;
  inn: string;
  legalForm: string;
}

export interface ProjectOption {
  id: string;
  name: string;
}

export interface OptionsDTO {
  clients: ClientOption[];
  projects: ProjectOption[];
}

export interface ActPatchResponse {
  act: NonNullable<PaymentDTO["act"]>;
  actStatus: ActStatus;
}
