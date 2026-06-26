"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchProjects } from "@/lib/api";
import { formatNumber, formatRub } from "@/lib/format";
import { ProjectStatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function ProjectsTable({ queryString }: { queryString: string }) {
  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects", queryString],
    queryFn: () => fetchProjects(queryString),
  });

  if (isLoading) {
    return (
      <div className="space-y-2 rounded-xl border bg-card p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (!projects || projects.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">
        Нет проектов по выбранным фильтрам.
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Проект</TableHead>
            <TableHead>Клиент / Юрлицо</TableHead>
            <TableHead className="text-right">Сумма оплат</TableHead>
            <TableHead className="text-right">Оплат</TableHead>
            <TableHead className="text-right">Закрыто / Открыто актов</TableHead>
            <TableHead>Статус документооборота</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <div className="font-medium">{p.name}</div>
                {p.ourEntity && (
                  <div className="text-xs text-muted-foreground">
                    Получатель: {p.ourEntity}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <div>{p.client.name}</div>
                <div className="text-xs text-muted-foreground">
                  {p.client.legalName} · ИНН {p.client.inn}
                </div>
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatRub(p.totalAmount)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatNumber(p.paymentsCount)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-500">
                  {p.closedActs}
                </span>{" "}
                /{" "}
                <span className={p.openActs > 0 ? "text-amber-600 dark:text-amber-500" : ""}>
                  {p.openActs}
                </span>
              </TableCell>
              <TableCell>
                <ProjectStatusBadge status={p.docStatus} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
