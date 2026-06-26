"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { fetchOptions } from "@/lib/api";
import {
  SERVICE_TYPE_LABELS,
  SERVICE_TYPE_VALUES,
  type Filters,
} from "@/lib/filters";
import { ACT_STATUS_LABELS, ACT_STATUS_VALUES } from "@/lib/acts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "__all__";

type SetFilters = (patch: Record<string, string | undefined>) => void;

interface Props {
  filters: Filters;
  setFilters: SetFilters;
  reset: () => void;
  hasActiveFilters: boolean;
}

function FilterSelect({
  label,
  placeholder,
  value,
  onChange,
  options,
}: {
  label: string;
  placeholder: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select
        value={value ?? ALL}
        onValueChange={(v) => onChange(v === ALL ? undefined : v)}
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Все</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FiltersBar({
  filters,
  setFilters,
  reset,
  hasActiveFilters,
}: Props) {
  const { data: options } = useQuery({
    queryKey: ["options"],
    queryFn: fetchOptions,
  });

  const [search, setSearch] = useState(filters.q ?? "");

  // Keep the input in sync when filters change externally (e.g. "Сбросить").
  useEffect(() => {
    setSearch(filters.q ?? "");
  }, [filters.q]);

  // Debounce the search input before writing it to the URL.
  useEffect(() => {
    const handle = setTimeout(() => {
      if ((filters.q ?? "") !== search) {
        setFilters({ q: search || undefined });
      }
    }, 300);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
      <FilterSelect
        label="Проект"
        placeholder="Все проекты"
        value={filters.projectId}
        onChange={(v) => setFilters({ projectId: v })}
        options={(options?.projects ?? []).map((p) => ({
          value: p.id,
          label: p.name,
        }))}
      />
      <FilterSelect
        label="Юрлицо"
        placeholder="Все юрлица"
        value={filters.clientId}
        onChange={(v) => setFilters({ clientId: v })}
        options={(options?.clients ?? []).map((c) => ({
          value: c.id,
          label: c.name,
        }))}
      />
      <FilterSelect
        label="Тип услуги"
        placeholder="Все типы"
        value={filters.serviceType}
        onChange={(v) => setFilters({ serviceType: v })}
        options={SERVICE_TYPE_VALUES.map((s) => ({
          value: s,
          label: SERVICE_TYPE_LABELS[s],
        }))}
      />
      <FilterSelect
        label="Статус акта"
        placeholder="Все статусы"
        value={filters.actStatus}
        onChange={(v) => setFilters({ actStatus: v })}
        options={ACT_STATUS_VALUES.map((s) => ({
          value: s,
          label: ACT_STATUS_LABELS[s],
        }))}
      />

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-muted-foreground">С даты</Label>
        <Input
          type="date"
          className="w-[150px]"
          value={filters.dateFrom ?? ""}
          onChange={(e) =>
            setFilters({ dateFrom: e.target.value || undefined })
          }
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-muted-foreground">По дату</Label>
        <Input
          type="date"
          className="w-[150px]"
          value={filters.dateTo ?? ""}
          onChange={(e) => setFilters({ dateTo: e.target.value || undefined })}
        />
      </div>

      <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
        <Label className="text-xs text-muted-foreground">Поиск</Label>
        <Input
          placeholder="Назначение платежа или клиент"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {hasActiveFilters && (
        <Button variant="ghost" onClick={reset} className="text-muted-foreground">
          <X className="size-4" />
          Сбросить
        </Button>
      )}
    </div>
  );
}
