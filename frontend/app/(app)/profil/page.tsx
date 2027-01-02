"use client";

import { useRouter } from "next/navigation";
import { Btn, Card, PageTitle } from "@/components/kit";
import { Toolbar } from "@/components/Toolbar";
import { getUser, logout, setActiveBrand, useDB, useWS } from "@/lib/store";

export default function Profil() {
  const db = useDB();
  const ws = useWS();
  const router = useRouter();
  const user = db ? getUser(db) : null;
  if (!ws || !user) return null;
  return (
    <div>
      <Toolbar />
      <PageTitle title="Profil saya" sub={`${user.name} · ${user.email}`}
        right={<Btn onClick={() => { logout(); router.replace("/"); }}>Keluar</Btn>} />
      <Card className="!p-4 sm:!p-6">
        <h2 className="font-heading text-[20px] font-bold">Daftar merek</h2>
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {ws.d.brands.map((b) => (
            <li key={b.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-[15px] font-bold">{b.name}</p><p className="text-[12px] text-muted">{b.official}</p></div>
              <Btn onClick={() => { setActiveBrand(b.id); router.push("/merek"); }} variant="primary" className="sm:border sm:border-edge sm:bg-white sm:text-ink sm:hover:bg-chip">Buka merek</Btn>
            </li>
          ))}
        </ul>
        <div className="mt-1 sm:mt-4"><Btn href="/merek" full className="sm:w-auto">Kelola merek</Btn></div>
      </Card>
      <div className="mt-4 sm:hidden"><Btn full onClick={() => { logout(); router.replace("/"); }}>Keluar</Btn></div>
    </div>
  );
}
