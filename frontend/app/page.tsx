"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Play, ShieldCheck, Sprout } from "lucide-react";
import Radar from "@/components/Radar";
import FindingRow from "@/components/FindingRow";
import { Notice } from "@/components/ui";
import { api, friendly, type Brand, type Finding, type Run } from "@/lib/api";
import { sortFindings } from "@/lib/finding";
import { useApi } from "@/lib/useApi";

const DEFAULT_PROMPT = "Cari situs tiruan Glowra Botanica yang menawarkan promo COD.";

/** Cuplikan 3 baris seperti di Figma: risiko tertinggi, risiko terendah, lalu satu yang aman. */
function pickPreview(list: Finding[]): Finding[] {
  const s = sortFindings(list);
  const awaiting = s.filter((f) => f.status === "AWAITING_HITL");
  const others = s.filter((f) => f.status !== "AWAITING_HITL");
  const picks = [awaiting[0], awaiting.length > 1 ? awaiting[awaiting.length - 1] : undefined, others[0]].filter(Boolean) as Finding[];
  for (const f of s) if (picks.length < 3 && !picks.includes(f)) picks.push(f);
  return picks.slice(0, 3);
}

export default function Home() {
  const router = useRouter();
  const brand = useApi<{ brand: Brand }>("/api/brand");
  const latest = useApi<{ run: Run | null; findings: Finding[] }>("/api/runs/latest");
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setStarting(true);
    try {
      const r = await api<{ run_id: string }>("/api/agent/runs", { method: "POST", body: JSON.stringify({ instruction: prompt }) });
      router.push(`/scan/${r.run_id}`);
    } catch (e) {
      setError(friendly(e));
      setStarting(false);
    }
  }

  async function resetDemo() {
    if (!confirm("Atur ulang demo? Semua hasil pemindaian dan laporan akan dihapus.")) return;
    try {
      await api("/api/demo/reset", { method: "POST" });
      brand.reload();
      latest.reload();
    } catch (e) {
      setError(friendly(e));
    }
  }

  const name = brand.data?.brand.name ?? "Glowra Botanica";
  const domain = brand.data?.brand.official_domain ?? "glowrabotanica.id";
  const run = latest.data?.run;
  const preview = pickPreview(latest.data?.findings ?? []);

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 rounded-[32px] bg-brand-tint p-6 sm:p-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <h1 className="font-heading text-[48px] font-bold leading-none sm:text-[60px]">Pantau merek</h1>
          <div className="mt-7 flex items-center gap-3">
            <Sprout className="h-10 w-10 text-[#4f9d5a]" strokeWidth={1.75} aria-hidden />
            <div>
              <p className="font-heading text-[28px] font-bold leading-tight">{name}</p>
              <p className="text-lg text-muted">{domain}</p>
            </div>
          </div>
          <label htmlFor="prompt" className="sr-only">Perintah untuk AI</label>
          <input
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={300}
            className="mt-7 h-[82px] w-full rounded-2xl border border-[#d0d5dd] bg-white px-6 text-[19px] outline-none focus:border-brand"
          />
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <button
              onClick={start}
              disabled={starting}
              className="inline-flex h-[60px] items-center gap-3 rounded-xl bg-brand px-8 text-[19px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              <Play className="h-5 w-5 fill-white" aria-hidden />
              {starting ? "Memulai…" : "Mulai pemindaian"}
            </button>
            <span className="text-lg text-muted">6 situs simulasi</span>
          </div>
          {error && <div className="mt-4"><Notice kind="error">{error}</Notice></div>}
        </div>
        <Radar className="mx-auto w-full max-w-[400px]" />
      </section>

      <section className="rounded-[32px] border border-line bg-white p-8 sm:p-10">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-heading text-[32px] font-bold">Hasil demo terakhir</h2>
          {run && (
            <Link href={`/hasil/${run.id}`} className="inline-flex items-center gap-2 text-[18px] font-semibold text-brand hover:underline">
              Lihat semua <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          )}
        </div>
        {preview.length === 0 ? (
          <p className="border-t border-line py-8 text-lg text-muted">Belum ada hasil. Tekan “Mulai pemindaian” untuk memulai demo.</p>
        ) : (
          preview.map((f) => <FindingRow key={f.id} f={f} variant="pill" />)
        )}
        <p className="mt-2 flex items-center gap-3 border-t border-line pt-6 text-[17px] text-muted">
          <ShieldCheck className="h-6 w-6" aria-hidden />
          Laporan simulasi memerlukan persetujuan Anda.
        </p>
      </section>

      <p className="text-center">
        <button onClick={resetDemo} className="text-sm text-muted underline hover:text-brand">Atur ulang demo</button>
      </p>
    </div>
  );
}
