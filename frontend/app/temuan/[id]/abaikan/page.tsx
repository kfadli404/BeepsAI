"use client";

import { useParams } from "next/navigation";
import Confirm from "@/components/Confirm";
import { api } from "@/lib/api";

export default function Abaikan() {
  const { id } = useParams<{ id: string }>();
  return (
    <Confirm
      id={id}
      title="Abaikan temuan?"
      cardTitle="Abaikan"
      icon="shield"
      panelTitle="Tutup kasus ini"
      confirmLabel="Ya, abaikan"
      rows={(f) => [
        { icon: "globe", title: "Situs terpilih", sub: f.host },
        { icon: "tag", title: "Status temuan", sub: "Temuan keluar dari antrean" },
        { icon: "shield", title: "Dampak keputusan", sub: "Tanpa laporan atau perubahan mitra", tone: "red" },
      ]}
      action={async (f) => {
        await api(`/api/findings/${f.id}/decision`, { method: "POST", body: JSON.stringify({ action: "DISMISS" }) });
        return `/temuan/${f.id}`;
      }}
    />
  );
}
