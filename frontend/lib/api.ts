export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export type TraceEvent = {
  type: "trace" | "error" | "done";
  tool?: string;
  summary?: string;
  status?: string;
  ms?: number;
  message?: string;
};

export type Finding = {
  id: string;
  host: string;
  status: string;
  risk_score: number | null;
  reasons: string[] | null;
};
