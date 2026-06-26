import { format } from "date-fns";
import { ru } from "date-fns/locale";

const rubFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat("ru-RU");

/** Format a money value (string or number) as ₽ in ru-RU. */
export function formatRub(amount: number | string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  return rubFormatter.format(Number.isFinite(n) ? n : 0);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** dd.MM.yyyy */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "dd.MM.yyyy", { locale: ru });
}

/** dd.MM.yyyy HH:mm */
export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "dd.MM.yyyy HH:mm", { locale: ru });
}
