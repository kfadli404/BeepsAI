"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import Radar from "@/components/Radar";
import { Actions, Btn, Notice, PageHead, Panel, TwoCol } from "@/components/ui";
import { API_BASE, api, friendly, type Finding, type Run, type TraceEvent } from "@/lib/api";

const TITLES = ["Membaca profil merek", "Memeriksa enam situs", "Membandingkan identitas", "Menghitung risiko"];
type StepState = { state: "pending" | "active" | "done"; detail: string | null };
const EMPTY: StepState[] = TITLES.map(() => ({ state: "pending", detail: null }));

export default function ScanPage() {
  const { runId } = useParams<{ runId: string }>();
  const [run, setRun] = useState<Run | null>(null);
  const [steps, setSteps] = useState<StepState[]>(EMPTY);
  const [progress, setProgress] = useState({ done: 0, total: 6 });
  const [finished, setFinished] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const started = useRef<number>(Date.now());

  useEffect(() => {
    let es: EventSource | null = null;
    let alive = true;

    const loadFinal = async () => {
      const r = await api<{ run: Run; findings: Finding[] }>(`/api/runs/${runId}`);
      if (!alive) return;
      setRun(r.run);
      if (r.run.summary) {
        setSteps(r.run.summary.steps.map((s) => ({ state: "done", detail: s.detail })));
        setProgress({ done: r.run.summary.total_sites, total: r.run.summary.total_sites });
      }
      if (r.run.status === "FAILED") setFailed("Pemindaian gagal. Coba jalankan ulang.");
      setFinished(r.run.status !== "RUNNING");
    };

    (async () => {
      try {
        const r = await api<{ run: Run }>(`/api/runs/${runId}`);
        if (!alive) return;
        setRun(r.run);
        if (r.run.status !== "RUNNING") return void (await loadFinal());

        es = new EventSource(`${API_BASE}/api/agent/runs/${runId}/stream`);
        const parse = (e: MessageEvent): TraceEvent => JSON.parse(e.data);
        es.addEventListener("step", (e) => {
          const d = parse(e as MessageEvent);
          if (!d.step) return;
          setSteps((prev) => prev.map((s, i) => (i === d.step! - 1 ? { state: d.state ?? "active", detail: d.detail ?? s.detail } : s)));
        });
        es.addEventListener("progress", (e) => {
          const d = parse(e as MessageEvent);
          setProgress({ done: d.done ?? 0, total: d.total ?? 6 });
        });
        es.addEventListener("failed", (e) => setFailed(parse(e as MessageEvent).message ?? "Pemindaian gagal."));
        es.addEventListener("done", async () => {
          es?.close();
          await loadFinal();
        });
        es.onerror = () => {
          // Koneksi putus: jika run sudah selesai, ambil hasil akhirnya.
          es?.close();
          loadFinal().catch(() => {});
        };
      } catch (e) {
        if (alive) setLoadError(friendly(e));
      }
    })();

    return () => {
      alive = false;
      es?.close();
    };
  }, [runId]);

  const running = !!run && !finished && !failed;
  const seconds = run?.summary ? (run.summary.duration_ms / 1000).toFixed(1).replace(".", ",") : null;
  const num = run?.run_number != null ? `#${String(run.run_number).padStart(3, "0")}` : "";

  return (
    <>
      <PageHead back={{ href: "/", label: "Beranda" }} title="Proses AI" subtitle={`Pemindaian ${num} / Glowra Botanica`} />
      {loadError && <Notice kind="error">{loadError}</Notice>}
      <TwoCol>
        <section className="flex min-h-[440px] flex-col rounded-[28px] bg-brand-tint p-6 sm:p-9">
          <p className="text-[14px] font-bold uppercase tracking-wide text-brand">Pemindaian</p>
          <h2 className="mt-5 font-heading text-[40px] font-bold leading-tight sm:text-[44px]">
            {progress.done} dari {progress.total} situs
          </h2>
          <p className="mt-2 text-xl text-brand">
            {failed ? "Gagal" : finished && seconds ? `Selesai dalam ${seconds} detik` : "Sedang berjalan…"}
          </p>
          <div className="mt-auto flex justify-center pt-8">
            <Radar spinning={running} className="w-full max-w-[320px]" />
          </div>
        </section>

        <Panel title="Aktivitas agen AI">
          <div>
            {TITLES.map((title, i) => {
              const s = steps[i];
              const last = i === TITLES.length - 1 && s.state === "done";
              return (
                <div key={title} className="flex items-center gap-4 border-t border-line py-5">
                  <span className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl ${last ? "bg-brand-pill text-brand" : "bg-chip text-[#475467]"}`}>
                    {s.state === "done" ? <CheckCircle2 className="h-[22px] w-[22px]" /> : s.state === "active" ? <Loader2 className="h-[22px] w-[22px] animate-spin" /> : <Circle className="h-[22px] w-[22px] opacity-40" />}
                  </span>
                  <div>
                    <p className={`font-heading text-[20px] font-semibold ${s.state === "pending" ? "text-muted" : ""}`}>{title}</p>
                    {s.detail && <p className={`text-[17px] ${last ? "text-brand" : "text-muted"}`}>{s.detail}</p>}
                  </div>
                </div>
              );
            })}
          </div>
          {failed && <Notice kind="error">{failed}</Notice>}
          <Actions>
            <Btn href={`/hasil/${runId}`} disabled={!finished || !!failed}>Lihat hasil deteksi</Btn>
          </Actions>
        </Panel>
      </TwoCol>
    </>
  );
}
