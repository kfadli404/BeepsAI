"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import BrandForm from "@/components/BrandForm";
import { Loading } from "@/components/kit";
import { addBrand, applyPending, getUser, logout, useDB } from "@/lib/store";

export default function SiapkanMerek() {
  const db = useDB();
  const router = useRouter();
  const user = db ? getUser(db) : null;
  useEffect(() => {
    if (db && !user) router.replace("/masuk");
  }, [db, user, router]);
  if (!db || !user) return <Loading />;

  return (
    <BrandForm
      title="Siapkan merek"
      prefillOfficial={db.pending?.official}
      submitLabel="Simpan merek"
      cancelLabel="Keluar"
      onSubmit={(b) => {
        addBrand(b);
        applyPending();
        router.replace("/beranda");
      }}
      onCancel={() => {
        logout();
        router.replace("/");
      }}
    />
  );
}
