import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchPaymentsWithStatus, toPaymentDTO } from "@/lib/queries";
import { decimalToString } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      client: true,
      stages: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
  }

  const payments = await fetchPaymentsWithStatus({ projectId: id });

  return NextResponse.json({
    project: {
      id: project.id,
      name: project.name,
      ourEntity: project.ourEntity,
      client: {
        id: project.client.id,
        name: project.client.name,
        legalName: project.client.legalName,
        inn: project.client.inn,
        legalForm: project.client.legalForm,
      },
      stages: project.stages.map((s) => ({
        id: s.id,
        name: s.name,
        serviceType: s.serviceType,
        plannedAmount: decimalToString(s.plannedAmount),
      })),
    },
    payments: payments.map(toPaymentDTO),
  });
}
