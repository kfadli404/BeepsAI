"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, Search, RotateCcw } from "lucide-react";

const AI_SERVICE_URL =
  process.env.NEXT_PUBLIC_AI_SERVICE_URL ?? "http://127.0.0.1:8001";

type CheckType =
  | "fake_shops"
  | "typosquat_domains"
  | "crt_subdomains"
  | "marketplace_listings";

interface RiskBreakdown {
  domain_similarity: number;
  visual_brand_copy: number;
  price_offer_anomaly: number;
  identity_contact_mismatch: number;
}

interface FindingResult {
  host: string;
  url: string;
  discovered_via: string;
  verdict: string;
  verdict_label: string;
  is_infringement: boolean;
  risk_score: number;
  confidence: "low" | "medium" | "high";
  breakdown: RiskBreakdown;
  reasons: string[];
  evidence_signals: string[];
  page_signals: string[];
  offer: string;
  report_reason: string;
  recommended_action: string;
  http_status: number | null;
  ip_address: string | null;
  screenshot_sha256: string | null;
  screenshot_base64: string | null;
  error: string | null;
  checked_at: string;
}

interface PatrolSummary {
  brand_name: string;
  candidates_discovered: number;
  candidates_screened: number;
  infringements_found: number;
  unreachable_count: number;
  duration_ms: number;
  model: string;
  discovery_sources: Record<string, number>;
}

interface OfficialProfileExtracted {
  url?: string;
  title?: string;
  http_status?: number | null;
  page_signals?: string[];
  error?: string | null;
}

interface PatrolResponse {
  summary: PatrolSummary;
  official_profile_extracted: OfficialProfileExtracted;
  findings: FindingResult[];
}

const CHECK_OPTIONS: { id: CheckType; label: string; desc: string }[] = [
  {
    id: "fake_shops",
    label: "Toko tiruan (Web Search)",
    desc: "Cari webshop tidak resmi dan promo diskon di mesin pencari",
  },
  {
    id: "typosquat_domains",
    label: "Domain typosquat (Live DNS)",
    desc: "Generate variasi ejaan dan TLD alternatif lalu cek DNS aktif",
  },
  {
    id: "marketplace_listings",
    label: "Listing marketplace",
    desc: "Cari penawaran merek di Shopee, Tokopedia, Lazada, Blibli",
  },
  {
    id: "crt_subdomains",
    label: "Log sertifikat SSL (crt.sh)",
    desc: "Pantau domain baru yang mendaftarkan sertifikat SSL mirip merek",
  },
];

const COUNTRY_OPTIONS = [
  { code: "id", label: "Indonesia (id)" },
  { code: "sg", label: "Singapura (sg)" },
  { code: "my", label: "Malaysia (my)" },
  { code: "us", label: "Amerika Serikat (us)" },
  { code: "gb", label: "Inggris (gb)" },
];

function splitCsv(val: string): string[] {
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function scoreTone(score: number, verdict: string) {
  if (verdict === "unreachable") {
    return { badge: "bg-chip text-[#475467]", bar: "bg-[#98a2b3]" };
  }
  if (score >= 70) {
    return { badge: "bg-brand-pill text-brand-dark", bar: "bg-brand" };
  }
  if (score >= 40) {
    return { badge: "bg-warn-pill text-warn", bar: "bg-[#dc6803]" };
  }
  return { badge: "bg-success-pill text-success", bar: "bg-success-sub" };
}

export default function PatroliWebPage() {
  // Input state (semua field PatrolRequest)
  const [brandName, setBrandName] = useState("");
  const [officialUrl, setOfficialUrl] = useState("");
  const [officialDomains, setOfficialDomains] = useState("");
  const [productKeywords, setProductKeywords] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [brandContext, setBrandContext] = useState("");
  const [ignoredDomains, setIgnoredDomains] = useState("");
  const [countryCode, setCountryCode] = useState("id");
  const [instruction, setInstruction] = useState(
    "Cari situs tiruan, fake webshop, dan typosquatting yang menyalahgunakan merek ini."
  );
  const [checks, setChecks] = useState<CheckType[]>([
    "fake_shops",
    "typosquat_domains",
    "marketplace_listings",
  ]);
  const [maxCandidates, setMaxCandidates] = useState(5);
  const [minRiskScore, setMinRiskScore] = useState(60);
  const [includeScreenshots, setIncludeScreenshots] = useState(true);
  const [apiKey, setApiKey] = useState("");

  // Execution state
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PatrolResponse | null>(null);

  // Result view controls
  const [onlyInfringements, setOnlyInfringements] = useState(false);
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    if (!loading) return;
    setElapsedSec(0);
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [loading]);

  function toggleCheck(c: CheckType) {
    setChecks((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  }

  function fillExampleHmns() {
    setBrandName("HMNS");
    setOfficialUrl("https://hmnsperfume.com/id");
    setOfficialDomains("hmnsperfume.com");
    setProductKeywords("Orgasm, Farhampton");
    setPriceMin("250000");
    setPriceMax("650000");
    setBrandContext("Parfum lokal Indonesia. Penawaran diskon di atas 60% di luar situs resmi sangat mencurigakan.");
    setIgnoredDomains("");
    setCountryCode("id");
    setInstruction("Cari situs tiruan, fake webshop, dan typosquatting yang menyalahgunakan merek HMNS.");
    setChecks(["fake_shops", "typosquat_domains", "marketplace_listings"]);
    setMaxCandidates(5);
    setMinRiskScore(60);
    setIncludeScreenshots(true);
    setError(null);
  }

  function resetForm() {
    setBrandName("");
    setOfficialUrl("");
    setOfficialDomains("");
    setProductKeywords("");
    setPriceMin("");
    setPriceMax("");
    setBrandContext("");
    setIgnoredDomains("");
    setCountryCode("id");
    setInstruction(
      "Cari situs tiruan, fake webshop, dan typosquatting yang menyalahgunakan merek ini."
    );
    setChecks(["fake_shops", "typosquat_domains", "marketplace_listings"]);
    setMaxCandidates(5);
    setMinRiskScore(60);
    setIncludeScreenshots(true);
    setError(null);
    setResult(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!brandName.trim()) {
      setError("Nama merek wajib diisi sebelum memulai patroli.");
      return;
    }
    if (checks.length === 0) {
      setError("Pilih minimal satu metode pemeriksaan (checks).");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setOnlyInfringements(false);
    setVerdictFilter("all");

    const payload = {
      instruction: instruction.trim(),
      brand: {
        brand_name: brandName.trim(),
        official_url: officialUrl.trim() || null,
        official_domains: splitCsv(officialDomains),
        product_keywords: splitCsv(productKeywords),
        price_min: priceMin.trim() ? Number(priceMin) : null,
        price_max: priceMax.trim() ? Number(priceMax) : null,
        brand_context: brandContext.trim(),
        ignored_domains: splitCsv(ignoredDomains),
        country_code: countryCode.trim() || "id",
      },
      checks,
      max_candidates: Number(maxCandidates),
      min_risk_score: Number(minRiskScore),
      include_screenshots: includeScreenshots,
    };

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (apiKey.trim()) {
        headers["X-API-Key"] = apiKey.trim();
      }
      const res = await fetch(`${AI_SERVICE_URL.replace(/\/$/, "")}/v1/patrol`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
      }
      const data: PatrolResponse = await res.json();
      setResult(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        `Gagal memanggil AI Service di ${AI_SERVICE_URL}/v1/patrol (${msg}). Pastikan ai-service sedang berjalan di port 8001.`
      );
    } finally {
      setLoading(false);
    }
  }

  function downloadJson() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slug = result.summary.brand_name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.download = `patroli-${slug || "hasil"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredFindings = useMemo(() => {
    if (!result) return [];
    return result.findings.filter((f) => {
      if (onlyInfringements && !f.is_infringement) return false;
      if (verdictFilter !== "all" && f.verdict !== verdictFilter) return false;
      return true;
    });
  }, [result, onlyInfringements, verdictFilter]);

  const availableVerdicts = useMemo(() => {
    if (!result) return [];
    return Array.from(new Set(result.findings.map((f) => f.verdict)));
  }, [result]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-[36px] font-bold leading-tight text-ink sm:text-[44px]">
            Patroli Web Langsung
          </h1>
          <p className="mt-1 max-w-2xl text-[17px] text-muted">
            Uji discovery internet, crawler Playwright, dan analisis multimodal Gemini untuk merek apa pun melalui{" "}
            <code className="rounded bg-chip px-1.5 py-0.5 text-[14px] text-ink">
              {AI_SERVICE_URL}/v1/patrol
            </code>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={fillExampleHmns}
            disabled={loading}
            className="min-h-[44px] cursor-pointer rounded-xl border border-[#d0d5dd] bg-white px-4 py-2 text-[15px] font-semibold text-ink transition hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            Isi contoh HMNS
          </button>
          <button
            type="button"
            onClick={resetForm}
            disabled={loading}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#d0d5dd] bg-white px-4 py-2 text-[15px] font-semibold text-muted transition hover:bg-chip hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Atur ulang
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start">
        {/* Panel Input */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-[24px] border border-line bg-white p-6 sm:p-7"
        >
          <div>
            <h2 className="font-heading text-[22px] font-bold text-ink">
              Parameter Patroli
            </h2>
            <p className="mt-0.5 text-[14px] text-muted">
              Semua field di bawah dikirim langsung ke endpoint{" "}
              <code className="text-ink">/v1/patrol</code>.
            </p>
          </div>

          <fieldset className="space-y-4">
            <legend className="text-[13px] font-bold uppercase tracking-wide text-muted">
              Profil Merek
            </legend>

            <div>
              <label htmlFor="brand_name" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Nama Merek <span className="text-brand">*</span>
              </label>
              <input
                id="brand_name"
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Contoh: HMNS atau Somethinc"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label htmlFor="official_url" className="mb-1.5 block text-[14px] font-semibold text-ink">
                URL Situs Resmi (Official URL)
              </label>
              <input
                id="official_url"
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://namamerek.com"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label htmlFor="official_domains" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Domain Resmi (pisahkan dengan koma)
              </label>
              <input
                id="official_domains"
                type="text"
                value={officialDomains}
                onChange={(e) => setOfficialDomains(e.target.value)}
                placeholder="namamerek.com, namamerek.id"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label htmlFor="product_keywords" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Kata Kunci Produk (pisahkan dengan koma)
              </label>
              <input
                id="product_keywords"
                type="text"
                value={productKeywords}
                onChange={(e) => setProductKeywords(e.target.value)}
                placeholder="Serum, Parfum, Nama Seri Produk"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="price_min" className="mb-1.5 block text-[14px] font-semibold text-ink">
                  Harga Min (Rp)
                </label>
                <input
                  id="price_min"
                  type="number"
                  min={0}
                  value={priceMin}
                  onChange={(e) => setPriceMin(e.target.value)}
                  placeholder="100000"
                  className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <div>
                <label htmlFor="price_max" className="mb-1.5 block text-[14px] font-semibold text-ink">
                  Harga Maks (Rp)
                </label>
                <input
                  id="price_max"
                  type="number"
                  min={0}
                  value={priceMax}
                  onChange={(e) => setPriceMax(e.target.value)}
                  placeholder="500000"
                  className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ignored_domains" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Domain Dikecualikan / Mitra Resmi (pisahkan koma)
              </label>
              <input
                id="ignored_domains"
                type="text"
                value={ignoredDomains}
                onChange={(e) => setIgnoredDomains(e.target.value)}
                placeholder="mitraresmi.com, distributor.co.id"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label htmlFor="country_code" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Target Negara
              </label>
              <select
                id="country_code"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-xl border border-[#d0d5dd] bg-white px-3.5 py-2 text-[15px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="brand_context" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Konteks Tambahan Merek (untuk AI)
              </label>
              <textarea
                id="brand_context"
                rows={2}
                value={brandContext}
                onChange={(e) => setBrandContext(e.target.value)}
                placeholder="Catatan pasar, reseller resmi, atau ciri penipuan khusus merek ini"
                className="w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-3 border-t border-line pt-5">
            <legend className="text-[13px] font-bold uppercase tracking-wide text-muted">
              Metode Discovery (Checks)
            </legend>
            <div className="space-y-2.5">
              {CHECK_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-line p-3 transition hover:bg-page"
                >
                  <input
                    type="checkbox"
                    checked={checks.includes(opt.id)}
                    onChange={() => toggleCheck(opt.id)}
                    className="mt-1 h-4 w-4 cursor-pointer accent-brand"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-ink">
                      {opt.label}
                    </span>
                    <span className="block text-[13px] text-muted">
                      {opt.desc}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-4 border-t border-line pt-5">
            <legend className="text-[13px] font-bold uppercase tracking-wide text-muted">
              Pengaturan Pemindaian & AI
            </legend>

            <div>
              <label htmlFor="instruction" className="mb-1.5 block text-[14px] font-semibold text-ink">
                Instruksi Patroli AI
              </label>
              <textarea
                id="instruction"
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                className="w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="max_candidates" className="mb-1.5 block text-[14px] font-semibold text-ink">
                  Maks. Kandidat (1-50)
                </label>
                <input
                  id="max_candidates"
                  type="number"
                  min={1}
                  max={50}
                  value={maxCandidates}
                  onChange={(e) => setMaxCandidates(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <div>
                <label htmlFor="min_risk_score" className="mb-1.5 block text-[14px] font-semibold text-ink">
                  Ambang Skor (0-100)
                </label>
                <input
                  id="min_risk_score"
                  type="number"
                  min={0}
                  max={100}
                  value={minRiskScore}
                  onChange={(e) => setMinRiskScore(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={includeScreenshots}
                onChange={(e) => setIncludeScreenshots(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-brand"
              />
              <span className="text-[14px] font-medium text-ink">
                Sertakan screenshot PNG di hasil (include_screenshots)
              </span>
            </label>

            <div>
              <label htmlFor="api_key" className="mb-1.5 block text-[14px] font-semibold text-ink">
                X-API-Key AI Service (opsional, untuk Cloud Run)
              </label>
              <input
                id="api_key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Kosongkan jika berjalan di lokal tanpa kunci"
                className="min-h-[44px] w-full rounded-xl border border-[#d0d5dd] px-3.5 py-2 text-[15px] text-ink placeholder:text-[#98a2b3] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[16px] font-semibold text-white transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            {loading
              ? `Memindai internet (${elapsedSec} dtk)...`
              : "Mulai Patroli Web"}
          </button>
        </form>

        {/* Panel Output */}
        <section aria-live="polite" className="min-w-0 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-brand/30 bg-brand-tint p-5 text-[15px] text-brand-dark"
            >
              <p className="font-heading text-[18px] font-bold">
                Pemindaian gagal dijalankan
              </p>
              <p className="mt-1 break-words">{error}</p>
            </div>
          )}

          {loading && (
            <div className="rounded-[24px] border border-line bg-white p-8">
              <p className="font-heading text-[22px] font-bold text-ink">
                Sedang menjalankan patroli untuk {brandName || "merek"}...
              </p>
              <p className="mt-2 text-[15px] text-muted">
                Sistem sedang membuka situs resmi sebagai pembanding, mencari kandidat melalui metode yang dipilih, meng-crawl halaman kandidat dengan Playwright, lalu menilai risiko secara multimodal dengan Gemini.
              </p>
              <p className="mt-4 text-[14px] font-semibold text-brand">
                Waktu berjalan: {elapsedSec} detik (biasanya 15 sampai 45 detik tergantung jumlah kandidat)
              </p>
            </div>
          )}

          {!loading && !result && !error && (
            <div className="rounded-[24px] border border-line bg-white p-8">
              <h2 className="font-heading text-[24px] font-bold text-ink">
                Belum ada hasil patroli
              </h2>
              <p className="mt-2 max-w-xl text-[15px] text-muted">
                Isi nama merek dan URL resmi di formulir sebelah kiri, atau klik{" "}
                <strong className="text-ink">Isi contoh HMNS</strong> untuk langsung mencoba pemindaian ke internet sungguhan.
              </p>
              <ul className="mt-5 space-y-2 text-[14px] text-muted">
                <li>
                  1. Situs resmi di-crawl lebih dulu untuk baseline teks, harga, dan screenshot.
                </li>
                <li>
                  2. Discovery mencari domain typosquat aktif (DNS) dan hasil pencarian web.
                </li>
                <li>
                  3. Setiap kandidat dinilai pada 4 dimensi risiko (domain, visual, harga, kontak).
                </li>
              </ul>
            </div>
          )}

          {result && (
            <>
              {/* Ringkasan Eksekusi */}
              <div className="rounded-[24px] border border-line bg-white p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading text-[26px] font-bold text-ink">
                      Ringkasan: {result.summary.brand_name}
                    </h2>
                    <p className="mt-0.5 text-[14px] text-muted">
                      Model: <strong className="text-ink">{result.summary.model}</strong> · Durasi:{" "}
                      <strong className="text-ink">
                        {(result.summary.duration_ms / 1000).toFixed(1)} detik
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRawJson((v) => !v)}
                      className="min-h-[44px] cursor-pointer rounded-xl border border-[#d0d5dd] bg-white px-3.5 py-2 text-[14px] font-semibold text-ink transition hover:bg-chip"
                    >
                      {showRawJson ? "Sembunyikan JSON" : "Lihat JSON Mentah"}
                    </button>
                    <button
                      type="button"
                      onClick={downloadJson}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#d0d5dd] bg-white px-3.5 py-2 text-[14px] font-semibold text-ink transition hover:bg-chip"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Unduh JSON
                    </button>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
                  <div>
                    <dt className="text-[13px] text-muted">Kandidat ditemukan</dt>
                    <dd className="mt-1 font-heading text-[28px] font-bold text-ink">
                      {result.summary.candidates_discovered}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-muted">Berhasil diperiksa</dt>
                    <dd className="mt-1 font-heading text-[28px] font-bold text-ink">
                      {result.summary.candidates_screened}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-muted">Pelanggaran (≥ {minRiskScore})</dt>
                    <dd className="mt-1 font-heading text-[28px] font-bold text-brand">
                      {result.summary.infringements_found}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-muted">Gagal diakses</dt>
                    <dd className="mt-1 font-heading text-[28px] font-bold text-muted">
                      {result.summary.unreachable_count}
                    </dd>
                  </div>
                </dl>

                {/* Sumber Discovery */}
                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-[13px] font-semibold text-muted">
                    Sumber discovery:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.keys(result.summary.discovery_sources || {}).length > 0 ? (
                      Object.entries(result.summary.discovery_sources).map(
                        ([src, count]) => (
                          <span
                            key={src}
                            className="rounded-lg bg-chip px-2.5 py-1 text-[13px] font-medium text-ink"
                          >
                            {src}: {count}
                          </span>
                        )
                      )
                    ) : (
                      <span className="text-[13px] text-muted">
                        Tidak ada kandidat ditemukan dari sumber yang dipilih.
                      </span>
                    )}
                  </div>
                </div>

                {/* Profil Resmi Terekstrak */}
                {result.official_profile_extracted &&
                  Object.keys(result.official_profile_extracted).length > 0 && (
                    <div className="mt-5 border-t border-line pt-4">
                      <p className="text-[13px] font-semibold text-muted">
                        Baseline Situs Resmi (official_profile_extracted)
                      </p>
                      <div className="mt-2 space-y-1 text-[14px] text-ink">
                        {result.official_profile_extracted.title && (
                          <p className="font-semibold">
                            {result.official_profile_extracted.title}
                          </p>
                        )}
                        {result.official_profile_extracted.url && (
                          <p className="break-all text-muted">
                            {result.official_profile_extracted.url} (HTTP{" "}
                            {result.official_profile_extracted.http_status ?? "-"})
                          </p>
                        )}
                        {result.official_profile_extracted.error && (
                          <p className="text-brand-dark">
                            Error crawl resmi: {result.official_profile_extracted.error}
                          </p>
                        )}
                        {result.official_profile_extracted.page_signals &&
                          result.official_profile_extracted.page_signals.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {result.official_profile_extracted.page_signals.map(
                                (sig) => (
                                  <span
                                    key={sig}
                                    className="rounded-md bg-page px-2 py-0.5 text-[12px] text-muted"
                                  >
                                    {sig}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                {showRawJson && (
                  <pre className="mt-5 max-h-[420px] overflow-auto rounded-xl bg-ink p-4 text-[12px] text-white">
                    {JSON.stringify(
                      {
                        ...result,
                        findings: result.findings.map((f) => ({
                          ...f,
                          screenshot_base64: f.screenshot_base64
                            ? `[base64 PNG, ${f.screenshot_base64.length} chars]`
                            : null,
                        })),
                      },
                      null,
                      2
                    )}
                  </pre>
                )}
              </div>

              {/* Filter Hasil */}
              {result.findings.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-heading text-[22px] font-bold text-ink">
                    Daftar Temuan ({filteredFindings.length} dari {result.findings.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px] font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={onlyInfringements}
                        onChange={(e) => setOnlyInfringements(e.target.checked)}
                        className="h-4 w-4 cursor-pointer accent-brand"
                      />
                      Hanya pelanggaran
                    </label>
                    <label htmlFor="verdict_filter" className="sr-only">
                      Filter klasifikasi
                    </label>
                    <select
                      id="verdict_filter"
                      value={verdictFilter}
                      onChange={(e) => setVerdictFilter(e.target.value)}
                      className="min-h-[44px] cursor-pointer rounded-xl border border-[#d0d5dd] bg-white px-3 py-1.5 text-[14px] text-ink"
                    >
                      <option value="all">Semua klasifikasi</option>
                      {availableVerdicts.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Daftar Finding */}
              {filteredFindings.length === 0 ? (
                <div className="rounded-[24px] border border-line bg-white p-7 text-[15px] text-muted">
                  {result.findings.length === 0
                    ? "Tidak ada kandidat ditemukan untuk parameter ini. Coba tambah kata kunci produk, aktifkan semua metode checks, atau pastikan SERPER_API_KEY terisi untuk jangkauan Google lebih luas."
                    : "Tidak ada temuan yang cocok dengan filter saat ini. Coba nonaktifkan filter untuk melihat semua hasil."}
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredFindings.map((f) => {
                    const tone = scoreTone(f.risk_score, f.verdict);
                    return (
                      <article
                        key={`${f.host}-${f.url}`}
                        className="rounded-[24px] border border-line bg-white p-6"
                      >
                        {/* Header Temuan */}
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-heading text-[22px] font-bold text-ink">
                                {f.host}
                              </h3>
                              <span
                                className={`rounded-lg px-2.5 py-0.5 text-[13px] font-semibold ${tone.badge}`}
                              >
                                {f.verdict_label} ({f.verdict})
                              </span>
                              {f.is_infringement && (
                                <span className="rounded-lg bg-brand px-2.5 py-0.5 text-[12px] font-semibold text-white">
                                  Pelanggaran
                                </span>
                              )}
                            </div>
                            <a
                              href={f.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 break-all text-[14px] font-medium text-brand hover:underline"
                            >
                              {f.url}
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            </a>
                          </div>

                          <div className="text-right">
                            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                              Skor Risiko
                            </p>
                            <p className="font-heading text-[32px] font-bold leading-none text-ink">
                              {f.risk_score}
                              <span className="text-[16px] font-normal text-muted">
                                /100
                              </span>
                            </p>
                            <p className="mt-1 text-[12px] text-muted">
                              Keyakinan: {f.confidence}
                            </p>
                          </div>
                        </div>

                        {/* Breakdown 4 Dimensi */}
                        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
                          {[
                            { label: "Kemiripan Domain", val: f.breakdown.domain_similarity },
                            { label: "Peniruan Visual", val: f.breakdown.visual_brand_copy },
                            { label: "Anomali Harga", val: f.breakdown.price_offer_anomaly },
                            { label: "Kontak/Identitas", val: f.breakdown.identity_contact_mismatch },
                          ].map((dim) => (
                            <div key={dim.label}>
                              <div className="flex items-center justify-between text-[12px]">
                                <span className="text-muted">{dim.label}</span>
                                <span className="font-semibold text-ink">
                                  {dim.val}/25
                                </span>
                              </div>
                              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-chip">
                                <div
                                  className={`h-full rounded-full ${tone.bar}`}
                                  style={{ width: `${Math.min(100, (dim.val / 25) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Penawaran, Alasan Laporan, Rekomendasi */}
                        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
                          <div>
                            <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                              Alasan Penilaian AI
                            </p>
                            {f.reasons.length > 0 ? (
                              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[14px] text-ink">
                                {f.reasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-[14px] text-muted">Tidak ada catatan.</p>
                            )}
                          </div>

                          <div className="space-y-2.5 text-[14px]">
                            {f.offer && (
                              <div>
                                <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                                  Penawaran Terdeteksi
                                </p>
                                <p className="mt-0.5 text-ink">{f.offer}</p>
                              </div>
                            )}
                            {f.report_reason && (
                              <div>
                                <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                                  Alasan Laporan
                                </p>
                                <p className="mt-0.5 text-ink">{f.report_reason}</p>
                              </div>
                            )}
                            {f.recommended_action && (
                              <div>
                                <p className="text-[12px] font-bold uppercase tracking-wide text-muted">
                                  Rekomendasi Tindakan
                                </p>
                                <p className="mt-0.5 font-medium text-ink">
                                  {f.recommended_action}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Sinyal & Metadata Teknis */}
                        <div className="mt-4 space-y-2.5 border-t border-line pt-4 text-[13px]">
                          {(f.evidence_signals.length > 0 || f.page_signals.length > 0) && (
                            <div className="flex flex-wrap gap-1.5">
                              {f.evidence_signals.map((sig) => (
                                <span
                                  key={`ev-${sig}`}
                                  className="rounded-md bg-brand-tint px-2 py-0.5 font-medium text-brand-dark"
                                >
                                  {sig}
                                </span>
                              ))}
                              {f.page_signals.map((sig) => (
                                <span
                                  key={`pg-${sig}`}
                                  className="rounded-md bg-chip px-2 py-0.5 text-[#475467]"
                                >
                                  {sig}
                                </span>
                              ))}
                            </div>
                          )}

                          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-muted">
                            <div>
                              <dt className="inline font-semibold text-ink">Sumber: </dt>
                              <dd className="inline">{f.discovered_via}</dd>
                            </div>
                            <div>
                              <dt className="inline font-semibold text-ink">HTTP: </dt>
                              <dd className="inline">{f.http_status ?? "-"}</dd>
                            </div>
                            <div>
                              <dt className="inline font-semibold text-ink">IP: </dt>
                              <dd className="inline">{f.ip_address ?? "-"}</dd>
                            </div>
                            <div>
                              <dt className="inline font-semibold text-ink">Waktu: </dt>
                              <dd className="inline">
                                {new Date(f.checked_at).toLocaleString("id-ID")}
                              </dd>
                            </div>
                            {f.screenshot_sha256 && (
                              <div className="w-full break-all">
                                <dt className="inline font-semibold text-ink">SHA256: </dt>
                                <dd className="inline font-mono text-[12px]">
                                  {f.screenshot_sha256}
                                </dd>
                              </div>
                            )}
                            {f.error && (
                              <div className="w-full text-brand-dark">
                                <dt className="inline font-semibold">Error: </dt>
                                <dd className="inline">{f.error}</dd>
                              </div>
                            )}
                          </dl>
                        </div>

                        {/* Screenshot Bukti */}
                        {f.screenshot_base64 && (
                          <div className="mt-4 border-t border-line pt-4">
                            <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted">
                              Bukti Screenshot Halaman
                            </p>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`data:image/png;base64,${f.screenshot_base64}`}
                              alt={`Screenshot halaman ${f.host}`}
                              width={1280}
                              height={800}
                              loading="lazy"
                              className="h-auto w-full rounded-xl border border-line"
                            />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
