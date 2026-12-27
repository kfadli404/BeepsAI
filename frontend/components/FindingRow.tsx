import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Finding } from "@/lib/api";
import { viewOf } from "@/lib/finding";
import { Icon, TONE, type IconName } from "./ui";

const ICON: Record<string, IconName> = { warning: "warning", clock: "clock", check: "check", shield: "shield", globe: "globe", mail: "mail" };

export default function FindingRow({ f, variant = "list" }: { f: Finding; variant?: "list" | "pill" }) {
  const v = viewOf(f);
  const t = TONE[v.tone];
  const chip = v.tone === "gray" ? "bg-chip text-[#475467]" : t.chip;
  return (
    <Link href={`/temuan/${f.id}`} className="flex items-center gap-4 border-t border-line py-5 hover:bg-page/60">
      <span className={`grid h-[50px] w-[50px] shrink-0 place-items-center rounded-xl ${chip}`}>
        <Icon name={ICON[v.icon]} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words font-heading text-[18px] font-semibold sm:truncate sm:text-[21px]">{f.host}</p>
        {variant === "list" && <p className={`text-[17px] ${v.tone === "gray" ? "text-muted" : t.text}`}>{v.sub}</p>}
      </div>
      {variant === "list" ? (
        <span className={`hidden text-[17px] font-bold sm:block ${v.cta === "Tinjau kasus" || v.cta === "Lihat detail" ? "text-brand-dark" : "text-brand"}`}>{v.cta}</span>
      ) : (
        <span className={`hidden items-center gap-1.5 rounded-full px-4 py-1.5 text-[16px] font-semibold sm:inline-flex ${t.pill}`}>
          <Icon name={ICON[v.icon]} className="h-4 w-4" />
          {pillText(f, v.sub)}
        </span>
      )}
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

function pillText(f: Finding, sub: string) {
  if (f.status === "AWAITING_HITL") return sub.split("· ")[1];
  if (f.status === "WHITELISTED_AUTO" || f.status === "MARKED_PARTNER") return "Mitra resmi";
  return sub;
}
