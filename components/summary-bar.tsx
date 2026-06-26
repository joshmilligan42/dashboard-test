"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchSummary } from "@/lib/api";
import { formatNumber, formatRub } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type Accent = "danger" | "warning" | "success" | "default";

const ACCENT_CLASS: Record<Accent, string> = {
  danger: "text-destructive",
  warning: "text-amber-600 dark:text-amber-500",
  success: "text-emerald-600 dark:text-emerald-500",
  default: "text-foreground",
};

function Kpi({
  label,
  value,
  accent = "default",
}: {
  label: string;
  value: string;
  accent?: Accent;
}) {
  return (
    <Card className="gap-1 p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-xl font-semibold tabular-nums ${ACCENT_CLASS[accent]}`}>
        {value}
      </div>
    </Card>
  );
}

export function SummaryBar({ queryString }: { queryString: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["summary", queryString],
    queryFn: () => fetchSummary(queryString),
  });

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} className="gap-2 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-20" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      <Kpi label="Сумма оплат" value={formatRub(data.totalAmount)} />
      <Kpi label="Проектов" value={formatNumber(data.projectsCount)} />
      <Kpi label="Оплат" value={formatNumber(data.paymentsCount)} />
      <Kpi
        label="Закрыто актами"
        value={formatRub(data.closedAmount)}
        accent="success"
      />
      <Kpi
        label="Не закрыто актами"
        value={formatRub(data.openAmount)}
        accent="warning"
      />
      <Kpi
        label="Без отправленного акта"
        value={formatNumber(data.notSentCount)}
      />
      <Kpi
        label="Отправлен, не подписан"
        value={formatNumber(data.awaitingCount)}
      />
      <Kpi
        label="Требует внимания"
        value={`${formatNumber(data.needsAttentionCount)} · ${formatRub(
          data.needsAttentionAmount
        )}`}
        accent="danger"
      />
    </div>
  );
}
