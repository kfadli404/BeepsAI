"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getUser, useDB } from "@/lib/store";

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-mark.png" alt="" className="h-7 w-auto sm:h-9" />
      <span className="font-heading text-[20px] font-bold tracking-tight sm:text-[24px]">Beeps AI</span>
    </Link>
  );
}

export function PublicHeader() {
  const pathname = usePathname() ?? "/";
  const [hash, setHash] = useState("");
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    on();
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const home = pathname === "/";
  const items = [
    { href: "/", label: "Pemindaian", active: home ? hash === "" : pathname.startsWith("/hasil-pindai") },
    { href: "/patroli-web", label: "Patroli Web", active: pathname.startsWith("/patroli-web") },
    { href: "/#cara-kerja", label: "Cara kerja", active: home && hash === "#cara-kerja" },
    { href: "/#faq", label: "FAQ", active: home && hash === "#faq" },
  ];
  return (
    <header className="border-b border-line/70 bg-surface print:hidden">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center gap-3 px-4 sm:h-[72px] sm:gap-4 sm:px-8">
        <Logo />
        <nav className="ml-auto mr-auto hidden gap-9 sm:flex">
          {items.map((n) => (
            <Link key={n.label} href={n.href} className={`text-[15px] ${n.active ? "font-bold text-brand" : "text-ink hover:text-brand"}`}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 sm:ml-0 sm:gap-5">
          <Link href="/masuk" className="text-[14px] font-bold sm:text-[15px]">Masuk</Link>
          <Link href="/daftar" className="rounded-[10px] bg-brand px-3.5 py-2 text-[13px] font-bold text-white hover:bg-brand-dark sm:px-5 sm:py-2.5 sm:text-[15px]">
            Daftar gratis
          </Link>
        </div>
      </div>
    </header>
  );
}

const NAV = [
  { href: "/beranda", label: "Beranda" },
  { href: "/patroli-web", label: "Patroli Web" },
  { href: "/tinjauan", label: "Tinjauan" },
  { href: "/laporan", label: "Laporan" },
  { href: "/merek", label: "Merek" },
  { href: "/riwayat", label: "Riwayat" },
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

export function AppHeader() {
  const pathname = usePathname() ?? "";
  const db = useDB();
  const user = db ? getUser(db) : null;
  return (
    <header className="border-b border-line/70 bg-surface print:hidden">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center gap-x-8 px-4 sm:h-[72px] sm:px-8">
        <Logo />
        <nav className="hidden flex-1 gap-6 sm:flex">
          {NAV.map((n) => {
            const active = pathname === n.href || pathname.startsWith(n.href + "/");
            return (
              <Link key={n.href} href={n.href} className={`whitespace-nowrap py-1 text-[15px] ${active ? "font-bold text-brand" : "text-ink hover:text-brand"}`}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/profil" className="ml-auto hidden shrink-0 rounded-[10px] border border-edge bg-white px-4 py-2 text-[14px] font-bold hover:bg-chip sm:block">
          {user?.name ?? "Profil"}
        </Link>
        <Link href="/profil" className="ml-auto flex shrink-0 items-center gap-2.5 sm:hidden" aria-label="Profil">
          <span className="max-w-[120px] truncate text-[13px] font-bold">{user?.name}</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-pill text-[12px] font-bold text-brand">{initials(user?.name ?? "")}</span>
        </Link>
      </div>
    </header>
  );
}

const TABS = NAV.filter((n) => n.href !== "/patroli-web");

/** Menu bawah khusus mobile (sesuai desain). */
export function BottomNav() {
  const pathname = usePathname() ?? "";
  if (pathname === "/proses") return null;
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 sm:hidden print:hidden">
      <div className="grid grid-cols-5 gap-1">
        {TABS.map((n) => {
          const active = pathname === n.href || pathname.startsWith(n.href + "/");
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
              className={`rounded-xl py-2.5 text-center text-[12px] font-semibold ${active ? "bg-brand-tint font-bold text-brand" : "text-ink"}`}>
              {n.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
