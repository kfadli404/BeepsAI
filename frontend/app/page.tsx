import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-4 py-10">
      <h1 className="text-3xl font-bold">Beeps AI</h1>
      <p className="max-w-xl text-slate-600">
        Asisten AI yang memburu situs tiruan merek lokal bermodus COD, menyusun bukti, lalu menunggu
        persetujuan manusia sebelum laporan dikirim. Demo ini memakai data 100% fiktif.
      </p>
      <Link href="/dashboard" className="inline-block rounded bg-slate-900 px-4 py-2 text-white">
        Jalankan Patroli Demo
      </Link>
    </div>
  );
}
