"use client";

import { useFilters } from "@/components/use-filters";
import { SummaryBar } from "@/components/summary-bar";
import { FiltersBar } from "@/components/filters-bar";
import { PaymentsTable } from "@/components/payments-table";
import { ProjectsTable } from "@/components/projects-table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

export function Dashboard() {
  const { filters, queryString, setFilters, reset, hasActiveFilters } =
    useFilters();

  return (
    <div className="space-y-4">
      <SummaryBar queryString={queryString} />

      <FiltersBar
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        hasActiveFilters={hasActiveFilters}
      />

      <Tabs defaultValue="payments" className="gap-4">
        <TabsList>
          <TabsTrigger value="payments">Оплаты</TabsTrigger>
          <TabsTrigger value="projects">Проекты / Юрлица</TabsTrigger>
        </TabsList>
        <TabsContent value="payments">
          <PaymentsTable queryString={queryString} />
        </TabsContent>
        <TabsContent value="projects">
          <ProjectsTable queryString={queryString} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
