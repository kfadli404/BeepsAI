"use client";
// Penyimpanan lokal (localStorage). Sesuai desain: akun, riwayat dan laporan
// disimpan di browser perangkat ini, bukan di server.

import { useSyncExternalStore } from "react";
import { type Breakdown, type Kind, type Level, type ScoreResult, sha256Hex } from "./domain";

const KEY = "beeps.v1";

export type User = { id: string; name: string; email: string; salt: string; hash: string };
export type Brand = {
  id: string;
  name: string;
  official: string;
  price: number;
  logo?: string; // data URL
  partners: string[];
  keywords: string[];
};
export type FindingStatus = "Menunggu" | "Dilaporkan" | "Mitra" | "Diabaikan" | "Domain resmi" | "Mitra terdaftar";
export type Finding = {
  id: string;
  brandId: string;
  scanId: string;
  domain: string;
  score: number;
  level: Level;
  verdict: string;
  kind: Kind;
  breakdown: Breakdown;
  status: FindingStatus;
  createdAt: string;
};
export type Scan = {
  id: string;
  brandId: string;
  type: "Advanced Search" | "Pindai Gratis";
  domains: number;
  findings: number;
  createdAt: string;
};
export type Report = {
  id: string;
  findingId: string;
  brandId: string;
  brandName: string;
  official: string;
  domain: string;
  score: number;
  level: Level;
  verdict: string;
  breakdown: Breakdown;
  createdAt: string;
  recheckedAt?: string;
  recheckVerdict?: string;
  evidence: { json: string; sha256: string };
};
export type UserData = { brands: Brand[]; activeBrandId: string | null; scans: Scan[]; findings: Finding[]; reports: Report[] };
export type Pending = { official: string; target: string; result: ScoreResult; at: string };
export type DB = { users: User[]; session: string | null; data: Record<string, UserData>; pending: Pending | null };

const EMPTY: DB = { users: [], session: null, data: {}, pending: null };
const emptyData = (): UserData => ({ brands: [], activeBrandId: null, scans: [], findings: [], reports: [] });
const uid = () => crypto.randomUUID();

// ---------- dasar ----------
let cacheRaw: string | null | undefined;
let cacheDb: DB = EMPTY;
const listeners = new Set<() => void>();

function read(): DB {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* penyimpanan diblokir */
  }
  if (raw === cacheRaw) return cacheDb;
  cacheRaw = raw;
  try {
    cacheDb = raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<DB>) } : EMPTY;
  } catch {
    cacheDb = EMPTY;
  }
  return cacheDb;
}

function write(db: DB) {
  const raw = JSON.stringify(db);
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    /* penuh atau diblokir; data tetap di memori sampai dimuat ulang */
  }
  cacheRaw = raw;
  cacheDb = db;
  listeners.forEach((l) => l());
}

function mutate(fn: (db: DB) => void) {
  const db: DB = JSON.parse(JSON.stringify(read()));
  fn(db);
  write(db);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** null = belum siap (server / sebelum hidrasi). */
export function useDB(): DB | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

// ---------- turunan ----------
export function getUser(db: DB): User | null {
  return db.users.find((u) => u.id === db.session) ?? null;
}
export function getData(db: DB): UserData | null {
  return db.session ? db.data[db.session] ?? emptyData() : null;
}
export function getActiveBrand(d: UserData | null): Brand | null {
  if (!d) return null;
  return d.brands.find((b) => b.id === d.activeBrandId) ?? d.brands[0] ?? null;
}
/** Antrean tinjauan: skor >= 60 yang masih menunggu, tiap domain sekali, skor tertinggi dulu. */
export function queueOf(d: UserData, brandId: string): Finding[] {
  const seen = new Set<string>();
  return d.findings
    .filter((f) => f.brandId === brandId && f.status === "Menunggu" && f.score >= 60)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((f) => (seen.has(f.domain) ? false : (seen.add(f.domain), true)))
    .sort((a, b) => b.score - a.score);
}

// ---------- akun ----------
async function hashPw(salt: string, pw: string) {
  return sha256Hex(salt + ":" + pw);
}

export async function register(name: string, email: string, password: string): Promise<string | null> {
  const mail = email.trim().toLowerCase();
  if (read().users.some((u) => u.email === mail)) return "Email ini sudah terdaftar di perangkat ini. Silakan masuk.";
  const salt = uid();
  const hash = await hashPw(salt, password);
  const id = uid();
  mutate((db) => {
    db.users.push({ id, name: name.trim(), email: mail, salt, hash });
    db.data[id] = emptyData();
    db.session = id;
  });
  return null;
}

export async function login(email: string, password: string): Promise<string | null> {
  const mail = email.trim().toLowerCase();
  const u = read().users.find((x) => x.email === mail);
  if (!u || (await hashPw(u.salt, password)) !== u.hash) return "Email atau kata sandi salah.";
  mutate((db) => {
    db.session = u.id;
  });
  return null;
}

/** Penanda sedang keluar: penjaga ruang kerja tidak boleh memaksa ke halaman Masuk. */
export const leaving = { on: false };

export function logout() {
  leaving.on = true;
  setTimeout(() => (leaving.on = false), 1500);
  mutate((db) => {
    db.session = null;
  });
}

// ---------- merek ----------
export type BrandInput = Omit<Brand, "id">;

export function addBrand(input: BrandInput): string {
  const id = uid();
  mutate((db) => {
    const d = (db.data[db.session!] ??= emptyData());
    d.brands.push({ id, ...input });
    d.activeBrandId = id;
  });
  return id;
}
export function updateBrand(id: string, input: BrandInput) {
  mutate((db) => {
    const b = db.data[db.session!]?.brands.find((x) => x.id === id);
    if (b) Object.assign(b, input);
  });
}
export function setActiveBrand(id: string) {
  mutate((db) => {
    const d = db.data[db.session!];
    if (d) d.activeBrandId = id;
  });
}
export function addPartner(brandId: string, host: string) {
  mutate((db) => {
    const b = db.data[db.session!]?.brands.find((x) => x.id === brandId);
    if (b && !b.partners.includes(host)) b.partners.push(host);
  });
}
export function removePartner(brandId: string, host: string) {
  mutate((db) => {
    const b = db.data[db.session!]?.brands.find((x) => x.id === brandId);
    if (b) b.partners = b.partners.filter((p) => p !== host);
  });
}

// ---------- pemindaian & temuan ----------
const DECIDED: FindingStatus[] = ["Dilaporkan", "Mitra", "Diabaikan"];

export function recordScan(brandId: string, type: Scan["type"], items: ScoreResult[]): string {
  const scanId = uid();
  const now = new Date().toISOString();
  mutate((db) => {
    const d = (db.data[db.session!] ??= emptyData());
    const valid = items.filter((i) => i.kind !== "invalid");
    const flagged = valid.filter((i) => i.kind === "suspect" && i.score >= 60).length;
    d.scans.unshift({ id: scanId, brandId, type, domains: items.length, findings: flagged, createdAt: now });
    for (const it of valid) {
      let status: FindingStatus =
        it.kind === "official" ? "Domain resmi" : it.kind === "partner" ? "Mitra terdaftar" : "Menunggu";
      if (status === "Menunggu") {
        const prev = d.findings.find((f) => f.brandId === brandId && f.domain === it.target && DECIDED.includes(f.status));
        if (prev) status = prev.status; // keputusan sebelumnya tetap berlaku
      }
      d.findings.push({
        id: uid(), brandId, scanId, domain: it.target, score: it.score, level: it.level, verdict: it.verdict,
        kind: it.kind, breakdown: it.breakdown, status, createdAt: now,
      });
    }
  });
  return scanId;
}

/** Keputusan berlaku untuk semua temuan dengan domain yang sama pada merek itu. */
function decide(d: UserData, brandId: string, domain: string, status: FindingStatus) {
  d.findings.filter((x) => x.brandId === brandId && x.domain === domain).forEach((x) => (x.status = status));
}

export function setFindingStatus(id: string, status: FindingStatus) {
  mutate((db) => {
    const d = db.data[db.session!];
    const f = d?.findings.find((x) => x.id === id);
    if (d && f) decide(d, f.brandId, f.domain, status);
  });
}

export function createReport(f: Finding, brand: Brand, evidence: Report["evidence"]): string {
  const id = uid();
  mutate((db) => {
    const d = db.data[db.session!];
    if (!d) return;
    decide(d, brand.id, f.domain, "Dilaporkan");
    d.reports.unshift({
      id, findingId: f.id, brandId: brand.id, brandName: brand.name, official: brand.official, domain: f.domain,
      score: f.score, level: f.level, verdict: f.verdict, breakdown: f.breakdown, createdAt: new Date().toISOString(), evidence,
    });
  });
  return id;
}

export function markPartner(f: Finding, brand: Brand) {
  mutate((db) => {
    const d = db.data[db.session!];
    if (!d) return;
    const b = d.brands.find((x) => x.id === brand.id);
    if (b && !b.partners.includes(f.domain)) b.partners.push(f.domain);
    decide(d, brand.id, f.domain, "Mitra");
  });
}

export function recheckReport(id: string, r: ScoreResult) {
  mutate((db) => {
    const rep = db.data[db.session!]?.reports.find((x) => x.id === id);
    if (rep) {
      rep.recheckedAt = new Date().toISOString();
      rep.recheckVerdict = r.verdict;
    }
  });
}

// ---------- Pindai Gratis yang menunggu disimpan ----------
export function setPending(p: Pending | null) {
  mutate((db) => {
    db.pending = p;
  });
}

/** Setelah masuk: simpan hasil Pindai Gratis ke merek yang domain resminya sama (jika ada). */
export function applyPending() {
  const db = read();
  const p = db.pending;
  if (!p || !db.session) return;
  const d = db.data[db.session];
  const brand = d?.brands.find((b) => b.official === p.result.official);
  if (brand) recordScan(brand.id, "Pindai Gratis", [p.result]);
  setPending(null);
}

export function resetAll() {
  write(EMPTY);
}
export const snapshot = read;

/** Ruang kerja aktif (null sebelum data siap atau belum punya merek). */
export function useWS(): { d: UserData; brand: Brand } | null {
  const db = useDB();
  const d = db ? getData(db) : null;
  const brand = getActiveBrand(d);
  return d && brand ? { d, brand } : null;
}
