export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Ubah error teknis menjadi kalimat yang bisa dipahami pengguna. */
export function friendly(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429) return "Batas pemindaian per jam tercapai. Coba lagi nanti.";
    if (e.status === 403) return "Aksi ditolak server (butuh persetujuan manusia).";
    return e.message;
  }
  return `Tidak dapat terhubung ke backend. Pastikan server berjalan di ${API_BASE}.`;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `${res.status}`;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export type TraceEvent = {
  type: string;
  tool?: string;
  summary?: string;
  status?: string;
  ms?: number;
  message?: string;
  step?: number;
  state?: "active" | "done";
  detail?: string | null;
  done?: number;
  total?: number;
};

export type FindingStatus =
  | "AWAITING_HITL" | "WHITELISTED_AUTO" | "MARKED_PARTNER" | "OFFICIAL"
  | "UNREACHABLE" | "SAFE" | "APPROVED_TAKEDOWN" | "DISMISSED";

export type Finding = {
  id: string;
  run_id: string;
  host: string;
  status: FindingStatus;
  risk_score: number | null;
  reasons: string[] | null;
  details: { offer?: string; report_reason?: string; http_status?: number | null } | null;
};

export type Run = {
  id: string;
  run_number: number | null;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  instruction: string;
  summary: {
    steps: { title: string; detail: string }[];
    duration_ms: number;
    total_sites: number;
    awaiting: number;
    unreachable: number;
  } | null;
};

export type Brand = { id: string; name: string; official_domain: string; price_min: number; price_max: number };
export type Partner = { host: string; note: string | null; created_at: string };
export type Report = {
  id: string;
  created_at: string;
  payload: { report_no: string; host: string; risk_score: number | null; reason?: string };
};
