import { api } from "./api";

export type Breakdown = { outside: number; similar: number; inserted: number; intl: number };
export type Kind = "suspect" | "official" | "partner" | "invalid";
export type Level = "low" | "medium" | "high";

export type ScoreResult = {
  target: string;
  official: string;
  valid: boolean;
  kind: Kind;
  score: number;
  level: Level;
  verdict: string;
  breakdown: Breakdown;
};

export const THRESHOLD = 60;

export const FACTORS: { key: keyof Breakdown; label: string; max: number }[] = [
  { key: "outside", label: "Di luar daftar resmi", max: 60 },
  { key: "similar", label: "Nama mirip atau tertanam", max: 20 },
  { key: "inserted", label: "Domain acuan tersisip", max: 10 },
  { key: "intl", label: "Karakter internasional", max: 10 },
];

export function priorityLabel(score: number): string {
  if (score >= 80) return "Prioritas tinggi";
  if (score >= THRESHOLD) return "Prioritas sedang";
  return "Prioritas rendah";
}

export function scanOne(official: string, target: string, partners: string[] = []) {
  return api<ScoreResult>("/api/domain/scan", {
    method: "POST",
    body: JSON.stringify({ official, target, partners }),
  });
}

export function scanBulk(official: string, domains: string[], partners: string[], keywords: string[]) {
  return api<{ items: ScoreResult[]; skipped: number; threshold: number }>("/api/domain/bulk", {
    method: "POST",
    body: JSON.stringify({ official, domains, partners, keywords }),
  });
}

/** Rapikan input domain di browser (untuk tampilan dan daftar mitra). */
export function cleanHost(raw: string): string {
  let s = raw.trim().toLowerCase();
  if (!s) return "";
  s = s.replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/\.$/, "");
  return s.startsWith("www.") ? s.slice(4) : s;
}

export function isDomain(s: string): boolean {
  return /^(?=.{3,253}$)([^\s.]{1,63}\.)+[^\s.]{2,63}$/.test(s);
}

export function splitList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Data bukti yang di-hash. Format sama dengan contoh di desain. */
export async function buildEvidence(brandName: string, official: string, target: string, score: number) {
  const json = JSON.stringify({ merek: brandName, resmi: official, target, skor: score });
  return { json, sha256: await sha256Hex(json) };
}

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

export function rupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}
export const RUN_KEY = "beeps.run";
