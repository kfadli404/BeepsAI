"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Btn, Card, Field, Input, Notice, PageTitle, Textarea } from "@/components/kit";
import { BrandSwitcher } from "@/components/Toolbar";
import { RUN_KEY, cleanHost, splitList } from "@/lib/domain";
import { useWS } from "@/lib/store";

export default function AdvancedSearch() {
  const ws = useWS();
  const router = useRouter();
  const [list, setList] = useState("");
  const [kw, setKw] = useState("");
  const [err, setErr] = useState("");
  if (!ws) return null;
  const { brand } = ws;

  function submit(e: FormEvent) {
    e.preventDefault();
    const domains = Array.from(new Set(splitList(list).map(cleanHost).filter(Boolean)));
    if (domains.length === 0) return setErr("Tempel minimal satu domain atau tautan.");
    if (domains.length > 100) return setErr(`Maksimal 100 domain per pemeriksaan. Kamu memasukkan ${domains.length}.`);
    setErr("");
    sessionStorage.setItem(RUN_KEY, JSON.stringify({ brandId: brand.id, domains, keywords: splitList(kw) }));
    router.push("/proses");
  }

  return (
    <div>
      <div className="mb-4 sm:hidden"><BrandSwitcher /></div>
      <PageTitle title="Advanced Search" sub="Bandingkan satu hingga 100 domain dengan situs resmi dan daftar mitra." right={<BrandSwitcher />} />
      <Card>
        <h2 className="font-heading text-[22px] font-bold">{brand.name}</h2>
        <p className="mt-2 text-[14px] text-muted">Acuan resmi · {brand.official}</p>
        <form onSubmit={submit} className="mt-5 space-y-4 sm:mt-6 sm:space-y-5" noValidate>
          <Field label="Daftar tautan atau domain">
            <Textarea rows={7} value={list} onChange={(e) => setList(e.target.value)} placeholder={"ronastudio-promo.id\nronastudio.id\ntokorona.id"} />
          </Field>
          <Field label="Filter kata kunci (opsional)" hint="Kosongkan untuk memeriksa semua domain. Alamat yang sama dihitung sekali.">
            <Input value={kw} onChange={(e) => setKw(e.target.value)} placeholder={brand.keywords.join(", ") || "promo, diskon"} />
          </Field>
          {err && <Notice>{err}</Notice>}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <Btn variant="primary" type="submit" className="col-span-2">Mulai pemeriksaan</Btn>
            <Btn href="/tinjauan">Buka tinjauan</Btn>
            <Btn href="/riwayat">Semua riwayat</Btn>
          </div>
        </form>
      </Card>
    </div>
  );
}
