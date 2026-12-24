"use client";

import { useEffect, useState } from "react";
import { api, Finding } from "@/lib/api";

export default function Review() {
  const [items, setItems] = useState<Finding[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => api<Finding[]>("/api/findings?status=AWAITING_HITL").then(setItems).catch((e) => setMsg(String(e)));
  useEffect(() => { load(); }, []);

  async function decide(id: string, action: "APPROVE" | "MARK_PARTNER" | "DISMISS") {
    try {
      const r = await api<{ approval_token?: string }>(`/api/findings/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      if (action === "APPROVE" && r.approval_token) {
        await api(`/api/findings/${id}/takedown`, {
          method: "POST",
          headers: { "X-Approval-Token": r.approval_token },
        });
        setMsg("Takedown dikirim ke inbox simulasi.");
      }
      load();
    } catch (e) {
      setMsg(String(e));
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Review (menunggu keputusan manusia)</h1>
      {msg && <p className="text-sm">{msg}</p>}
      {items.length === 0 && <p className="text-slate-500">Tidak ada temuan menunggu.</p>}
      {items.map((f) => (
        <div key={f.id} className="rounded border bg-white p-3">
          <p className="font-semibold">{f.host} — skor {f.risk_score}</p>
          {/* TODO: perbandingan screenshot berdampingan (desain Anggota 4) */}
          <div className="mt-2 flex gap-2">
            <button onClick={() => decide(f.id, "APPROVE")} className="rounded bg-red-600 px-3 py-1 text-white">Setujui &amp; Kirim Takedown</button>
            <button onClick={() => decide(f.id, "MARK_PARTNER")} className="rounded bg-emerald-600 px-3 py-1 text-white">Tandai Mitra Resmi</button>
            <button onClick={() => decide(f.id, "DISMISS")} className="rounded border px-3 py-1">Abaikan</button>
          </div>
        </div>
      ))}
    </div>
  );
}
