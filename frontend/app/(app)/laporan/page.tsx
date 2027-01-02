"use client";

import { useState } from "react";
import { Btn, Card, EmptyCard, Notice, PageTitle, Pill, ResultHead } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { friendly } from "@/lib/api";
import { fmtDate, scanOne } from "@/lib/domain";
import { recheckReport, useWS } from "@/lib/store";

export default function Laporan() {
  const ws = useWS();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  if (!ws) return null;
  const { d, brand } = ws;
  const reports = d.reports.filter((r) => r.brandId === brand.id);

  async function recheck(id: string, domain: string) {
    setBusy(id);
    setErr("");
    try {
      recheckReport(id, await scanOne(brand.official, domain, brand.partners));
    } catch (e) {
      setErr(friendly(e));
    }
    setBusy(null);
  }

  return (
    <div>
      <Toolbar />
      <PageTitle title="Laporan" sub="Bukti pemeriksaan yang tersimpan di perangkat ini" />
      {err && <div className="mb-4"><Notice>{err}</Notice></div>}
      {reports.length === 0 ? (
        <EmptyCard title="Belum ada laporan." action={<Btn href="/tinjauan">Tinjau temuan</Btn>} />
      ) : (
        <div className="space-y-5">
          {reports.map((r) => (
            <Card key={r.id} className="!p-4 sm:!p-7">
              <ResultHead title={r.domain} pill={<Pill tone="green">Tersimpan</Pill>} />
              <p className="mt-4 text-[14px] sm:mt-5">{fmtDate(r.createdAt)} · {r.verdict}</p>
              <p className="mt-3 text-[13px] text-muted">
                {r.recheckedAt ? `Dibandingkan ulang ${fmtDate(r.recheckedAt)} · ${r.recheckVerdict}` : "Belum diperiksa ulang"}
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Btn variant="primary" href={`/laporan/${r.id}`}>Paket bukti PDF</Btn>
                <Btn onClick={() => recheck(r.id, r.domain)} disabled={busy === r.id}>{busy === r.id ? "Memeriksa…" : "Cek ulang status"}</Btn>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
