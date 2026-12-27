"use client";

import { Actions, Btn, Illustration, LoadState, PageHead, Panel, Row, StatusCard, TwoCol } from "@/components/ui";
import type { Brand, Partner } from "@/lib/api";
import { prettyHost, rupiah } from "@/lib/finding";
import { useApi } from "@/lib/useApi";

export default function Merek() {
  const { data, error, loading } = useApi<{ brand: Brand; partners: Partner[]; official_host: string }>("/api/brand");
  const b = data?.brand;
  const partners = data?.partners ?? [];
  const added = partners.filter((p) => p.note === "Ditandai manusia");
  const back = added.length > 0 ? { href: "/hasil/latest", label: "Hasil deteksi" } : { href: "/", label: "Beranda" };

  return (
    <>
      <PageHead back={back} title="Profil merek" subtitle={b ? `${b.name} / Mode demo` : undefined} />
      <LoadState loading={loading} error={error}>
        {b && (
          <TwoCol>
            <StatusCard tone="green" eyebrow="Profil merek" title={`${partners.length} mitra`} sub="Daftar mitra resmi">
              <Illustration tone="green" icon="check" />
            </StatusCard>
            <Panel title={b.name}>
              <div>
                <Row icon="globe" title="Domain resmi" sub={b.official_domain} />
                <Row icon="tag" title="Harga normal" sub={`${rupiah(b.price_min)}–${b.price_max.toLocaleString("id-ID")}`} />
                {partners.filter((p) => p.note !== "Ditandai manusia").map((p) => (
                  <Row key={p.host} icon="shieldPlain" title={prettyHost(p.host)} sub={p.host} />
                ))}
                {added.map((p) => (
                  <Row key={p.host} icon="check" title="Mitra baru ditambahkan" sub={p.host} tone="green" />
                ))}
              </div>
              <Actions>
                <Btn href="/">Kembali ke beranda</Btn>
              </Actions>
            </Panel>
          </TwoCol>
        )}
      </LoadState>
    </>
  );
}
