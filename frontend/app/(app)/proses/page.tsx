"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Radar from "@/components/Radar";
import { Btn, Notice } from "@/components/kit";
import { friendly } from "@/lib/api";
import { RUN_KEY, scanBulk } from "@/lib/domain";
import { recordScan, useWS } from "@/lib/store";

export default function Proses() {
  const ws = useWS();
  const router = useRouter();
  const started = useRef(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!ws || started.current) return;
    started.current = true;
    const raw = sessionStorage.getItem(RUN_KEY);
    if (!raw) return router.replace("/advanced-search");
    const run = JSON.parse(raw) as { brandId: string; domains: string[]; keywords: string[] };
    const brand = ws.d.brands.find((b) => b.id === run.brandId) ?? ws.brand;
    const wait = new Promise((r) => setTimeout(r, 1600));
    Promise.all([scanBulk(brand.official, run.domains, brand.partners, run.keywords), wait])
      .then(([res]) => {
        recordScan(brand.id, "Advanced Search", res.items);
        sessionStorage.removeItem(RUN_KEY);
        router.replace("/riwayat");
      })
      .catch((e) => setErr(friendly(e)));
  }, [ws, router]);

  return (
    <div className="flex flex-col items-center pt-8 text-center">
      <Radar spinning className="w-full max-w-[300px]" />
      <h1 className="mt-6 font-heading text-[28px] font-bold">Menyiapkan temuan</h1>
      <p className="mt-2 text-[14px] text-muted">Pemeriksaan · {ws?.brand.name}</p>
      {err && (
        <div className="mt-6 w-full max-w-[460px] space-y-3 text-left">
          <Notice>{err}</Notice>
          <Btn href="/advanced-search">Kembali</Btn>
        </div>
      )}
    </div>
  );
}
