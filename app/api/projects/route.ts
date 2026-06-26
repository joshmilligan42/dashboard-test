import { NextRequest, NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { fetchPaymentsWithStatus, aggregateProjects } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  let filters;
  try {
    filters = parseFilters(request.nextUrl.searchParams);
  } catch {
    return NextResponse.json({ error: "Некорректные фильтры" }, { status: 400 });
  }
  const payments = await fetchPaymentsWithStatus(filters);
  return NextResponse.json({ projects: aggregateProjects(payments) });
}
