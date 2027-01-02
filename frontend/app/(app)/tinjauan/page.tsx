"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Btn, Card, DomainBoxes, EmptyCard, Factors, Loading, Modal, PageTitle, ResultHead, SCORE_NOTE, ScorePill } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { buildEvidence } from "@/lib/domain";
import { createReport, markPartner, queueOf, setFindingStatus, useWS } from "@/lib/store";

type Action = "report" | "partner" | "ignore" | null;

function Review() {
  const ws = useWS();
  const router = useRouter();
  const q = useSearchParams();
  const [action, setAction] = useState<Action>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string | null>(q.get("id"));
  if (!ws) return null;
  const { d, brand } = ws;
  const queue = queueOf(d, brand.id);
  const f = queue.find((x) => x.id === picked) ?? queue[0];

  async function confirm() {
    if (!f) return;
    setBusy(true);
    if (action === "report") {
      const ev = await buildEvidence(brand.name, brand.official, f.domain, f.score);
      createReport(f, brand, ev);
      router.push("/laporan");
    } else if (action === "partner") {
      markPartner(f, brand);
      router.push("/merek");
    } else {
      setFindingStatus(f.id, "Diabaikan");
      setAction(null);
      setPicked(null);
      setBusy(false);
    }
  }

  const modal = {
    report: { title: "Buat laporan?", note: "Bukti disimpan di menu Laporan. Tidak ada pengiriman ke pihak luar.", ok: "Simpan laporan" },
    partner: { title: "Tandai sebagai mitra?", note: f ? `Domain ${f.domain} akan masuk daftar mitra resmi.` : "", ok: "Konfirmasi mitra" },
    ignore: { title: "Abaikan temuan?", note: "Kasus ditutup dan tetap tercatat dalam riwayat.", ok: "Ya, abaikan" },
  };

  return (
    <div>
      <Toolbar />
      <PageTitle title="Tinjauan" sub={`${queue.length} temuan dengan skor minimal 60`} />
      {!f ? (
        <EmptyCard title="Tidak ada antrean." action={<Btn href="/riwayat">Lihat riwayat</Btn>} />
      ) : (
        <Card>
          <label className="block">
            <span className="mb-2 block text-[14px] font-semibold">Pilih temuan</span>
            <select value={f.id} onChange={(e) => setPicked(e.target.value)}
              className="w-full rounded-[10px] border border-edge bg-white px-4 py-[11px] text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15">
              {queue.map((x) => <option key={x.id} value={x.id}>{x.domain} · {x.score}</option>)}
            </select>
          </label>
          <div className="mt-5 sm:mt-7"><ResultHead title={f.verdict} pill={<ScorePill score={f.score} />} /></div>
          <DomainBoxes official={brand.official} target={f.domain} />
          <div className="mt-6"><Factors b={f.breakdown} /></div>
          <p className="mt-6 text-[13px] text-muted">{SCORE_NOTE}</p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-7 sm:flex sm:flex-wrap">
            <Btn variant="primary" onClick={() => setAction("report")} className="col-span-2">Laporkan situs</Btn>
            <Btn onClick={() => setAction("partner")}>Tandai mitra</Btn>
            <Btn onClick={() => setAction("ignore")}>Abaikan</Btn>
          </div>
        </Card>
      )}
      {f && action && (
        <Modal title={modal[action].title} domain={f.domain} meta={`${f.verdict} · ${f.score}/100`} note={modal[action].note}
          confirm={modal[action].ok} onConfirm={confirm} onCancel={() => setAction(null)} busy={busy} />
      )}
    </div>
  );
}

export default function Tinjauan() {
  return <Suspense fallback={<Loading />}><Review /></Suspense>;
}
