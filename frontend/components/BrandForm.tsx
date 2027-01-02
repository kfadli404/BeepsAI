"use client";

import { FormEvent, useState } from "react";
import { Btn, Card, Field, Input, Notice } from "./kit";
import { cleanHost, isDomain, splitList } from "@/lib/domain";
import type { Brand, BrandInput } from "@/lib/store";

const MAX_LOGO = 250 * 1024;

function readFile(f: File): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(new Error("Gagal membaca file"));
    r.readAsDataURL(f);
  });
}

export default function BrandForm({
  title, initial, prefillOfficial, submitLabel, cancelLabel, onSubmit, onCancel,
}: {
  title: string;
  initial?: Brand;
  prefillOfficial?: string;
  submitLabel: string;
  cancelLabel: string;
  onSubmit: (b: BrandInput) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [official, setOfficial] = useState(initial?.official ?? prefillOfficial ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [partners, setPartners] = useState(initial?.partners.join(", ") ?? "");
  const [keywords, setKeywords] = useState(initial?.keywords.join(", ") ?? "");
  const [logo, setLogo] = useState<string | undefined>(initial?.logo);
  const [err, setErr] = useState("");

  async function pickLogo(f: File | undefined) {
    if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) return setErr("Logo harus berformat JPG atau PNG.");
    if (f.size > MAX_LOGO) return setErr("Ukuran logo maksimal 250 KB.");
    setErr("");
    setLogo(await readFile(f));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const off = cleanHost(official);
    if (!name.trim()) return setErr("Nama merek wajib diisi.");
    if (!isDomain(off)) return setErr("Situs resmi harus berupa domain, misalnya ronastudio.id.");
    const p = price.trim() === "" ? 0 : Number(price.replace(/[.\s]/g, ""));
    if (!Number.isFinite(p) || p < 0) return setErr("Harga acuan harus berupa angka.");
    const ps = Array.from(new Set(splitList(partners).map(cleanHost))).filter((x) => x !== off);
    const bad = ps.find((x) => !isDomain(x));
    if (bad) return setErr(`Domain mitra tidak valid: ${bad}`);
    setErr("");
    onSubmit({
      name: name.trim(), official: off, price: p, logo, partners: ps,
      keywords: Array.from(new Set(splitList(keywords).map((k) => k.toLowerCase()))),
    });
  }

  return (
    <div className="mx-auto max-w-[620px]">
    <div className="mb-4 sm:hidden">
      <h1 className="font-heading text-[28px] font-bold">{title}</h1>
      <p className="mt-1 text-[14px] text-muted">Isi identitas merek dan daftar mitra sebagai acuan pemeriksaan.</p>
    </div>
    <Card>
      <h1 className="hidden font-heading text-[30px] font-bold sm:block">{title}</h1>
      <p className="mt-2 hidden text-[14px] text-muted sm:block">Isi identitas merek dan daftar mitra sebagai acuan pemeriksaan.</p>
      <form onSubmit={submit} className="space-y-4 sm:mt-6 sm:space-y-5" noValidate>
        <Field label="Nama merek"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rona Studio" /></Field>
        <Field label="Situs resmi"><Input value={official} onChange={(e) => setOfficial(e.target.value)} placeholder="ronastudio.id" /></Field>
        <Field label="Harga acuan (Rp)"><Input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="150000" /></Field>
        <Field label="Logo (opsional, JPG atau PNG hingga 250 KB)">
          <div className="flex items-center gap-3">
            {logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="Logo merek" className="h-10 w-10 rounded-lg border border-line object-contain" />}
            <input type="file" accept="image/png,image/jpeg" onChange={(e) => pickLogo(e.target.files?.[0])}
              className="w-full rounded-[10px] border border-edge bg-white px-3 py-2 text-[14px] file:mr-3 file:rounded-lg file:border-0 file:bg-chip file:px-3 file:py-1.5 file:text-[13px] file:font-semibold" />
            {logo && <button type="button" onClick={() => setLogo(undefined)} className="text-[13px] font-semibold text-brand">Hapus</button>}
          </div>
        </Field>
        <Field label="Domain mitra resmi, pisahkan dengan koma"><Input value={partners} onChange={(e) => setPartners(e.target.value)} placeholder="tokorona.id" /></Field>
        <Field label="Kata kunci, pisahkan dengan koma"><Input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="promo, diskon" /></Field>
        {err && <Notice>{err}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Btn variant="primary" type="submit" className="sm:flex-1">{submitLabel}</Btn>
          <Btn onClick={onCancel} className="sm:min-w-[120px]">{cancelLabel}</Btn>
        </div>
      </form>
    </Card>
    </div>
  );
}
