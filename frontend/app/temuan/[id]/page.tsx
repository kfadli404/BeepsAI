"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Actions, Btn, Gauge, Illustration, LoadState, Notice, PageHead, Panel, Row, StatusCard, TwoCol } from "@/components/ui";
import { api, friendly, type Brand, type Finding, type Run } from "@/lib/api";
import { prettyHost, riskLabel, riskTone, rupiah } from "@/lib/finding";
import { useApi } from "@/lib/useApi";

type Detail = { finding: Finding; run: Run | null; brand: Brand | null };

export default function Temuan() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, loading } = useApi<Detail>(`/api/findings/${id}`);
  const f = data?.finding;
  const brand = data?.brand;
  const backResults = { href: `/hasil/${f?.run_id ?? "latest"}`, label: "Hasil deteksi" };
  const priceRange = brand ? `${rupiah(brand.price_min)}–${brand.price_max.toLocaleString("id-ID")}` : "";

  // Laporan sudah terkirim -> tampilkan di Kotak masuk.
  useEffect(() => {
    if (f?.status === "APPROVED_TAKEDOWN") router.replace("/kotak-masuk");
  }, [f?.status, router]);

  return (
    <LoadState loading={loading} error={error}>
      {f && brand && <Body f={f} id={id} brand={brand} back={backResults} priceRange={priceRange} />}
    </LoadState>
  );
}

function Body({ f, id, brand, back, priceRange }: { f: Finding; id: string; brand: Brand; back: { href: string; label: string }; priceRange: string }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ---- Perlu keputusan manusia: "Tinjau temuan" ----
  if (f.status === "AWAITING_HITL") {
    const tone = riskTone(f.risk_score);
    return (
      <>
        <PageHead back={back} title="Tinjau temuan" subtitle={f.host} />
        <TwoCol>
          <StatusCard tone={tone === "amber" ? "amber" : "red"} eyebrow="Skor risiko" title={`${f.risk_score} / 100`} sub={riskLabel(f.risk_score)}>
            <Gauge score={f.risk_score ?? 0} tone={tone} />
          </StatusCard>
          <Panel title="Perbandingan bukti">
            <div>
              <Row icon="globe" title={`Resmi · ${brand.official_domain}`} sub={`${priceRange} · ${brand.name}`} />
              <Row icon="tag" title="Situs yang diperiksa" sub={f.details?.offer ?? f.host} />
              <Row icon="shield" title="Temuan AI" sub={f.reasons?.[0] ?? "—"} tone="red" />
            </div>
            <Actions>
              <Btn href={`/temuan/${id}/laporkan`}>Laporkan situs</Btn>
              <Btn variant="outline" href={`/temuan/${id}/mitra`}>Tandai mitra resmi</Btn>
              <Btn variant="outline" href={`/temuan/${id}/abaikan`}>Abaikan</Btn>
            </Actions>
          </Panel>
        </TwoCol>
      </>
    );
  }

  // ---- Mitra terverifikasi / situs resmi ----
  if (f.status === "WHITELISTED_AUTO" || f.status === "MARKED_PARTNER" || f.status === "OFFICIAL" || f.status === "SAFE") {
    const official = f.status === "OFFICIAL";
    return (
      <>
        <PageHead back={back} title={official ? "Situs resmi" : "Mitra terverifikasi"} subtitle={f.host} />
        <TwoCol>
          <StatusCard tone="green" eyebrow="Identitas" title="Terverifikasi" sub="Sesuai dengan profil merek">
            <Illustration tone="green" icon="check" />
          </StatusCard>
          <Panel title="Hasil pencocokan">
            <div>
              <Row icon="globe" title={brand.name} sub={brand.official_domain} />
              {official ? (
                <Row icon="tag" title="Situs acuan" sub="Digunakan untuk pembanding" />
              ) : (
                <Row icon="tag" title={prettyHost(f.host)} sub="Terdaftar dalam daftar mitra" />
              )}
              <Row icon="shield" title="Tidak perlu tindakan" sub="Tidak ada laporan yang dikirim" tone="green" />
            </div>
            <Actions>
              <Btn href="/merek">Buka profil merek</Btn>
              <Btn variant="outline" href={back.href}>Kembali ke hasil</Btn>
            </Actions>
          </Panel>
        </TwoCol>
      </>
    );
  }

  // ---- Tidak dapat diakses ----
  if (f.status === "UNREACHABLE") {
    return <Unreachable f={f} back={back} err={err} busy={busy} setErr={setErr} setBusy={setBusy} />;
  }

  // ---- Diabaikan ----
  return (
    <>
      <PageHead back={back} title="Temuan diabaikan" subtitle={f.host} />
      <TwoCol>
        <StatusCard tone="red" eyebrow="Keputusan" title="Diabaikan" sub="Kasus ditutup">
          <Illustration tone="red" icon="shield" />
        </StatusCard>
        <Panel title="Ringkasan keputusan">
          <div>
            <Row icon="globe" title="Situs terpilih" sub={f.host} />
            <Row icon="tag" title="Tidak ada pengiriman" sub="Laporan tidak dibuat" />
            <Row icon="shield" title="Profil tetap sama" sub="Situs tidak ditandai sebagai mitra" tone="red" />
          </div>
          <Actions>
            <Btn href={back.href}>Kembali ke hasil</Btn>
            <Btn variant="outline" href="/">Beranda</Btn>
          </Actions>
        </Panel>
      </TwoCol>
    </>
  );
}

function Unreachable({ f, back, err, busy, setErr, setBusy }: { f: Finding; back: { href: string; label: string }; err: string | null; busy: boolean; setErr: (s: string | null) => void; setBusy: (b: boolean) => void }) {
  const router = useRouter();
  const run = useApi<{ findings: Finding[] }>(`/api/runs/${f.run_id}`);
  const others = (run.data?.findings ?? []).filter((x) => x.status !== "UNREACHABLE").length;
  const words = ["Nol", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam"];

  async function again() {
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ run_id: string }>("/api/agent/runs", { method: "POST", body: JSON.stringify({}) });
      router.push(`/scan/${r.run_id}`);
    } catch (e) {
      setErr(friendly(e));
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead back={back} title="Tidak dapat diakses" subtitle={f.host} />
      <TwoCol>
        <StatusCard tone="amber" eyebrow="Status server" title={`HTTP ${f.details?.http_status ?? "—"}`} sub="Layanan tidak tersedia">
          <Illustration tone="amber" icon="clock" />
        </StatusCard>
        <Panel title="Pemeriksaan tertunda">
          <div>
            <Row icon="globe" title="Server tidak merespons" sub="Konten situs belum dapat diperiksa" />
            <Row icon="tag" title="Skor belum tersedia" sub="Status risiko belum bisa ditentukan" />
            <Row icon="shield" title="Proses lain tetap berjalan" sub={`${words[others] ?? others} situs lain berhasil diperiksa`} tone="amber" />
          </div>
          {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}
          <Actions>
            <Btn onClick={again} disabled={busy}>{busy ? "Memulai…" : "Ulangi simulasi"}</Btn>
            <Btn variant="outline" href={back.href}>Kembali ke hasil</Btn>
          </Actions>
        </Panel>
      </TwoCol>
    </>
  );
}
