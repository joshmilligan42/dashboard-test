"use client";

import { useCallback, useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";

import { fetchPayments, patchAct } from "@/lib/api";
import { computeActStatus, type ActStatus } from "@/lib/acts";
import { SERVICE_TYPE_LABELS, type ServiceType } from "@/lib/filters";
import { formatDate, formatRub } from "@/lib/format";
import type { PaymentDTO } from "@/lib/types";
import { ActStatusBadge } from "@/components/status-badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_ORDER: Record<ActStatus, number> = {
  NEEDS_ATTENTION: 0,
  NOT_SENT: 1,
  AWAITING_SIGNATURE: 2,
  CLOSED: 3,
};

const columnHelper = createColumnHelper<PaymentDTO>();

export function PaymentsTable({ queryString }: { queryString: string }) {
  const qc = useQueryClient();
  const [sorting, setSorting] = useState<SortingState>([
    { id: "paidAt", desc: true },
  ]);

  const { data: payments, isLoading } = useQuery({
    queryKey: ["payments", queryString],
    queryFn: () => fetchPayments(queryString),
  });

  const mutation = useMutation({
    mutationFn: (vars: {
      actId: string;
      paymentId: string;
      body: { isSent?: boolean; isSigned?: boolean };
    }) => patchAct(vars.actId, vars.body),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["payments", queryString] });
      const prev = qc.getQueryData<PaymentDTO[]>(["payments", queryString]);
      qc.setQueryData<PaymentDTO[]>(["payments", queryString], (old) =>
        (old ?? []).map((p) => {
          if (p.id !== vars.paymentId || !p.act) return p;
          const nextSigned = vars.body.isSigned ?? p.act.isSigned;
          const nextSent = vars.body.isSigned
            ? true
            : (vars.body.isSent ?? p.act.isSent);
          const actStatus = computeActStatus(
            {
              paidAt: new Date(p.paidAt),
              projectId: p.project?.id ?? null,
              stageId: p.stage?.id ?? null,
              isSent: nextSent,
              isSigned: nextSigned,
            },
            new Date()
          );
          return {
            ...p,
            act: { ...p.act, isSent: nextSent, isSigned: nextSigned },
            actStatus,
          };
        })
      );
      return { prev };
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["payments", queryString], ctx.prev);
      toast.error(err.message);
    },
    onSuccess: (res, vars) => {
      qc.setQueryData<PaymentDTO[]>(["payments", queryString], (old) =>
        (old ?? []).map((p) =>
          p.id === vars.paymentId
            ? { ...p, act: res.act, actStatus: res.actStatus }
            : p
        )
      );
      toast.success("Статус акта обновлён");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const toggle = useCallback(
    (p: PaymentDTO, body: { isSent?: boolean; isSigned?: boolean }) => {
      if (!p.act) return;
      mutation.mutate({ actId: p.act.id, paymentId: p.id, body });
    },
    [mutation]
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor("paidAt", {
        header: "Дата",
        cell: (info) => formatDate(info.getValue()),
        sortingFn: "datetime",
      }),
      columnHelper.display({
        id: "payer",
        header: "Плательщик",
        cell: ({ row }) => {
          const c = row.original.client;
          return (
            <div className="min-w-[180px]">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-muted-foreground">
                {c.legalName} · ИНН {c.inn}
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "project",
        header: "Проект",
        cell: ({ row }) =>
          row.original.project?.name ?? (
            <span className="text-muted-foreground">— не привязан</span>
          ),
      }),
      columnHelper.display({
        id: "stage",
        header: "Этап / Услуга",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="min-w-[140px]">
              <div>{p.stage?.name ?? <span className="text-muted-foreground">— нет этапа</span>}</div>
              <div className="text-xs text-muted-foreground">
                {SERVICE_TYPE_LABELS[p.serviceType as ServiceType]}
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor((p) => Number(p.amount), {
        id: "amount",
        header: "Сумма",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatRub(row.original.amount)}
          </span>
        ),
        sortingFn: "basic",
      }),
      columnHelper.accessor("purpose", {
        header: "Назначение",
        enableSorting: false,
        cell: (info) => (
          <span className="block max-w-[260px] truncate" title={info.getValue()}>
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.display({
        id: "sent",
        header: "Акт отправлен",
        cell: ({ row }) => {
          const p = row.original;
          if (!p.act) return <span className="text-muted-foreground">—</span>;
          return (
            <Switch
              checked={p.act.isSent}
              disabled={p.act.isSigned}
              onCheckedChange={(v) => toggle(p, { isSent: v })}
              aria-label="Акт отправлен"
            />
          );
        },
      }),
      columnHelper.display({
        id: "signed",
        header: "Акт подписан",
        cell: ({ row }) => {
          const p = row.original;
          if (!p.act) return <span className="text-muted-foreground">—</span>;
          return (
            <Switch
              checked={p.act.isSigned}
              onCheckedChange={(v) => toggle(p, { isSigned: v })}
              aria-label="Акт подписан"
            />
          );
        },
      }),
      columnHelper.accessor("actStatus", {
        id: "status",
        header: "Статус",
        cell: ({ row }) => <ActStatusBadge status={row.original.actStatus} />,
        sortingFn: (a, b) =>
          STATUS_ORDER[a.original.actStatus] - STATUS_ORDER[b.original.actStatus],
      }),
      columnHelper.display({
        id: "comment",
        header: "Комментарий",
        cell: ({ row }) =>
          row.original.managerComment ? (
            <span className="block max-w-[200px] truncate text-sm text-muted-foreground" title={row.original.managerComment}>
              {row.original.managerComment}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      }),
    ],
    [toggle]
  );

  const table = useReactTable({
    data: payments ?? [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (isLoading) {
    return (
      <div className="space-y-2 rounded-xl border bg-card p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">
        Нет оплат по выбранным фильтрам.
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id}>
              {hg.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <TableHead key={header.id}>
                    {canSort ? (
                      <button
                        type="button"
                        className="-ml-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:text-foreground"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {sorted === "asc" ? (
                          <ArrowUp className="size-3.5" />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="size-3.5" />
                        ) : (
                          <ChevronsUpDown className="size-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
