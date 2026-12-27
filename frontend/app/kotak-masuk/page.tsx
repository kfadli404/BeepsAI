"use client";

import { Actions, Btn, Illustration, LoadState, PageHead, Panel, Row, StatusCard, TwoCol } from "@/components/ui";
import type { Report } from "@/lib/api";
import { prettyHost } from "@/lib/finding";
import { useApi } from "@/lib/useApi";

export default function KotakMasuk() {
  const { data, error, loading } = useApi<{ reports: Report[]; pending: number; latest_run_id: string | null }>("/api/inbox");
  const reports = data?.reports ?? [];
  const has = reports.length > 0;
  const back = has && data?.latest_run_id ? { href: `/hasil/${data.latest_run_id}`, label: "Hasil deteksi" } : { href: "/", label: "Beranda" };

  return (
    <>
      <PageHead back={back} title="Kotak masuk" subtitle={has ? "Glowra Botanica / Mode demo" : "Riwayat pengiriman simulasi"} />
      <LoadState loading={loading} error={error}>
        <TwoCol>
          <StatusCard tone={has ? "green" : "red"} eyebrow="Laporan" title={`${reports.length} terkirim`} sub="Kotak masuk simulasi">
            <Illustration tone={has ? "green" : "red"} icon={has ? "check" : "mail"} />
          </StatusCard>
          {has ? (
            <Panel title="Laporan diterima">
              <div>
                {reports.map((r) => (
                  <Row key={r.id} icon="globe" title={`Laporan ${r.payload.report_no}`} sub={r.payload.host} />
                ))}
                <Row icon="tag" title="Bukti terlampir" sub="Perbandingan situs dan skor risiko" />
                <Row icon="shield" title="Status laporan" sub="Tercatat di demo tanpa pemblokiran" tone="green" />
              </div>
              <Actions>
                <Btn href={back.href}>Kembali ke hasil</Btn>
                <Btn variant="outline" href="/">Beranda</Btn>
              </Actions>
            </Panel>
          ) : (
            <Panel title="Belum ada laporan">
              <div>
                <Row icon="globe" title="Butuh persetujuan Anda" sub="Tinjau temuan sebelum mengirim" />
                <Row icon="tag" title="Pengiriman simulasi" sub="Tidak ada pihak luar yang dihubungi" tone="red" />
              </div>
              <Actions>
                <Btn href="/tinjauan">Tinjau temuan</Btn>
              </Actions>
            </Panel>
          )}
        </TwoCol>
      </LoadState>
    </>
  );
}
