"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppHeader, BottomNav } from "@/components/Headers";
import { Loading } from "@/components/kit";
import { getData, getUser, leaving, useDB } from "@/lib/store";

/** Ruang kerja: wajib masuk dan wajib punya minimal satu merek. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const db = useDB();
  const router = useRouter();
  const user = db ? getUser(db) : null;
  const hasBrand = db ? (getData(db)?.brands.length ?? 0) > 0 : false;

  useEffect(() => {
    if (!db) return;
    if (!user) { if (!leaving.on) router.replace("/masuk"); }
    else if (!hasBrand) router.replace("/siapkan-merek");
  }, [db, user, hasBrand, router]);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-5 sm:px-8 sm:pb-16 sm:pt-6 print:max-w-none print:p-0">
        {!db || !user || !hasBrand ? <Loading /> : children}
      </main>
      <BottomNav />
    </>
  );
}
