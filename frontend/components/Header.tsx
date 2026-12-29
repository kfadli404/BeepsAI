"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Beranda", match: (p: string) => p === "/" || p.startsWith("/scan") || p.startsWith("/hasil") },
  { href: "/patroli-web", label: "Patroli Web", match: (p: string) => p.startsWith("/patroli-web") },
  { href: "/tinjauan", label: "Tinjauan", match: (p: string) => p.startsWith("/tinjauan") || p.startsWith("/temuan") },
  { href: "/kotak-masuk", label: "Kotak masuk", match: (p: string) => p.startsWith("/kotak-masuk") },
  { href: "/merek", label: "Merek", match: (p: string) => p.startsWith("/merek") },
];

export default function Header() {
  const pathname = usePathname() ?? "/";
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1340px] flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 sm:h-[92px] sm:flex-nowrap sm:px-8 sm:py-0">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark.png" alt="" className="h-11 w-auto" />
          <span className="font-heading text-[28px] font-bold tracking-tight">Beeps AI</span>
        </Link>
        <nav className="order-3 -mx-2 flex h-11 w-full items-stretch gap-3 overflow-x-auto sm:order-none sm:mx-0 sm:ml-4 sm:h-full sm:min-w-0 sm:w-auto sm:flex-1 sm:gap-6 lg:ml-12 lg:gap-10">
          {NAV.map((n) => {
            const active = n.match(pathname);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`relative flex items-center whitespace-nowrap px-1 text-[15px] sm:px-2 sm:text-[17px] ${
                  active ? "font-bold text-brand" : "text-ink hover:text-brand"
                }`}
              >
                {n.label}
                {active && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-brand" />}
              </Link>
            );
          })}
        </nav>
        <span className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-full border border-brand px-3 py-1.5 text-[14px] font-semibold sm:ml-0 sm:px-4 sm:py-2 sm:text-[15px]">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Mode demo
        </span>
      </div>
    </header>
  );
}
