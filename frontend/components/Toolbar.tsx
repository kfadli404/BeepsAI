"use client";

import { useEffect, useRef, useState } from "react";
import { Btn } from "./kit";
import { type Brand, getActiveBrand, getData, setActiveBrand, useDB } from "@/lib/store";

export function BrandSwitcher() {
  const db = useDB();
  const d = db ? getData(db) : null;
  const active = getActiveBrand(d);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", on);
    return () => document.removeEventListener("mousedown", on);
  }, []);
  if (!d || !active) return <span />;
  return (
    <div ref={ref} className="relative min-w-0">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-edge bg-white px-4 py-[10px] text-[14px] font-bold hover:bg-chip sm:inline-flex sm:w-auto sm:justify-start sm:py-2">
        {active.name} <span aria-hidden className="text-[10px]">▾</span>
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 z-20 mt-2 min-w-[200px] rounded-xl border border-edge bg-white p-1 shadow-lg">
          {d.brands.map((b: Brand) => (
            <li key={b.id}>
              <button role="option" aria-selected={b.id === active.id}
                onClick={() => { setActiveBrand(b.id); setOpen(false); }}
                className={`w-full rounded-lg px-3 py-2 text-left text-[14px] hover:bg-chip ${b.id === active.id ? "font-bold text-brand" : ""}`}>
                {b.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Toolbar() {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:mb-6 sm:flex sm:items-center sm:justify-between">
      <BrandSwitcher />
      <Btn href="/advanced-search" className="max-sm:border-ink max-sm:bg-ink max-sm:text-white max-sm:hover:bg-ink/90">Advanced Search</Btn>
    </div>
  );
}
