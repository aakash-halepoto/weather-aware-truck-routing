import type { AnalyzeRoutesRequest, AnalyzeRoutesResponse } from "../types/route";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export async function analyzeRoutes(
  payload: AnalyzeRoutesRequest,
  signal?: AbortSignal,
): Promise<AnalyzeRoutesResponse> {
  const resp = await fetch(`${API_BASE}/api/routes/analyze/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : `Request failed with status ${resp.status}`;
    throw new Error(message);
  }
  return data as AnalyzeRoutesResponse;
}
