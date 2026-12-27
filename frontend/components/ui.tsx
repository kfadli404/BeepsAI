import Link from "next/link";
import type { ReactNode } from "react";
import {
  ChevronLeft, ChevronRight, Clock, Globe, Mail, ShieldCheck, Tag, TriangleAlert, CheckCircle2, Shield,
} from "lucide-react";
import type { Tone } from "@/lib/finding";

export const ICONS = {
  globe: Globe, tag: Tag, shield: ShieldCheck, shieldPlain: Shield, check: CheckCircle2,
  clock: Clock, warning: TriangleAlert, mail: Mail,
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-6 w-6", strokeWidth = 1.75 }: { name: IconName; className?: string; strokeWidth?: number }) {
  const C = ICONS[name];
  return <C className={className} strokeWidth={strokeWidth} aria-hidden />;
}

export const TONE = {
  red: { card: "bg-brand-tint", label: "text-brand", sub: "text-brand", ring: "#f6c9c2", chip: "bg-brand-pill text-[#d92d20]", text: "text-brand", pill: "bg-brand-pill text-brand-dark" },
  green: { card: "bg-success-tint", label: "text-success", sub: "text-success-sub", ring: "#bfe8d4", chip: "bg-success-pill text-success", text: "text-success-sub", pill: "bg-success-pill text-success" },
  amber: { card: "bg-warn-tint", label: "text-warn", sub: "text-warn-sub", ring: "#f3dca0", chip: "bg-warn-pill text-warn-sub", text: "text-warn-sub", pill: "bg-warn-pill text-warn" },
  gray: { card: "bg-chip", label: "text-muted", sub: "text-muted", ring: "#d0d5dd", chip: "bg-chip text-[#475467]", text: "text-muted", pill: "bg-chip text-[#475467]" },
} satisfies Record<Tone, Record<string, string>>;

export function PageHead({ back, title, subtitle }: { back?: { href: string; label: string }; title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      {back && (
        <Link href={back.href} className="mb-4 inline-flex items-center gap-0.5 text-[17px] font-semibold text-brand hover:underline">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          {back.label}
        </Link>
      )}
      <h1 className="font-heading text-[40px] font-bold leading-tight sm:text-[48px]">{title}</h1>
      {subtitle && <p className="mt-1 text-xl text-muted">{subtitle}</p>}
    </div>
  );
}

/** Dua kolom: kartu berwarna (kiri) + kartu putih (kanan). */
export function TwoCol({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">{children}</div>;
}

export function StatusCard({ tone, eyebrow, title, sub, children }: { tone: Tone; eyebrow: string; title: string; sub?: string; children?: ReactNode }) {
  const t = TONE[tone];
  return (
    <section className={`flex min-h-[440px] flex-col rounded-[28px] p-6 sm:p-9 ${t.card}`}>
      <p className={`text-[14px] font-bold uppercase tracking-wide ${t.label}`}>{eyebrow}</p>
      <h2 className="mt-5 font-heading text-[40px] font-bold leading-tight sm:text-[44px]">{title}</h2>
      {sub && <p className={`mt-2 text-xl ${t.sub}`}>{sub}</p>}
      <div className="mt-auto flex justify-center pt-8">{children}</div>
    </section>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-[28px] border border-line bg-white p-6 sm:p-9">
      <h2 className="mb-5 font-heading text-[28px] font-bold leading-tight">{title}</h2>
      {children}
    </section>
  );
}

export function Row({ icon, title, sub, tone = "gray" }: { icon: IconName; title: string; sub?: string | null; tone?: Tone }) {
  const t = TONE[tone];
  return (
    <div className="flex items-center gap-4 border-t border-line py-5">
      <span className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl ${tone === "gray" ? "bg-chip text-[#475467]" : t.chip}`}>
        <Icon name={icon} className="h-[22px] w-[22px]" />
      </span>
      <div className="min-w-0">
        <p className="font-heading text-[20px] font-semibold leading-snug">{title}</p>
        {sub && <p className={`mt-0.5 break-words text-[17px] ${tone === "gray" ? "text-muted" : t.text}`}>{sub}</p>}
      </div>
    </div>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-3 pt-8">{children}</div>;
}

type BtnProps = { children: ReactNode; href?: string; onClick?: () => void; variant?: "primary" | "outline"; disabled?: boolean };
export function Btn({ children, href, onClick, variant = "primary", disabled }: BtnProps) {
  const cls = `flex h-[58px] w-full items-center justify-between rounded-xl px-5 text-left text-[17px] font-semibold transition ${
    variant === "primary" ? "bg-brand text-white hover:bg-brand-dark" : "border border-[#d0d5dd] bg-white text-ink hover:bg-chip"
  } ${disabled ? "pointer-events-none opacity-50" : ""}`;
  const inner = (
    <>
      <span>{children}</span>
      <ChevronRight className="h-5 w-5" aria-hidden />
    </>
  );
  if (href && !disabled) return <Link href={href} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} disabled={disabled} className={cls}>{inner}</button>;
}

/** Lingkaran konsentris dengan ikon di tengah (ilustrasi kartu kiri). */
export function Illustration({ tone, icon, iconClass }: { tone: Tone; icon: IconName; iconClass?: string }) {
  const t = TONE[tone];
  return (
    <div className="relative grid h-[300px] w-[300px] max-w-full place-items-center">
      <span className="absolute inset-0 rounded-full border" style={{ borderColor: t.ring }} />
      <span className="absolute inset-[36px] rounded-full border" style={{ borderColor: t.ring }} />
      <span className="grid h-[112px] w-[112px] place-items-center rounded-full bg-white">
        <Icon name={icon} className={`h-[52px] w-[52px] ${iconClass ?? t.label}`} strokeWidth={1.75} />
      </span>
    </div>
  );
}

/** Cincin skor 0-100 dengan ikon peringatan. */
export function Gauge({ score, tone }: { score: number; tone: Tone }) {
  const r = 138, c = 2 * Math.PI * r;
  const color = tone === "amber" ? "#dc6803" : "#d43127";
  const gap = 0.03 * c; // celah kecil di puncak
  const filled = Math.max(0, Math.min(1, score / 100)) * (c - gap);
  return (
    <div className="relative grid h-[300px] w-[300px] max-w-full place-items-center">
      <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="150" cy="150" r={r} fill="none" stroke={tone === "amber" ? "#fde7b0" : "#f9d3ce"} strokeWidth="14" />
        <circle cx="150" cy="150" r={r} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`} />
      </svg>
      <span style={{ color }}>
        <Icon name="warning" className="h-[110px] w-[110px]" strokeWidth={1.5} />
      </span>
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error"; children: ReactNode }) {
  return (
    <p className={`rounded-xl px-4 py-3 text-[15px] ${kind === "error" ? "bg-brand-pill text-brand-dark" : "bg-chip text-muted"}`} role={kind === "error" ? "alert" : undefined}>
      {children}
    </p>
  );
}

export function LoadState({ loading, error, children }: { loading: boolean; error: string | null; children: ReactNode }) {
  if (error) return <Notice kind="error">{error}</Notice>;
  if (loading) return <p className="text-muted">Memuat…</p>;
  return <>{children}</>;
}
