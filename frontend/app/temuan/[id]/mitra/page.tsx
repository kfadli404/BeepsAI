"use client";

import { useParams } from "next/navigation";
import Confirm from "@/components/Confirm";
import { api } from "@/lib/api";

export default function Mitra() {
  const { id } = useParams<{ id: string }>();
  return (
    <Confirm
      id={id}
      title="Tandai mitra resmi?"
      cardTitle="Mitra resmi"
      icon="shield"
      panelTitle="Konfirmasi identitas"
      confirmLabel="Konfirmasi mitra"
      rows={(f) => [
        { icon: "globe", title: "Situs terpilih", sub: f.host },
        { icon: "tag", title: "Daftar mitra", sub: "Situs akan ditambahkan ke profil" },
        { icon: "shield", title: "Dampak keputusan", sub: "Dikenali pada pemindaian berikutnya", tone: "red" },
      ]}
      action={async (f) => {
        await api(`/api/findings/${f.id}/decision`, { method: "POST", body: JSON.stringify({ action: "MARK_PARTNER" }) });
        return "/merek";
      }}
    />
  );
}
