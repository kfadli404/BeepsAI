import type { Finding } from "./api";

export const HIGH_RISK_MIN = 80; // >= 80 "Risiko tinggi", 60-79 "Perlu ditinjau" (samakan dengan Anggota 3)

export type Tone = "red" | "green" | "amber" | "gray";

export const riskLabel = (score: number | null) =>
  score == null ? "" : score >= HIGH_RISK_MIN ? "Risiko tinggi" : "Perlu ditinjau";

export const riskTone = (score: number | null): Tone => (score != null && score >= HIGH_RISK_MIN ? "red" : "amber");

const ORDER: Record<string, number> = {
  AWAITING_HITL: 0, APPROVED_TAKEDOWN: 1, MARKED_PARTNER: 1, DISMISSED: 1,
  WHITELISTED_AUTO: 2, SAFE: 2, OFFICIAL: 3, UNREACHABLE: 4,
};

export function sortFindings(list: Finding[]): Finding[] {
  return [...list].sort(
    (a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || (b.risk_score ?? 0) - (a.risk_score ?? 0),
  );
}

export type FindingView = {
  tone: Tone;
  icon: "warning" | "clock" | "check" | "shield" | "globe" | "mail";
  sub: string;
  cta: string;
};

export function viewOf(f: Finding): FindingView {
  switch (f.status) {
    case "AWAITING_HITL":
      return {
        tone: riskTone(f.risk_score),
        icon: f.risk_score != null && f.risk_score >= HIGH_RISK_MIN ? "warning" : "clock",
        sub: `${f.risk_score} / 100 · ${riskLabel(f.risk_score)}`,
        cta: "Tinjau kasus",
      };
    case "WHITELISTED_AUTO":
    case "MARKED_PARTNER":
      return { tone: "green", icon: "check", sub: "Mitra terverifikasi", cta: "Lihat detail" };
    case "OFFICIAL":
      return { tone: "green", icon: "shield", sub: "Situs resmi", cta: "Lihat detail" };
    case "UNREACHABLE":
      return { tone: "gray", icon: "globe", sub: `HTTP ${f.details?.http_status ?? "—"} · Tidak dapat diakses`, cta: "Lihat detail" };
    case "APPROVED_TAKEDOWN":
      return { tone: "green", icon: "mail", sub: "Laporan terkirim (simulasi)", cta: "Lihat laporan" };
    case "DISMISSED":
      return { tone: "gray", icon: "shield", sub: "Diabaikan", cta: "Lihat detail" };
    default:
      return { tone: "green", icon: "check", sub: "Tidak ada indikasi", cta: "Lihat detail" };
  }
}

/** "glowra-mitra-bandung" -> "Mitra Bandung" */
export function prettyHost(host: string): string {
  return host
    .replace(/^glowra-/, "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
