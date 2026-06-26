import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeActStatus } from "@/lib/acts";
import { dateToISO } from "@/lib/serialize";

export const dynamic = "force-dynamic";

const patchSchema = z
  .object({
    isSent: z.boolean().optional(),
    isSigned: z.boolean().optional(),
  })
  .refine((b) => b.isSent !== undefined || b.isSigned !== undefined, {
    message: "Нужно передать isSent и/или isSigned",
  });

/**
 * The ONLY write endpoint. Toggles an act's sent/signed flags.
 * Rules:
 *  - sent=true  -> sentAt = now (preserved if already set)
 *  - signed=true -> signedAt = now AND forces sent=true (cannot sign an unsent act)
 *  - clearing a flag clears its timestamp
 *  - contradiction (signed stays true but isSent:false requested) -> 422
 * Always returns the recomputed act status so the optimistic client reconciles.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let body;
  try {
    body = patchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Некорректное тело запроса" }, { status: 400 });
  }

  const act = await prisma.act.findUnique({
    where: { id },
    include: { payment: true },
  });
  if (!act) {
    return NextResponse.json({ error: "Акт не найден" }, { status: 404 });
  }

  const now = new Date();
  const targetSigned = body.isSigned ?? act.isSigned;
  let targetSent = body.isSent ?? act.isSent;

  if (targetSigned) {
    if (body.isSent === false) {
      return NextResponse.json(
        { error: "Нельзя снять «отправлен» с подписанного акта" },
        { status: 422 }
      );
    }
    targetSent = true; // signed implies sent
  }

  const sentAt = targetSent ? (act.sentAt ?? now) : null;
  const signedAt = targetSigned ? (act.signedAt ?? now) : null;

  const updated = await prisma.act.update({
    where: { id },
    data: { isSent: targetSent, sentAt, isSigned: targetSigned, signedAt },
  });

  const actStatus = computeActStatus(
    {
      paidAt: act.payment.paidAt,
      projectId: act.payment.projectId,
      stageId: act.payment.stageId,
      isSent: updated.isSent,
      isSigned: updated.isSigned,
    },
    now
  );

  return NextResponse.json({
    act: {
      id: updated.id,
      actNumber: updated.actNumber,
      isSent: updated.isSent,
      sentAt: dateToISO(updated.sentAt),
      isSigned: updated.isSigned,
      signedAt: dateToISO(updated.signedAt),
    },
    actStatus,
  });
}
