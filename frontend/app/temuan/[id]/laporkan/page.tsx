"use client";

import { useParams } from "next/navigation";
import Confirm from "@/components/Confirm";
import { api } from "@/lib/api";

export default function Laporkan() {
  const { id } = useParams<{ id: string }>();
  return (
    <Confirm
      id={id}
      title="Laporkan situs?"
      cardTitle="Laporan"
      icon="mail"
      panelTitle="Ringkasan laporan"
      confirmLabel="Kirim laporan simulasi"
      rows={(f) => [
        { icon: "globe", title: "Alasan laporan", sub: f.details?.report_reason ?? "Dugaan peniruan merek" },
        { icon: "tag", title: "Lampiran bukti PDF", sub: `Perbandingan situs dan skor ${f.risk_score}/100` },
        { icon: "shield", title: "Tujuan laporan", sub: "Kotak masuk demo Beeps AI", tone: "red" },
      ]}
      action={async (f) => {
        // 1) manusia menyetujui -> server mengeluarkan token sekali pakai
        const d = await api<{ approval_token: string }>(`/api/findings/${f.id}/decision`, { method: "POST", body: JSON.stringify({ action: "APPROVE" }) });
        // 2) token dipakai untuk mengirim laporan (tanpa token server membalas 403)
        await api(`/api/findings/${f.id}/takedown`, { method: "POST", headers: { "X-Approval-Token": d.approval_token } });
        return "/kotak-masuk";
      }}
    />
  );
}
