"use client";

import Link from "next/link";
import { type ReactNode, useEffect } from "react";
import { FACTORS, type Breakdown, priorityLabel } from "@/lib/domain";

// ---------- tombol ----------
type BtnProps = {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "outline" | "link";
  type?: "button" | "submit";
  disabled?: boolean;
  full?: boolean;
  className?: string;
};
export function Btn({ children, href, onClick, variant = "outline", type = "button", disabled, full, className = "" }: BtnProps) {
  const base =
    "inline-flex items-center justify-center rounded-[10px] text-[14px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
  const styles = {
    primary: "bg-brand px-5 py-[11px] text-white hover:bg-brand-dark",
    outline: "border border-edge bg-white px-5 py-[10px] text-ink hover:bg-chip",
    link: "px-0 py-0 text-brand hover:underline",
  }[variant];
  const cls = `${base} ${styles} ${full ? "w-full" : ""} ${className}`;
  if (href && !disabled) return <Link href={href} className={cls}>{children}</Link>;
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

// ---------- kartu & judul ----------
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-4 sm:p-8 ${className}`}>{children}</section>;
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4 sm:mb-6">
      <div>
        <h1 className="font-heading text-[28px] font-bold leading-tight sm:text-[36px]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-muted">{sub}</p>}
      </div>
      {right && <div className="hidden sm:block">{right}</div>}
    </div>
  );
}

// ---------- formulir ----------
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[14px] font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-[13px] text-muted">{hint}</span>}
    </label>
  );
}
const inputCls =
  "w-full rounded-[10px] border border-edge bg-white px-4 py-[11px] text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15";
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

// ---------- label & pesan ----------
const PILL = {
  red: "bg-brand-pill text-brand-dark",
  green: "bg-success-pill text-success",
  gray: "bg-chip text-muted",
  amber: "bg-warn-pill text-warn",
} as const;
export function Pill({ tone = "red", children }: { tone?: keyof typeof PILL; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold ${PILL[tone]}`}>{children}</span>;
}
export function ScorePill({ score }: { score: number }) {
  return <Pill tone={score >= 60 ? "red" : "green"}>{score}/100 · {priorityLabel(score)}</Pill>;
}

export function Notice({ kind = "error", children }: { kind?: "error" | "info"; children: ReactNode }) {
  const c = kind === "error" ? "bg-brand-tint text-brand-dark" : "bg-chip text-muted";
  return <div role="alert" className={`rounded-xl px-4 py-3 text-[14px] ${c}`}>{children}</div>;
}

export function EmptyCard({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <Card className="!p-4 sm:!p-7">
      <h2 className="font-heading text-[20px] font-bold">{title}</h2>
      {action && <div className="mt-4 sm:mt-5 [&>*]:max-sm:w-full">{action}</div>}
    </Card>
  );
}

export function Loading() {
  return <p className="py-16 text-center text-[15px] text-muted">Memuat…</p>;
}

// ---------- modal ----------
export function Modal({
  title, domain, meta, note, confirm, onConfirm, onCancel, busy,
}: {
  title: string; domain: string; meta: string; note: string; confirm: string;
  onConfirm: () => void; onCancel: () => void; busy?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 print:hidden" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="font-heading text-[24px] font-bold">{title}</h2>
        <p className="mt-5 text-[15px] font-bold">{domain}</p>
        <p className="mt-1 text-[14px]">{meta}</p>
        <div className="mt-4 rounded-xl bg-brand-tint px-4 py-3 text-[13px] text-brand-dark">{note}</div>
        <div className="mt-5 space-y-3">
          <Btn variant="primary" full onClick={onConfirm} disabled={busy}>{confirm}</Btn>
          <Btn full onClick={onCancel}>Batal</Btn>
        </div>
      </div>
    </div>
  );
}

// ---------- hasil skor (dipakai Pindai Gratis, Tinjauan, Bukti) ----------
export function DomainBoxes({ official, target, ok }: { official: string; target: string; ok?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <div className="rounded-xl bg-success-tint px-4 py-3 sm:px-5 sm:py-4">
        <p className="text-[13px] font-semibold max-sm:font-normal max-sm:text-muted">Domain resmi</p>
        <p className="mt-1 break-all font-heading text-[19px] font-bold sm:mt-2 sm:text-[24px]">{official}</p>
      </div>
      <div className={`rounded-xl px-4 py-3 sm:px-5 sm:py-4 ${ok ? "bg-success-tint" : "bg-brand-tint"}`}>
        <p className="text-[13px] font-semibold max-sm:font-normal max-sm:text-muted">Domain yang diperiksa</p>
        <p className="mt-1 break-all font-heading text-[19px] font-bold sm:mt-2 sm:text-[24px]">{target}</p>
      </div>
    </div>
  );
}

export function Factors({ b }: { b: Breakdown }) {
  return (
    <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 sm:gap-y-4">
      {FACTORS.map((f) => (
        <div key={f.key}>
          <p className="flex justify-between gap-2 text-[13px] sm:justify-start">
            <span>{f.label}</span>
            <span aria-hidden className="hidden text-muted sm:inline">·</span>
            <span className="font-bold sm:font-normal">+{b[f.key]}</span>
          </p>
          <div className="mt-2 h-[5px] rounded-full bg-chip">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, b[f.key])}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export const SCORE_NOTE = "Skor menentukan prioritas tinjauan. Isi situs dan kepemilikan domain belum diverifikasi.";

/** Judul hasil + label skor. Di mobile label tampil di atas judul (sesuai desain). */
export function ResultHead({ title, pill }: { title: string; pill: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col-reverse items-start gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="break-all font-heading text-[20px] font-bold sm:text-[22px]">{title}</h2>
      {pill}
    </div>
  );
}
