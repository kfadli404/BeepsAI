"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Btn, Card, DomainBoxes, Factors, Loading, Notice, PageTitle, Pill, ResultHead, SCORE_NOTE, ScorePill } from "@/components/kit";
import { friendly } from "@/lib/api";
import { type ScoreResult, scanOne } from "@/lib/domain";
import { setPending } from "@/lib/store";

function Result() {
  const q = useSearchParams();
  const router = useRouter();
  const official = q.get("resmi") ?? "";
  const target = q.get("target") ?? "";
  const [res, setRes] = useState<ScoreResult | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!official || !target) return router.replace("/");
    let live = true;
    scanOne(official, target)
      .then((r) => live && setRes(r))
      .catch((e) => live && setErr(e instanceof Error && /422|tidak valid/i.test(e.message) ? "Domain resmi tidak valid. Contoh: ronastudio.id" : friendly(e)));
    return () => { live = false; };
  }, [official, target, router]);

  function save(to: string) {
    if (res) setPending({ official: res.official, target: res.target, result: res, at: new Date().toISOString() });
    router.push(to);
  }

  if (err) return (
    <div className="mx-auto max-w-[760px]"><Notice>{err}</Notice><div className="mt-4"><Btn href="/">Pindai lagi</Btn></div></div>
  );
  if (!res) return <Loading />;

  const isOfficial = res.kind === "official";
  return (
    <div className="mx-auto max-w-[900px]">
      <PageTitle title="Hasil Pindai Gratis" sub="Perbandingan berdasarkan acuan yang kamu masukkan." />
      <Card>
        {res.kind === "invalid" ? (
          <Notice>Alamat yang diperiksa tidak valid. Tulis domain seperti ronastudio-promo.id.</Notice>
        ) : (
          <>
            <ResultHead title={res.verdict} pill={isOfficial ? <Pill tone="green">Sesuai acuan</Pill> : <ScorePill score={res.score} />} />
            <DomainBoxes official={res.official} target={res.target} ok={isOfficial} />
            <div className="mt-6"><Factors b={res.breakdown} /></div>
            <p className="mt-6 text-[13px] text-muted">{SCORE_NOTE}</p>
          </>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-7 sm:flex sm:flex-wrap">
          <Btn variant="primary" onClick={() => save("/masuk")} className="col-span-2">Masuk dan simpan</Btn>
          <Btn onClick={() => save("/daftar")}>Daftar gratis</Btn>
          <Btn href="/">Pindai lagi</Btn>
        </div>
      </Card>
    </div>
  );
}

export default function HasilPindai() {
  return <Suspense fallback={<Loading />}><Result /></Suspense>;
}
