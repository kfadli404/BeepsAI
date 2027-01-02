"use client";

import Link from "next/link";
import { Btn, Card, PageTitle, ScorePill } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { fmtDate } from "@/lib/domain";
import { queueOf, useWS } from "@/lib/store";

/** Tautan bawah kartu: tombol outline penuh di mobile, teks merah di desktop. */
const LINK =
  "mt-4 block rounded-[10px] border border-edge bg-white px-5 py-2.5 text-center text-[14px] font-bold text-ink sm:mt-auto sm:border-0 sm:bg-transparent sm:p-0 sm:pt-6 sm:text-left sm:text-brand sm:hover:underline";

function Stat({ short, label, value, red }: { short: string; label: string; value: number; red?: boolean }) {
  return (
    <Card className="!p-3.5 sm:!p-5">
      <p className="text-[12px] text-muted sm:text-[14px]"><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></p>
      <p className={`mt-2 font-heading text-[32px] font-bold leading-none sm:mt-3 sm:text-[40px] ${red ? "text-brand" : ""}`}>{value}</p>
    </Card>
  );
}

export default function Beranda() {
  const ws = useWS();
  if (!ws) return null;
  const { d, brand } = ws;
  const queue = queueOf(d, brand.id);
  const scans = d.scans.filter((s) => s.brandId === brand.id);
  const latest = scans[0];
  const lastFound = latest ? latest.findings : 0;
  const reports = d.reports.filter((r) => r.brandId === brand.id).length;
  const top = queue[0];

  return (
    <div>
      <Toolbar />
      <PageTitle title="Beranda" sub="Ringkasan pemeriksaan merek" />
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat short="Antrean" label="Antrean tinjauan" value={queue.length} red />
        <Stat short="Temuan" label="Temuan terakhir" value={lastFound} />
        <Stat short="Laporan" label="Laporan tersimpan" value={reports} />
      </div>
      <div className="mt-4 grid gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-2">
        <Card className="flex flex-col !p-4 sm:min-h-[260px] sm:!p-6">
          <h2 className="font-heading text-[20px] font-bold">Perlu ditinjau</h2>
          {top ? (
            <div className="mt-4 sm:mt-6">
              <ScorePill score={top.score} />
              <p className="mt-4 break-all font-heading text-[20px] font-bold">{top.domain}</p>
              <div className="mt-4"><Btn href={`/tinjauan?id=${top.id}`} className="max-sm:w-full max-sm:border-brand max-sm:bg-brand max-sm:text-white max-sm:hover:bg-brand-dark">Tinjau bukti</Btn></div>
            </div>
          ) : (
            <p className="mt-4 text-[14px] sm:mt-6">Tidak ada temuan di atas ambang.</p>
          )}
          <Link href="/tinjauan" className={LINK}>Buka tinjauan</Link>
        </Card>
        <Card className="flex flex-col !p-4 sm:min-h-[260px] sm:!p-6">
          <h2 className="font-heading text-[20px] font-bold">Riwayat pemindaian</h2>
          {scans.length === 0 ? (
            <p className="mt-4 text-[14px] sm:mt-6">Belum ada pemindaian.</p>
          ) : (
            <ul className="mt-5 divide-y divide-line border-t border-line">
              {scans.slice(0, 2).map((s) => (
                <li key={s.id} className="py-3">
                  <p className="text-[14px] font-bold">{s.type}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{s.domains} domain · {s.findings} temuan <span className="mx-2">/</span> {fmtDate(s.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/riwayat" className={LINK}>Semua riwayat</Link>
        </Card>
      </div>
    </div>
  );
}
