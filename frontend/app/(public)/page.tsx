"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import Radar from "@/components/Radar";
import { Btn, Card, Field, Input } from "@/components/kit";
import { getUser, useDB } from "@/lib/store";

const STEPS = [
  { t: "Pindai tautan", d: "Masukkan domain resmi dan tautan yang ingin diperiksa.", icon: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" },
  { t: "Tinjau perbedaan", d: "Bandingkan ejaan domain dan periksa daftar mitra di ruang kerja.", icon: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4" },
  { t: "Buat laporan", d: "Simpan temuan dan cetak laporan sebagai PDF.", icon: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" },
];

const FAQ = [
  { q: "Apa yang diperiksa Pindai Gratis?", a: "Nama domain, subdomain, dan kemiripan ejaan. Beeps AI tidak membuka situs atau memverifikasi pemiliknya." },
  { q: "Apa bedanya dengan Advanced Search?", a: "Setelah masuk, kamu bisa memeriksa hingga 100 domain dan menyaringnya dengan kata kunci tanpa biaya." },
  { q: "Di mana data saya disimpan?", a: "Akun dan riwayat disimpan di browser perangkat ini." },
  { q: "Apakah laporan dikirim otomatis?", a: "Tidak. Laporan disimpan di perangkat setelah konfirmasi." },
];

function StepIcon({ d }: { d: string }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center text-brand sm:h-12 sm:w-12 sm:rounded-xl sm:bg-brand-pill">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </span>
  );
}

export default function Landing() {
  const router = useRouter();
  const db = useDB();
  const signedIn = db ? !!getUser(db) : false;
  const [official, setOfficial] = useState("");
  const [target, setTarget] = useState("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<boolean[]>([false, false, false, false]);

  useEffect(() => {
    const sync = () => {
      const h = window.location.hash;
      if (h === "#faq") setOpen([true, true, true, true]);
      if (h) document.querySelector(h)?.scrollIntoView({ behavior: "smooth" });
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function scan(e: FormEvent) {
    e.preventDefault();
    if (!official.trim() || !target.trim()) return setErr("Isi domain resmi dan tautan yang ingin diperiksa.");
    setErr("");
    router.push(`/hasil-pindai?resmi=${encodeURIComponent(official.trim())}&target=${encodeURIComponent(target.trim())}`);
  }

  return (
    <div>
      <section className="grid items-center gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
        <div>
          <span className="inline-block rounded-full bg-brand-pill px-4 py-1.5 text-[13px] font-bold text-brand">Perlindungan merek digital</span>
          <h1 className="mt-5 font-heading text-[34px] font-bold leading-[1.08] tracking-tight sm:mt-6 sm:text-[60px] sm:leading-[1.05]">
            Lindungi merek dari <span className="text-brand">situs tiruan.</span>
          </h1>
          <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-muted sm:mt-6 sm:text-[17px]">
            Bandingkan tautan yang kamu terima dengan situs resmi merek. Periksa perbedaannya sebelum bertransaksi.
          </p>
          <form onSubmit={scan} className="mt-6 max-w-[660px] rounded-2xl border border-line bg-white p-4 sm:mt-8 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Domain resmi">
                <Input value={official} onChange={(e) => setOfficial(e.target.value)} placeholder="ronastudio.id" autoComplete="off" />
              </Field>
              <Field label="Tautan yang ingin diperiksa">
                <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="ronastudio-promo.id" autoComplete="off" />
              </Field>
            </div>
            {err && <p role="alert" className="mt-3 text-[13px] text-brand-dark">{err}</p>}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Btn variant="primary" type="submit" className="max-sm:w-full">Pindai Gratis</Btn>
              <Btn href={signedIn ? "/advanced-search" : "/masuk"} className="max-sm:w-full">Advanced Search</Btn>
            </div>
          </form>
          <p className="mt-4 text-[13px] text-muted sm:text-[14px]"><span className="sm:hidden">Tanpa akun untuk satu tautan. Masuk untuk memeriksa banyak domain sekaligus.</span><span className="hidden sm:inline">Pindai Gratis tanpa akun · Masuk untuk Advanced Search</span></p>
        </div>
        <div className="relative mx-auto w-full max-w-[520px]">
          <Radar className="w-full" />
          <div className="absolute right-0 top-[12%] flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 shadow-sm sm:-right-4 sm:gap-3 sm:px-4 sm:py-3">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-brand" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 4l9 16H3z" strokeLinejoin="round" /><path d="M12 10v4M12 17v.5" strokeLinecap="round" /></svg>
            <div><p className="text-[13px] font-bold sm:text-[14px]">Periksa domain</p><p className="hidden text-[13px] text-muted sm:block">Cek kemiripan nama</p></div>
          </div>
          <div className="absolute bottom-[24%] left-0 flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 shadow-sm sm:-left-6 sm:gap-3 sm:px-4 sm:py-3">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-success" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" strokeLinejoin="round" /><path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div><p className="text-[13px] font-bold sm:text-[14px]">Mitra resmi</p><p className="hidden text-[13px] text-muted sm:block">Cocokkan daftar mitra</p></div>
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="mt-14 scroll-mt-24 sm:mt-24">
        <h2 className="font-heading text-[26px] font-bold sm:text-[32px]">Cara kerja Beeps AI</h2>
        <div className="mt-5 grid gap-3 sm:mt-6 sm:gap-5 md:grid-cols-3">
          {STEPS.map((s) => (
            <Card key={s.t} className="!p-4 sm:!p-6">
              <div className="flex items-center gap-3 sm:block">
                <StepIcon d={s.icon} />
                <h3 className="font-heading text-[18px] font-bold sm:mt-5 sm:text-[22px]">{s.t}</h3>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-muted sm:text-[15px]">{s.d}</p>
            </Card>
          ))}
        </div>
      </section>

      <section id="faq" className="mt-12 scroll-mt-24 sm:mt-20">
        <h2 className="font-heading text-[26px] font-bold sm:text-[32px]">Pertanyaan umum</h2>
        <div className="mt-4 border-t border-line">
          {FAQ.map((f, i) => (
            <div key={f.q} className="border-b border-line">
              <button onClick={() => setOpen((o) => o.map((v, k) => (k === i ? !v : v)))} aria-expanded={open[i]}
                className="flex w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-bold max-sm:flex-row-reverse sm:justify-start sm:py-5 sm:text-[16px]">
                <span aria-hidden className="w-4 text-[18px] text-brand">{open[i] ? "−" : "+"}</span>
                {f.q}
              </button>
              {open[i] && <p className="-mt-1 pb-4 text-[14px] text-muted sm:-mt-2 sm:pb-5 sm:pl-8 sm:text-[15px]">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
