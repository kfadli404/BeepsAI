"use client";

import { useState } from "react";
import { API_BASE, api, TraceEvent } from "@/lib/api";

export default function Dashboard() {
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setEvents([]);
    setError(null);
    setRunning(true);
    try {
      const { run_id } = await api<{ run_id: string }>("/api/agent/runs", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const es = new EventSource(`${API_BASE}/api/agent/runs/${run_id}/stream`);
      const onEvent = (e: MessageEvent) => {
        const ev: TraceEvent = JSON.parse(e.data);
        if (ev.type === "done") {
          es.close();
          setRunning(false);
        } else {
          setEvents((prev) => [...prev, ev]);
        }
      };
      es.addEventListener("trace", onEvent);
      es.addEventListener("error", onEvent as EventListener);
      es.addEventListener("done", onEvent);
    } catch (e) {
      setError(String(e));
      setRunning(false);
    }
  }

  async function replay() {
    setError(null);
    try {
      const r = await api<{ trace: any[] }>("/api/agent/runs/latest/replay");
      setEvents(
        r.trace.map((t) => ({
          type: "trace",
          tool: t.tool_name,
          summary: JSON.stringify(t.output),
          status: t.status,
          ms: t.duration_ms,
        })),
      );
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button onClick={start} disabled={running} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
          {running ? "Berjalan..." : "Jalankan Patroli Demo"}
        </button>
        <button onClick={replay} className="rounded border px-4 py-2">
          Lihat Contoh Hasil Patroli
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ol className="space-y-1 rounded border bg-white p-3 font-mono text-sm">
        {events.length === 0 && <li className="text-slate-400">Belum ada jejak kerja.</li>}
        {events.map((e, i) => (
          <li key={i}>
            <b>{e.tool ?? e.type}</b> — {e.summary ?? e.message} {e.ms != null && <span className="text-slate-400">[{e.ms} ms]</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
