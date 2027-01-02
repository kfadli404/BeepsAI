"use client";

import { useParams, useRouter } from "next/navigation";
import BrandForm from "@/components/BrandForm";
import { Toolbar } from "@/components/Toolbar";
import { Btn, EmptyCard } from "@/components/kit";
import { updateBrand, useWS } from "@/lib/store";

export default function EditMerek() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const ws = useWS();
  if (!ws) return null;
  const b = ws.d.brands.find((x) => x.id === id);
  if (!b) return <EmptyCard title="Merek tidak ditemukan." action={<Btn href="/merek">Kembali</Btn>} />;
  return (
    <>
      <div className="sm:hidden"><Toolbar /></div>
      <BrandForm title="Edit merek" initial={b} submitLabel="Simpan perubahan" cancelLabel="Batal"
        onSubmit={(input) => { updateBrand(b.id, input); router.push("/merek"); }} onCancel={() => router.push("/merek")} />
    </>
  );
}
