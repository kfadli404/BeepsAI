"use client";

import { useParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import FindingRow from "@/components/FindingRow";
import { LoadState, PageHead } from "@/components/ui";
import type { Finding, Run } from "@/lib/api";
import { sortFindings } from "@/lib/finding";
import { useApi } from "@/lib/useApi";

export default function Hasil() {
  const { runId } = useParams<{ runId: string }>();
  const { data, error, loading } = useApi<{ run: Run | null; findings: Finding[] }>(runId === "latest" ? "/api/runs/latest" : `/api/runs/${runId}`);
  const findings = sortFindings(data?.findings ?? []);
  const awaiting = findings.filter((f) => f.status === "AWAITING_HITL").length;
  const dead = findings.filter((f) => f.status === "UNREACHABLE").length;
  const rid = data?.run?.id ?? runId;

  return (
    <>
      <PageHead back={{ href: "/", label: "Beranda" }} title="Hasil deteksi" subtitle={data ? `${findings.length} situs · ${awaiting} perlu ditinjau · ${dead} gagal diakses` : undefined} />
      <LoadState loading={loading} error={error}>
        <section className="rounded-[28px] border border-line bg-white p-8 sm:p-10">
          <h2 className="mb-5 font-heading text-[26px] font-bold">Pilih situs untuk melihat detail</h2>
          {findings.length === 0 && <p className="border-t border-line py-8 text-lg text-muted">Belum ada hasil pemindaian.</p>}
          {findings.map((f) => <FindingRow key={f.id} f={f} />)}
          <Link href={`/scan/${rid}`} className="mt-6 flex h-[58px] w-full max-w-[300px] items-center justify-between rounded-xl border border-[#d0d5dd] px-5 text-[17px] font-semibold hover:bg-chip">
            Lihat proses AI <ChevronRight className="h-5 w-5" aria-hidden />
          </Link>
        </section>
      </LoadState>
    </>
  );
}
