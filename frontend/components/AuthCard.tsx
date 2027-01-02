"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Btn, Card, Field, Input, Notice } from "./kit";
import { applyPending, getData, login, register, snapshot } from "@/lib/store";

function go(router: ReturnType<typeof useRouter>) {
  const d = getData(snapshot());
  if (!d || d.brands.length === 0) router.replace("/siapkan-merek");
  else {
    applyPending();
    router.replace("/beranda");
  }
}

export default function AuthCard({ mode }: { mode: "masuk" | "daftar" }) {
  const router = useRouter();
  const reg = mode === "daftar";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (reg && !name.trim()) return setErr("Nama lengkap wajib diisi.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Tulis alamat email yang benar.");
    if (pw.length < 6) return setErr("Kata sandi minimal 6 karakter.");
    if (reg && pw !== pw2) return setErr("Konfirmasi kata sandi tidak sama.");
    setBusy(true);
    const msg = reg ? await register(name, email, pw) : await login(email, pw);
    setBusy(false);
    if (msg) return setErr(msg);
    go(router);
  }

  const tab = (active: boolean) =>
    `flex-1 rounded-[10px] border px-4 py-2.5 text-center text-[14px] font-bold ${active ? "border-edge bg-white sm:border-brand-pill sm:bg-brand-pill sm:text-brand" : "border-edge bg-white hover:bg-chip"}`;

  return (
    <Card className="mx-auto max-w-[460px]">
      <div className="flex gap-3">
        <Link href="/masuk" className={tab(!reg)}>Masuk</Link>
        <Link href="/daftar" className={tab(reg)}>Daftar</Link>
      </div>
      <h1 className="mt-6 font-heading text-[26px] font-bold sm:mt-8 sm:text-[30px]">{reg ? "Buat akun lokal" : "Selamat datang"}</h1>
      <p className="mt-2 text-[14px] text-muted">
        Masuk atau daftar untuk menggunakan Advanced Search. Akun tersimpan di browser ini. Gunakan kata sandi unik.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {reg && <Field label="Nama lengkap"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayu Putri" autoComplete="name" /></Field>}
        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ayu@example.com" autoComplete="email" /></Field>
        <Field label="Kata sandi"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={reg ? "new-password" : "current-password"} /></Field>
        {reg && <Field label="Konfirmasi kata sandi"><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>}
        {err && <Notice>{err}</Notice>}
        <Btn variant="primary" type="submit" full disabled={busy}>{reg ? "Daftar" : "Masuk"}</Btn>
      </form>
    </Card>
  );
}
