"use client";

import { FormEvent, useState } from "react";
import { Btn, Card, Field, Input, Notice, PageTitle } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { cleanHost, isDomain, rupiah } from "@/lib/domain";
import { addPartner, removePartner, setActiveBrand, useWS } from "@/lib/store";

export default function Merek() {
  const ws = useWS();
  const [host, setHost] = useState("");
  const [err, setErr] = useState("");
  if (!ws) return null;
  const { d, brand } = ws;

  function add(e: FormEvent) {
    e.preventDefault();
    const h = cleanHost(host);
    if (!isDomain(h)) return setErr("Tulis domain mitra yang benar, misalnya tokorona.id.");
    if (h === brand.official) return setErr("Itu sudah domain resmi merek ini.");
    if (brand.partners.includes(h)) return setErr("Domain ini sudah ada di daftar mitra.");
    setErr("");
    addPartner(brand.id, h);
    setHost("");
  }

  return (
    <div>
      <Toolbar />
      <PageTitle title="Merek saya" sub={`${d.brands.length} merek terdaftar`} right={<Btn variant="primary" href="/merek/baru">+ Tambah merek</Btn>} />
      <Card className="!p-4 sm:!p-6">
        <h2 className="font-heading text-[20px] font-bold">Daftar merek</h2>
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {d.brands.map((b) => (
            <li key={b.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-[15px] font-bold">{b.name}</p><p className="text-[12px] text-muted">{b.official}</p></div>
              <Btn onClick={() => setActiveBrand(b.id)} disabled={b.id === brand.id}
                variant={b.id === brand.id ? "outline" : "primary"}
                className={b.id === brand.id ? "" : "sm:border sm:border-edge sm:bg-white sm:text-ink sm:hover:bg-chip"}>
                {b.id === brand.id ? "Sedang dibuka" : "Buka merek"}
              </Btn>
            </li>
          ))}
        </ul>
        <div className="sm:hidden"><Btn href="/merek/baru" full>+ Tambah merek</Btn></div>
      </Card>
      <Card className="mt-4 !p-4 sm:mt-5 sm:!p-6">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {brand.logo && <img src={brand.logo} alt="" className="h-10 w-10 rounded-lg border border-line object-contain" />}
            <h2 className="font-heading text-[22px] font-bold">{brand.name}</h2>
          </div>
          <Btn href={`/merek/${brand.id}/edit`} className="max-sm:order-last">Edit merek</Btn>
        </div>
        <p className="mt-3 text-[14px] text-muted sm:mt-4">
          Harga acuan {rupiah(brand.price)}<span className="hidden sm:inline"> · </span><br className="sm:hidden" />Kata kunci {brand.keywords.length ? brand.keywords.join(", ") : "-"}
        </p>
        <h3 className="mt-5 border-t border-line pt-4 font-heading text-[18px] font-bold sm:mt-6 sm:pt-5">Mitra resmi</h3>
        {brand.partners.length === 0 && <p className="mt-3 text-[14px] text-muted">Belum ada mitra.</p>}
        <ul className="mt-3">
          {brand.partners.map((p) => (
            <li key={p} className="flex flex-col gap-2 py-2 text-[14px] sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="break-all">{p}</span>
              <Btn onClick={() => removePartner(brand.id, p)} className="max-sm:w-full">Hapus</Btn>
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="mt-5" noValidate>
          <Field label="Domain mitra baru">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Masukkan domain" />
              <Btn variant="primary" type="submit" className="shrink-0 max-sm:w-full">Tambah mitra</Btn>
            </div>
          </Field>
          {err && <div className="mt-3"><Notice>{err}</Notice></div>}
        </form>
      </Card>
    </div>
  );
}
