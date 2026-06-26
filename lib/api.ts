import type {
  PaymentDTO,
  ProjectAggregateDTO,
  SummaryDTO,
  OptionsDTO,
  ActPatchResponse,
} from "./types";

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Запрос не выполнен (${res.status})`);
  return res.json() as Promise<T>;
}

const qs = (queryString: string) => (queryString ? `?${queryString}` : "");

export const fetchSummary = (queryString: string) =>
  getJSON<SummaryDTO>(`/api/summary${qs(queryString)}`);

export const fetchPayments = (queryString: string) =>
  getJSON<{ payments: PaymentDTO[] }>(`/api/payments${qs(queryString)}`).then(
    (r) => r.payments
  );

export const fetchProjects = (queryString: string) =>
  getJSON<{ projects: ProjectAggregateDTO[] }>(
    `/api/projects${qs(queryString)}`
  ).then((r) => r.projects);

export const fetchOptions = () => getJSON<OptionsDTO>(`/api/options`);

export async function patchAct(
  actId: string,
  body: { isSent?: boolean; isSigned?: boolean }
): Promise<ActPatchResponse> {
  const res = await fetch(`/api/acts/${actId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Ошибка обновления (${res.status})`);
  }
  return res.json() as Promise<ActPatchResponse>;
}
