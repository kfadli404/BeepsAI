"use client";

import { useRouter } from "next/navigation";
import BrandForm from "@/components/BrandForm";
import { Toolbar } from "@/components/Toolbar";
import { addBrand } from "@/lib/store";

export default function TambahMerek() {
  const router = useRouter();
  return (
    <>
      <div className="sm:hidden"><Toolbar /></div>
      <BrandForm title="Siapkan merek" submitLabel="Simpan merek" cancelLabel="Batal"
        onSubmit={(b) => { addBrand(b); router.push("/beranda"); }} onCancel={() => router.push("/merek")} />
    </>
  );
}
