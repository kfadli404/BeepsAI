"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Actions, Btn, Illustration, LoadState, Notice, PageHead, Panel, Row, StatusCard, TwoCol, type IconName } from "./ui";
import { friendly, type Brand, type Finding, type Run } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Tone } from "@/lib/finding";

export type RowSpec = { icon: IconName; title: string; sub: string; tone?: Tone };

type Props = {
  id: string;
  title: string;
  cardTitle: string;
  icon: IconName;
  panelTitle: string;
  rows: (f: Finding) => RowSpec[];
  confirmLabel: string;
  /** Menjalankan keputusan; mengembalikan alamat halaman tujuan. */
  action: (f: Finding) => Promise<string>;
};

export default function Confirm({ id, title, cardTitle, icon, panelTitle, rows, confirmLabel, action }: Props) {
  const router = useRouter();
  const { data, error, loading } = useApi<{ finding: Finding; run: Run | null; brand: Brand | null }>(`/api/findings/${id}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const f = data?.finding;

  // Temuan yang sudah diputuskan tidak boleh dikonfirmasi lagi.
  useEffect(() => {
    if (f && f.status !== "AWAITING_HITL") router.replace(`/temuan/${id}`);
  }, [f, id, router]);

  async function go() {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      router.push(await action(f));
    } catch (e) {
      setErr(friendly(e));
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead back={{ href: `/temuan/${id}`, label: "Tinjauan" }} title={title} subtitle={f?.host} />
      <LoadState loading={loading} error={error}>
        {f && (
          <TwoCol>
            <StatusCard tone="red" eyebrow="Konfirmasi" title={cardTitle} sub={cardTitle === "Laporan" ? "Hanya untuk simulasi" : "Keputusan Anda diperlukan"}>
              <Illustration tone="red" icon={icon} />
            </StatusCard>
            <Panel title={panelTitle}>
              <div>{rows(f).map((r) => <Row key={r.title} {...r} />)}</div>
              {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}
              <Actions>
                <Btn onClick={go} disabled={busy}>{busy ? "Memproses…" : confirmLabel}</Btn>
                <Btn variant="outline" href={`/temuan/${id}`}>Batal</Btn>
              </Actions>
            </Panel>
          </TwoCol>
        )}
      </LoadState>
    </>
  );
}
