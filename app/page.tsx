import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Дашборд оплат и актов
        </h1>
        <p className="text-sm text-muted-foreground">
          Проекты / Юрлица → Оплаты → Этапы → Статусы актов
        </p>
      </header>

      <Suspense
        fallback={
          <div className="p-12 text-center text-muted-foreground">Загрузка…</div>
        }
      >
        <Dashboard />
      </Suspense>
    </main>
  );
}
