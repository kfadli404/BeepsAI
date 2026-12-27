"use client";

import FindingRow from "@/components/FindingRow";
import { LoadState, PageHead } from "@/components/ui";
import type { Finding, Run } from "@/lib/api";
import { useApi } from "@/lib/useApi";

export default function Tinjauan() {
  const { data, error, loading } = useApi<{ run: Run | null; findings: Finding[] }>("/api/queue");
  const items = data?.findings ?? [];
  return (
    <>
      <PageHead back={{ href: "/", label: "Beranda" }} title="Tinjauan" subtitle={`${items.length} temuan menunggu keputusan`} />
      <LoadState loading={loading} error={error}>
        <section className="rounded-[28px] border border-line bg-white p-8 sm:p-10">
          <h2 className="mb-5 font-heading text-[26px] font-bold">Butuh persetujuan Anda</h2>
          {items.length === 0 && <p className="border-t border-line py-8 text-lg text-muted">Tidak ada temuan yang menunggu. Jalankan pemindaian dari Beranda.</p>}
          {items.map((f) => <FindingRow key={f.id} f={f} />)}
        </section>
      </LoadState>
    </>
  );
}
