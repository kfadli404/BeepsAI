"use client";

import { Btn, Card, PageTitle, Pill } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { fmtDate } from "@/lib/domain";
import { type FindingStatus, useWS } from "@/lib/store";

const TONE: Record<FindingStatus, "red" | "green" | "gray" | "amber"> = {
  Menunggu: "red", "Domain resmi": "green", "Mitra terdaftar": "green", Mitra: "green", Dilaporkan: "amber", Diabaikan: "gray",
};

export default function Riwayat() {
  const ws = useWS();
  if (!ws) return null;
  const { d, brand } = ws;
  const scans = d.scans.filter((s) => s.brandId === brand.id);
  // temuan terbaru per domain
  const seen = new Set<string>();
  const findings = d.findings
    .filter((f) => f.brandId === brand.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((f) => (seen.has(f.domain) ? false : (seen.add(f.domain), true)))
    .sort((a, b) => b.score - a.score);

  return (
    <div>
      <Toolbar />
      <PageTitle title="Riwayat pemindaian" sub={`Semua pemeriksaan untuk ${brand.name}`} />
      <Card className="!p-4 sm:!p-6">
        {scans.length === 0 ? (
          <p className="text-[14px] text-muted">Belum ada pemindaian.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {scans.map((s) => (
              <li key={s.id} className="py-3">
                <p className="text-[14px] font-bold">{s.type}</p>
                <p className="mt-0.5 text-[12px] text-muted">{s.domains} domain · {s.findings} temuan <span className="mx-2">/</span> {fmtDate(s.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="mt-4 !p-4 sm:mt-5 sm:!p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-[22px] font-bold">Semua temuan</h2>
          <Btn href="/tinjauan" className="max-sm:hidden">Buka tinjauan</Btn>
        </div>
        {findings.length === 0 ? (
          <p className="mt-4 text-[14px] text-muted">Belum ada temuan.</p>
        ) : (
          <ul className="mt-5 divide-y divide-line border-t border-line">
            {findings.map((f) => (
              <li key={f.id} className="flex flex-col items-start gap-2 py-4 text-[14px] sm:grid sm:grid-cols-[1fr_auto_120px] sm:items-center sm:gap-4">
                <span className="break-all font-bold">{f.domain}</span>
                <span className="hidden sm:inline">{f.score}/100</span>
                <span className="sm:justify-self-end"><Pill tone={TONE[f.status]}><span className="sm:hidden">{f.score}/100 · </span>{f.status}</Pill></span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 sm:hidden"><Btn href="/tinjauan" variant="primary" full>Buka tinjauan</Btn></div>
      </Card>
    </div>
  );
}
