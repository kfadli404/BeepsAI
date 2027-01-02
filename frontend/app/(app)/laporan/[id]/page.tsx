"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, Card, DomainBoxes, EmptyCard, Factors, PageTitle, ResultHead, SCORE_NOTE, ScorePill } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { fmtDate } from "@/lib/domain";
import { useWS } from "@/lib/store";

export default function Bukti() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const ws = useWS();
  const [showJson, setShowJson] = useState(false);
  if (!ws) return null;
  const r = ws.d.reports.find((x) => x.id === id);
  if (!r) return <EmptyCard title="Laporan tidak ditemukan." action={<Btn href="/laporan">Kembali</Btn>} />;
  const logo = ws.d.brands.find((b) => b.id === r.brandId)?.logo;

  return (
    <div className="mx-auto max-w-[900px] print:max-w-none">
    <div className="sm:hidden print:hidden">
      <Toolbar />
      <PageTitle title="Laporan pemeriksaan" sub={`${fmtDate(r.createdAt)} · ${r.domain}`} />
    </div>
    <Card className="print:max-w-none print:border-0 print:p-0">
      <div className="hidden items-center justify-between gap-4 sm:flex print:flex">
        <h1 className="font-heading text-[26px] font-bold">Beeps AI <span className="mx-1">·</span> Laporan pemeriksaan</h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo && <img src={logo} alt={`Logo ${r.brandName}`} className="h-10 w-10 object-contain" />}
      </div>
      <p className="mt-3 hidden text-[14px] text-muted sm:block print:block">{fmtDate(r.createdAt)} <span className="mx-2">/</span> {r.domain}</p>
      <div className="sm:mt-7"><ResultHead title={r.verdict} pill={<ScorePill score={r.score} />} /></div>
      <DomainBoxes official={r.official} target={r.domain} />
      <div className="mt-6"><Factors b={r.breakdown} /></div>
      <p className="mt-6 text-[13px] text-muted">{SCORE_NOTE}</p>

      <h3 className="mt-6 text-[14px] font-bold sm:mt-8">SHA-256 data bukti</h3>
      <p className="mt-2 break-all font-mono text-[12px] sm:text-[13px]">{r.evidence.sha256}</p>

      <button onClick={() => setShowJson((v) => !v)} aria-expanded={showJson} className="mt-5 flex items-center gap-2 text-[14px] font-bold text-brand max-sm:w-full max-sm:justify-center max-sm:rounded-[10px] max-sm:border max-sm:border-edge max-sm:py-2.5 max-sm:text-ink sm:mt-6 print:hidden">
        <span aria-hidden>{showJson ? "−" : "+"}</span> Data bukti JSON
      </button>
      {(showJson) && <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[12px]">{r.evidence.json}</pre>}
      <div className="hidden print:block"><h3 className="mt-6 text-[14px] font-bold">Data bukti JSON</h3><pre className="mt-2 whitespace-pre-wrap break-all font-mono text-[12px]">{r.evidence.json}</pre></div>

      <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row print:hidden">
        <Btn variant="primary" onClick={() => window.print()}>Cetak / Simpan PDF</Btn>
        <Btn onClick={() => router.push("/laporan")}>Kembali</Btn>
      </div>
    </Card>
    </div>
  );
}
