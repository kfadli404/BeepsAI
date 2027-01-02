import Link from "next/link";
import { PublicHeader } from "@/components/Headers";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-[1200px] px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-14">{children}</main>
      <footer className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-10 sm:px-8 print:hidden">
        <span className="font-heading text-[20px] font-bold">Beeps AI</span>
        <span className="text-[14px] text-muted">One Beep Ahead.</span>
        <Link href="/patroli-web" className="w-full text-[13px] font-semibold text-brand sm:hidden">Patroli Web</Link>
      </footer>
    </>
  );
}
