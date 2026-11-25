import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Download, Heart, ImagePlus, LoaderCircle, RefreshCw, Sparkles, X, Upload, Wand2, Lock, Clock, XCircle, FlipHorizontal, Move, Trash2, Ban } from "lucide-react";
import { StripCanvas } from "./frames/StripCanvas";
import { ALL_FRAMES, FRAMES, STRIP_H, STRIP_W, renderStrip, type FrameId } from "./frames/photoFrames";
import { CollectionPicker } from "./collection/CollectionPicker";
import { lookedPhoto, processLook } from "./collection/looks";
import type { LookId, MoodId } from "./collection/catalog";
import { getFaceTracker, type FaceTracker, type FacePose } from "./ar/faceTracker";
import { AR_FILTERS, assetUrl, drawArFilter, loadFilterAssets, type ArFilterId } from "./ar/arFilters";

const API = import.meta.env.VITE_API_BASE || "http://localhost:3001/api";
type Shot = { blob: Blob; url: string };
type PayStatus = "UNPAID" | "WAITING" | "REJECTED" | "APPROVED";
// Status dari backend (payments.status) -> status di UI. APPROVED hanya dari VERIFIED.
function mapPayStatus(status: string | undefined): PayStatus {
  if (status === "VERIFIED") return "APPROVED";
  if (status === "PROOF_SUBMITTED") return "WAITING";
  if (status === "REJECTED") return "REJECTED";
  return "UNPAID";
}
const PAY_COPY: Record<PayStatus, { label: string; text: string }> = {
  UNPAID: { label: "Belum dibayar", text: "Scan QRIS, bayar Rp15.000, lalu kirim bukti pembayaran." },
  WAITING: { label: "Menunggu konfirmasi", text: "Bukti pembayaranmu sedang diperiksa admin. Status diperbarui otomatis, tidak perlu menutup halaman ini." },
  REJECTED: { label: "Ditolak", text: "Bukti pembayaran belum dapat diverifikasi. Silakan kirim ulang bukti yang benar." },
  APPROVED: { label: "Disetujui", text: "Pembayaran sudah dikonfirmasi admin. Photostrip-mu siap diunduh." }
};
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PROOF_MAX_MB = 8;
const PHOTO_ASPECT = 4 / 3; // rasio preview kamera == rasio foto hasil capture
type WaifuTransform = { x: number; y: number; size: number; rotation: number; flip: boolean };
const clampPct = (v: number) => Math.min(100, Math.max(0, v));
// Potong frame kamera ke rasio preview (cover, tengah) -- sama persis dengan object-fit: cover.
function coverCrop(vw: number, vh: number, aspect: number) {
  if (vw / vh > aspect) { const sw = vh * aspect; return { sx: (vw - sw) / 2, sy: 0, sw, sh: vh }; }
  const sh = vw / aspect; return { sx: 0, sy: (vh - sh) / 2, sw: vw, sh };
}
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
}
// Transformasi sama dengan CSS preview: translate(-50%,-50%) rotate(r) scaleX(flip), lebar = size% dari lebar foto.
function drawWaifu(ctx: CanvasRenderingContext2D, img: HTMLImageElement, width: number, height: number, t: WaifuTransform) {
  const boxW = width * t.size / 100;
  const boxH = boxW * img.naturalHeight / img.naturalWidth;
  ctx.save();
  ctx.translate(width * t.x / 100, height * t.y / 100);
  ctx.rotate(t.rotation * Math.PI / 180);
  ctx.scale(t.flip ? -1 : 1, 1);
  ctx.drawImage(img, -boxW / 2, -boxH / 2, boxW, boxH);
  ctx.restore();
}
type FilterName = "Original" | "Soft" | "Warm" | "Mono";
const filters: Record<FilterName, string> = {
  Original: "none", Soft: "brightness(1.08) contrast(.92) saturate(.85)",
  Warm: "sepia(.18) saturate(1.18) brightness(1.04)", Mono: "grayscale(1) contrast(1.08)"
};

/* ---------- Dekorasi visual (SVG + CSS), murni tampilan ---------- */
const SKY_STARS = Array.from({ length: 34 }, (_, i) => ({
  x: `${(i * 37 + 11) % 100}%`, y: `${(i * 53 + 7) % 96}%`,
  s: `${2 + (i % 3)}px`, t: `${3 + (i % 5)}s`, d: `${-(i % 7) * 0.9}s`, plus: i % 6 === 0
}));
const SKY_PETALS = Array.from({ length: 14 }, (_, i) => ({
  x: `${(i * 29 + 5) % 100}%`, s: `${10 + (i % 4) * 4}px`, t: `${13 + (i % 6) * 2}s`, d: `${-(i * 1.7)}s`
}));

function Sky() {
  return <div className="sky" aria-hidden="true">
    {SKY_STARS.map((s, i) => <span key={`s${i}`} className={s.plus ? "sky-star plus" : "sky-star"} style={{ "--x": s.x, "--y": s.y, "--s": s.s, "--t": s.t, "--d": s.d } as React.CSSProperties} />)}
    {SKY_PETALS.map((p, i) => <span key={`p${i}`} className="sky-petal" style={{ "--x": p.x, "--s": p.s, "--t": p.t, "--d": p.d } as React.CSSProperties} />)}
  </div>;
}

function SvgDefs() {
  return <svg className="svg-defs" aria-hidden="true" focusable="false"><defs>
    <symbol id="sakura" viewBox="0 0 40 40">
      {[0, 72, 144, 216, 288].map(r => <path key={r} transform={`rotate(${r} 20 20)`} fill="currentColor" d="M20 20 C11 15 11 4 17.5 2 L20 5 L22.5 2 C29 4 29 15 20 20Z" />)}
      <circle cx="20" cy="20" r="3.4" fill="#ffe7a3" />
      {[0, 72, 144, 216, 288].map(r => <circle key={r} cx="20" cy="13.5" r="1" fill="#e8a14f" transform={`rotate(${r} 20 20)`} />)}
    </symbol>
  </defs></svg>;
}

function MoonMark() {
  return <svg viewBox="0 0 40 40" aria-hidden="true"><defs><mask id="brandMoon"><rect width="40" height="40" fill="#fff" /><circle cx="25" cy="15" r="12" fill="#000" /></mask></defs>
    <circle cx="19" cy="21" r="14" fill="#fff1b8" mask="url(#brandMoon)" />
    <path d="M31 6l1.4 3.1 3.1 1.4-3.1 1.4L31 15l-1.4-3.1-3.1-1.4 3.1-1.4z" fill="#ffb7d5" />
  </svg>;
}

function HeroMoon() {
  return <svg className="hero-moon" viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      <mask id="heroMoonMask"><rect width="200" height="200" fill="#fff" /><circle cx="125" cy="85" r="62" fill="#000" /></mask>
      <linearGradient id="heroMoonGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff8d6" /><stop offset="1" stopColor="#ffd88a" /></linearGradient>
    </defs>
    <circle cx="100" cy="100" r="70" fill="url(#heroMoonGrad)" mask="url(#heroMoonMask)" />
    <g transform="translate(56 126) rotate(-31)">
      <path d="M-11 -2 Q-8 -6 -5 -2" stroke="#7a4a63" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M5 -2 Q8 -6 11 -2" stroke="#7a4a63" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <ellipse cx="-12" cy="4" rx="4" ry="2.6" fill="#ffa6c4" opacity=".8" />
      <ellipse cx="12" cy="4" rx="4" ry="2.6" fill="#ffa6c4" opacity=".8" />
      <path d="M-3 4 Q0 8 3 4" stroke="#7a4a63" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
    <path d="M150 28l2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6z" fill="#fff" opacity=".9" />
  </svg>;
}

function HeroBranch() {
  const flowers: [number, number, number, string][] = [[250, 30, 38, "#ffb7d5"], [200, 52, 34, "#ffd9ea"], [160, 24, 30, "#f58fc0"], [152, 112, 40, "#ffb7d5"], [100, 148, 34, "#ffd9ea"], [182, 166, 30, "#ffb7d5"], [270, 80, 24, "#ffd9ea"]];
  return <svg className="hero-branch" viewBox="0 0 300 200" aria-hidden="true">
    <g fill="none" stroke="#8a6192" strokeLinecap="round">
      <path d="M300 18 C230 30 190 62 150 112 C130 136 100 150 70 150" strokeWidth="5" />
      <path d="M215 46 C200 26 180 20 160 24" strokeWidth="3.5" />
      <path d="M165 96 C160 130 170 150 182 166" strokeWidth="3" />
      <path d="M262 26 C268 50 272 64 270 80" strokeWidth="3" />
    </g>
    {flowers.map(([x, y, s, c], i) => <use key={i} href="#sakura" x={x - s / 2} y={y - s / 2} width={s} height={s} style={{ color: c }} />)}
    <circle cx="120" cy="136" r="4" fill="#f58fc0" /><circle cx="208" cy="20" r="3.5" fill="#ffb7d5" />
  </svg>;
}

function Mascot({ size = 90 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="-60 -60 120 120" aria-hidden="true">
    <path d="M0,-48 L12.93,-17.8 L45.65,-14.83 L20.92,6.8 L28.21,38.83 L0,22 L-28.21,38.83 L-20.92,6.8 L-45.65,-14.83 L-12.93,-17.8 Z" fill="#fff1b8" stroke="#fff1b8" strokeWidth="12" strokeLinejoin="round" />
    <ellipse cx="-9" cy="-3" rx="3.4" ry="4.4" fill="#4a2f5e" /><ellipse cx="9" cy="-3" rx="3.4" ry="4.4" fill="#4a2f5e" />
    <circle cx="-8" cy="-4.6" r="1.3" fill="#fff" /><circle cx="10" cy="-4.6" r="1.3" fill="#fff" />
    <ellipse cx="-17" cy="5" rx="5" ry="3" fill="#ffa6c4" opacity=".85" /><ellipse cx="17" cy="5" rx="5" ry="3" fill="#ffa6c4" opacity=".85" />
    <path d="M-4 5 Q-2 10 0 6.5 Q2 10 4 5" stroke="#4a2f5e" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>;
}

function PhotoArtBack() {
  return <svg viewBox="0 0 186 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="paBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2d78" /><stop offset=".6" stopColor="#7a5fc4" /><stop offset="1" stopColor="#f5a6cf" /></linearGradient></defs>
    <rect width="186" height="220" fill="url(#paBack)" />
    {[[30, 30], [150, 24], [110, 60], [46, 80], [160, 96]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.6 : 2.2} fill="#fff" opacity=".9" />)}
    <circle cx="140" cy="62" r="20" fill="#fff1b8" opacity=".95" />
    <path d="M0 190 C40 165 80 185 120 170 C150 160 170 170 186 165 L186 220 L0 220Z" fill="#3a2c7a" opacity=".85" />
    <use href="#sakura" x="14" y="150" width="34" height="34" style={{ color: "#ffb7d5" }} />
    <use href="#sakura" x="120" y="132" width="26" height="26" style={{ color: "#ffd9ea" }} />
  </svg>;
}

function PhotoArtFront() {
  return <svg viewBox="0 0 186 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="paFront" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd3e8" /><stop offset=".55" stopColor="#c9b8ff" /><stop offset="1" stopColor="#6f7bd6" /></linearGradient></defs>
    <rect width="186" height="220" fill="url(#paFront)" />
    <use href="#sakura" x="8" y="10" width="44" height="44" style={{ color: "#fff" }} opacity=".75" />
    <use href="#sakura" x="136" y="150" width="36" height="36" style={{ color: "#fff" }} opacity=".7" />
    <path d="M150 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff" />
    <g transform="translate(93 112)"><g transform="scale(1.35)"><path d="M0,-48 L12.93,-17.8 L45.65,-14.83 L20.92,6.8 L28.21,38.83 L0,22 L-28.21,38.83 L-20.92,6.8 L-45.65,-14.83 L-12.93,-17.8 Z" fill="#fff1b8" stroke="#fff1b8" strokeWidth="12" strokeLinejoin="round" />
      <ellipse cx="-9" cy="-3" rx="3.4" ry="4.4" fill="#4a2f5e" /><ellipse cx="9" cy="-3" rx="3.4" ry="4.4" fill="#4a2f5e" />
      <circle cx="-8" cy="-4.6" r="1.3" fill="#fff" /><circle cx="10" cy="-4.6" r="1.3" fill="#fff" />
      <ellipse cx="-17" cy="5" rx="5" ry="3" fill="#ffa6c4" opacity=".85" /><ellipse cx="17" cy="5" rx="5" ry="3" fill="#ffa6c4" opacity=".85" />
      <path d="M-4 5 Q-2 10 0 6.5 Q2 10 4 5" stroke="#4a2f5e" strokeWidth="2" fill="none" strokeLinecap="round" /></g></g>
  </svg>;
}

/* ---------- Diagnostik request API (hanya untuk alur simpan foto saat Checkout) ---------- */
type ApiErrorKind = "offline" | "config" | "timeout" | "cors" | "network" | "http" | "invalid";
class ApiError extends Error {
  constructor(message: string, public kind: ApiErrorKind, public status?: number) { super(message); this.name = "ApiError"; }
}
// Pesan untuk pengguna: hanya penyebab umum + kode HTTP. Isi respons server tidak pernah ditampilkan (hanya ke console).
function httpErrorText(status: number): string {
  if (status === 400) return `data tidak valid (HTTP 400).`;
  if (status === 401 || status === 403) return `akses ditolak oleh server (HTTP ${status}).`;
  if (status === 404) return `layanan tidak ditemukan (HTTP 404). Alamat server mungkin salah.`;
  if (status === 409) return `status sesi tidak sesuai (HTTP 409). Coba ulangi dari awal.`;
  if (status === 413) return `ukuran foto terlalu besar (HTTP 413).`;
  if (status === 429) return `terlalu banyak permintaan (HTTP 429). Tunggu sebentar lalu coba lagi.`;
  if (status === 502 || status === 503 || status === 504) return `server sedang tidak tersedia atau sibuk (HTTP ${status}). Coba lagi sebentar lagi.`;
  if (status >= 500) return `terjadi kesalahan pada server (HTTP ${status}). Coba lagi nanti.`;
  return `permintaan ditolak (HTTP ${status}).`;
}
// Fetch dengan batas waktu (server gratis di Render bisa butuh puluhan detik untuk bangun).
async function timedFetch(url: string, init: RequestInit, ms: number): Promise<{ res?: Response; timedOut: boolean; error?: unknown }> {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), ms);
  try { return { res: await fetch(url, { ...init, signal: ctrl.signal }), timedOut: false }; }
  catch (error) { return { timedOut: ctrl.signal.aborted, error }; }
  finally { clearTimeout(timer); }
}
// Browser menyamarkan kegagalan CORS dan jaringan menjadi error yang sama. Request "no-cors" ke /health tetap
// berhasil (opaque) selama server terjangkau, jadi bisa membedakan "server tidak terjangkau" vs "diblokir CORS".
async function serverReachable(): Promise<boolean> {
  const r = await timedFetch(`${API}/health`, { mode: "no-cors", cache: "no-store" }, 8000); return !!r.res;
}
async function databaseDown(): Promise<boolean> {
  const r = await timedFetch(`${API}/health`, { cache: "no-store" }, 8000);
  if (!r.res) return false;
  try { return (await r.res.json())?.database === "unavailable"; } catch { return false; }
}
async function apiRequest(url: string, init: RequestInit, step: string, timeoutMs = 45000): Promise<Response> {
  const r = await timedFetch(url, init, timeoutMs);
  if (r.res?.ok) return r.res;
  if (r.res) {
    const status = r.res.status; let serverMsg = "";
    try { serverMsg = String((await r.res.clone().json())?.error ?? ""); } catch { /* bukan JSON */ }
    console.error(`[API] ${init.method || "GET"} ${url} -> HTTP ${status}`, serverMsg);
    let text = httpErrorText(status);
    if ((status === 500 || status === 503) && await databaseDown()) text = `server aktif tetapi tidak dapat mengakses penyimpanan data (HTTP ${status}). Hubungi admin Hoshi Studio.`;
    throw new ApiError(`${step} gagal: ${text}`, "http", status);
  }
  console.error(`[API] ${init.method || "GET"} ${url} -> tidak ada respons`, r.error);
  if (r.timedOut) throw new ApiError(`${step} gagal: server terlalu lama merespons. Server mungkin sedang bangun dari mode tidur, tunggu sebentar lalu coba lagi.`, "timeout");
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new ApiError(`${step} gagal: perangkatmu sedang offline. Periksa koneksi internet.`, "offline");
  if (/^https?:\/\/localhost/.test(API) && typeof location !== "undefined" && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) throw new ApiError(`${step} gagal: alamat server belum dikonfigurasi pada versi aplikasi ini. Hubungi admin Hoshi Studio.`, "config");
  if (await serverReachable()) throw new ApiError(`${step} gagal: permintaan diblokir kebijakan akses browser (CORS). Hubungi admin Hoshi Studio.`, "cors");
  throw new ApiError(`${step} gagal: tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.`, "network");
}

function PaymentStatusCard({ status, reason, checking, error, canRefresh, onRefresh }: { status: PayStatus; reason: string | null; checking: boolean; error: string | null; canRefresh: boolean; onRefresh: () => void }) {
  const copy = PAY_COPY[status];
  const Icon = status === "APPROVED" ? Check : status === "REJECTED" ? XCircle : Clock;
  return <div className="pay-status" data-status={status} role="status" aria-live="polite">
    <div className="pay-status-head"><span className="pay-status-icon"><Icon size={18}/></span><div><small>STATUS PEMBAYARAN</small><strong>{copy.label}</strong></div>
      {canRefresh && <button type="button" className="btn-icon" onClick={onRefresh} disabled={checking} aria-label="Periksa status pembayaran"><RefreshCw size={15} className={checking ? "spin" : undefined}/></button>}</div>
    <p>{status === "REJECTED" && reason ? `${copy.text} Alasan admin: ${reason}` : copy.text}</p>
    {error && <p className="pay-status-error">{error}</p>}
  </div>;
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [page, setPage] = useState<"home" | "studio" | "payment" | "success">("home");
  const [streamOn, setStreamOn] = useState(false);
  const [shots, setShots] = useState<Shot[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<FilterName>("Soft");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [message, setMessage] = useState("Momen kecilmu, bersinar selamanya.");
  const [payerName, setPayerName] = useState("");
  const [proofName, setProofName] = useState("");
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [payStatus, setPayStatus] = useState<PayStatus>("UNPAID");
  const [payReason, setPayReason] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payChecking, setPayChecking] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [qcStatus, setQcStatus] = useState<string | null>(null);
  const [waifuUrl, setWaifuUrl] = useState<string | null>(null);
  const [waifuName, setWaifuName] = useState("Karakter");
  const [waifuX, setWaifuX] = useState(76);
  const [waifuY, setWaifuY] = useState(62);
  const [waifuSize, setWaifuSize] = useState(26);
  const [waifuRotation, setWaifuRotation] = useState(0);
  const [waifuFlip, setWaifuFlip] = useState(false);
  const [dragging, setDragging] = useState(false);
  const arCanvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<FaceTracker | null>(null);
  const [arFilter, setArFilter] = useState<ArFilterId | "none">("none");
  const [arTab, setArTab] = useState<"modes" | "kawaii">("modes");
  const [arStatus, setArStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [faceFound, setFaceFound] = useState(false);
  const [frameId, setFrameId] = useState<FrameId>("basic");
  const [photoImgs, setPhotoImgs] = useState<HTMLImageElement[]>([]);
  // Koleksi tema: filter foto (look) dan frame dipilih terpisah. Look diterapkan ke salinan canvas; foto asli (blob) tidak berubah.
  const [look, setLook] = useState<LookId>("none");
  const [mood, setMood] = useState<MoodId | null>(null);
  const stripPhotos = useMemo(() => [0, 1, 2, 3].map(i => photoImgs[i] ? lookedPhoto(photoImgs[i], look) : null), [photoImgs, look]);
  // Decode foto hasil capture untuk preview photostrip (canvas). Foto asli (blob) tidak diubah.
  useEffect(() => {
    let alive = true;
    Promise.all(shots.map(s => loadImage(s.url))).then(imgs => { if (alive) setPhotoImgs(imgs); }).catch(() => { if (alive) setPhotoImgs([]); });
    return () => { alive = false; };
  }, [shots]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    shots.forEach(s => URL.revokeObjectURL(s.url));
    if (waifuUrl) URL.revokeObjectURL(waifuUrl);
  }, []);

  // Navigasi antar halaman me-remount <video>; sambungkan kembali stream kamera yang masih aktif.
  useEffect(() => {
    if (page === "studio" && streamOn && videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [page, streamOn]);

  // ---------- Anime AR Filters ----------
  // Muat model wajah (sekali, lazy) + aset PNG filter saat sebuah filter dipilih.
  useEffect(() => {
    if (arFilter === "none") { setArStatus("idle"); return; }
    let cancelled = false; setArStatus("loading");
    Promise.all([getFaceTracker(), loadFilterAssets(arFilter)]).then(([tracker]) => { trackerRef.current = tracker; if (!cancelled) setArStatus("ready"); })
      .catch(e => { console.error("[AR]", e); if (!cancelled) { setArStatus("error"); setArFilter("none"); setMessage("Filter AR belum bisa dimuat. Periksa koneksi internet lalu coba lagi."); } });
    return () => { cancelled = true; };
  }, [arFilter]);

  // Loop tracking + render overlay pada preview. Deteksi diatur adaptif (16–66 ms) agar kamera tetap lancar.
  useEffect(() => {
    const canvas = arCanvasRef.current; const tracker = trackerRef.current;
    if (page !== "studio" || arFilter === "none" || arStatus !== "ready" || !canvas || !tracker) { setFaceFound(false); return; }
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let raf = 0, lastVideoTime = -1, lastDetectAt = 0, avgMs = 20, lastSeen = 0, found = false; let pose: FacePose | null = null;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dpr = window.devicePixelRatio || 1; const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const now = performance.now(); const video = videoRef.current;
      if (video && streamOn && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime && now - lastDetectAt >= Math.min(66, Math.max(16, avgMs * 1.1))) {
        lastVideoTime = video.currentTime; lastDetectAt = now;
        const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight, PHOTO_ASPECT);
        const raw = tracker.detect(video, { vw: video.videoWidth, vh: video.videoHeight, sx, sy, sw, sh }, now);
        avgMs = avgMs * 0.8 + (performance.now() - now) * 0.2;
        if (raw) { pose = tracker.smooth(raw, now); lastSeen = now; } else if (now - lastSeen > 300) pose = null;
        if (found !== !!pose) { found = !!pose; setFaceFound(found); }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (pose && streamOn) drawArFilter(ctx, arFilter, pose, canvas.width, canvas.height, now / 1000);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, canvas.width, canvas.height); setFaceFound(false); };
  }, [page, arFilter, arStatus, streamOn]);

  // Ambil status pembayaran dari backend saat membuka halaman pembayaran/status.
  useEffect(() => { if (sessionId && (page === "payment" || page === "success")) void refreshPayment(); }, [sessionId, page]);
  // Selama menunggu admin, periksa status ke backend secara berkala.
  useEffect(() => {
    if (!sessionId || payStatus !== "WAITING") return;
    const timer = setInterval(() => { void refreshPayment(); }, 8000);
    return () => clearInterval(timer);
  }, [sessionId, payStatus]);

  async function refreshPayment() {
    if (!sessionId) return;
    setPayChecking(true);
    try {
      const res = await fetch(`${API}/sessions/${sessionId}/payment`);
      if (res.status === 404) { setPayStatus("UNPAID"); setPayReason(null); setPayError(null); }
      else if (res.ok) { const { payment } = await res.json(); setPayStatus(mapPayStatus(payment.status)); setPayReason(payment.rejection_reason ?? null); setPayError(null); }
      else throw new Error("status");
    } catch { setPayError("Status pembayaran belum bisa diperiksa. Coba lagi sebentar lagi."); }
    finally { setPayChecking(false); }
  }

  function chooseProof(file: File | null) {
    setPayError(null);
    if (!file) { setProofFile(null); setProofName(""); return; }
    if (!PROOF_TYPES.includes(file.type)) { setProofFile(null); setProofName(""); setPayError("Bukti pembayaran harus berupa gambar JPG, PNG, atau WebP."); return; }
    if (file.size > PROOF_MAX_MB * 1024 * 1024) { setProofFile(null); setProofName(""); setPayError(`Ukuran bukti pembayaran maksimal ${PROOF_MAX_MB} MB.`); return; }
    setProofFile(file); setProofName(file.name);
  }

  async function submitPayment() {
    if (!sessionId || !proofFile || payerName.trim().length < 2 || payBusy) return;
    setPayBusy(true); setPayError(null);
    try {
      const created = await fetch(`${API}/sessions/${sessionId}/payment`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payerName: payerName.trim() }) });
      if (!created.ok) throw new Error("Data pembayaran belum bisa dibuat. Periksa nama pembayar lalu coba lagi.");
      const form = new FormData(); form.append("proof", proofFile);
      const uploaded = await fetch(`${API}/sessions/${sessionId}/payment/proof`, { method: "POST", body: form });
      if (uploaded.status === 409) { await refreshPayment(); throw new Error("Pembayaran untuk sesi ini sudah diverifikasi."); }
      if (!uploaded.ok) throw new Error("Bukti pembayaran gagal dikirim. Pastikan file JPG, PNG, atau WebP maksimal 8 MB.");
      // Status "Menunggu konfirmasi" hanya setelah backend menerima bukti. Approved TIDAK diset di sini.
      setPayStatus("WAITING"); setPayReason(null); setPaymentSubmitted(true);
      setMessage("Bukti pembayaran terkirim. Menunggu pemeriksaan admin.");
      setPage("success");
    } catch (e) { setPayError(e instanceof Error ? e.message : "Bukti pembayaran gagal dikirim."); }
    finally { setPayBusy(false); }
  }

  async function checkout() {
    if (shots.length !== 4 || busy) return;
    if (sessionSaved && sessionId) { setPage("payment"); return; }
    const id = await createSessionAndUpload();
    if (id) setPage("payment");
  }

  function loadImageFile(file: File) {
    if (!file.type.startsWith("image/")) { setMessage("Pilih file gambar (PNG transparan paling bagus)."); return; }
    const url = URL.createObjectURL(file);
    if (waifuUrl) URL.revokeObjectURL(waifuUrl);
    setWaifuUrl(url); setWaifuName(file.name.replace(/\.[^.]+$/, ""));
    setMessage("Karakter ditambahkan! Seret di preview untuk memindahkannya.");
  }

  // Drag langsung di preview: posisi disimpan sebagai persen dari lebar/tinggi stage.
  function waifuPointerDown(e: React.PointerEvent<HTMLImageElement>) {
    if (busy) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { px: e.clientX, py: e.clientY, x: waifuX, y: waifuY }; setDragging(true);
  }
  function waifuPointerMove(e: React.PointerEvent<HTMLImageElement>) {
    const d = dragRef.current, stage = stageRef.current; if (!d || !stage) return;
    const r = stage.getBoundingClientRect();
    setWaifuX(clampPct(d.x + (e.clientX - d.px) / r.width * 100)); setWaifuY(clampPct(d.y + (e.clientY - d.py) / r.height * 100));
  }
  function waifuPointerEnd(e: React.PointerEvent<HTMLImageElement>) {
    dragRef.current = null; setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function waifuKeyDown(e: React.KeyboardEvent<HTMLImageElement>) {
    if (busy) return;
    const step = e.shiftKey ? 5 : 1;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = move[e.key]; if (!m) return;
    e.preventDefault(); setWaifuX(v => clampPct(v + m[0])); setWaifuY(v => clampPct(v + m[1]));
  }
  function resetWaifu() { setWaifuX(76); setWaifuY(62); setWaifuSize(26); setWaifuRotation(0); setWaifuFlip(false); }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStreamOn(true); setMessage("Kamera siap. Yuk ambil empat cut-mu!");
    } catch { setMessage("Akses kamera diblokir. Izinkan kamera di pengaturan browser, lalu coba lagi."); }
  }

  function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not create image")), "image/jpeg", .94));
  }

  async function takeFour() {
    if (!videoRef.current || !streamOn || busy) return;
    setBusy(true); setShots([]); setQcStatus(null); const captured: Shot[] = [];
    try {
      const waifuImg = waifuUrl ? await loadImage(waifuUrl) : null;
      for (let i = 0; i < 4; i++) {
        for (let n = 3; n >= 1; n--) { setCountdown(n); await new Promise(r => setTimeout(r, 850)); }
        setCountdown(0); await new Promise(r => setTimeout(r, 250));
        const video = videoRef.current; if (!video || video.videoWidth === 0) throw new Error("Kamera belum siap");
        // Foto = persis area yang terlihat di preview (4:3, mirror, filter), lalu waifu digambar di atasnya.
        const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight, PHOTO_ASPECT);
        const canvas = document.createElement("canvas"); canvas.width = Math.round(sw); canvas.height = Math.round(sh);
        const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas tidak tersedia");
        ctx.save(); ctx.translate(canvas.width, 0); ctx.scale(-1, 1); ctx.filter = filters[filter];
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height); ctx.restore();
        // Anime AR filter: deteksi pada frame yang sama dengan yang baru digambar, lalu gambar di atasnya (tanpa filter warna).
        if (arFilter !== "none" && arStatus === "ready" && trackerRef.current) {
          const nowMs = performance.now();
          const pose = trackerRef.current.detect(video, { vw: video.videoWidth, vh: video.videoHeight, sx, sy, sw, sh }, nowMs) ?? trackerRef.current.recent(nowMs, 600);
          if (pose) drawArFilter(ctx, arFilter, pose, canvas.width, canvas.height, nowMs / 1000);
        }
        if (waifuImg) drawWaifu(ctx, waifuImg, canvas.width, canvas.height, { x: waifuX, y: waifuY, size: waifuSize, rotation: waifuRotation, flip: waifuFlip });
        const blob = await canvasBlob(canvas);
        captured.push({ blob, url: URL.createObjectURL(blob) }); setShots([...captured]);
        setCountdown(null); if (i < 3) await new Promise(r => setTimeout(r, 900));
      }
      setMessage("Empat cut berhasil diambil! Lanjut Checkout ya ♡");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Gagal mengambil foto"); }
    finally { setCountdown(null); setBusy(false); }
  }

  async function createSessionAndUpload() {
    if (shots.length !== 4 || busy) return;
    setBusy(true); setMessage("Menyimpan foto dan menjalankan AI quality check…");
    try {
      const created = await apiRequest(`${API}/sessions`, { method: "POST" }, "Membuat sesi");
      const { session } = await created.json().catch(() => ({ session: null }));
      if (!session?.id) throw new ApiError("Membuat sesi gagal: respons server tidak dikenali. Hubungi admin Hoshi Studio.", "invalid");
      setSessionId(session.id);
      for (let i = 0; i < shots.length; i++) { const form = new FormData(); form.append("photo", shots[i].blob, `shot-${i + 1}.jpg`); await apiRequest(`${API}/sessions/${session.id}/photos/${i + 1}`, { method: "POST", body: form }, `Mengunggah foto ${i + 1}`, 60000); }
      const completed = await apiRequest(`${API}/sessions/${session.id}/complete`, { method: "POST" }, "Foto tersimpan, tetapi memulai AI quality check");
      const result = await completed.json().catch(() => ({})); setQcStatus(result.automationConfigured ? "PENDING" : "NOT_CONFIGURED"); setSessionSaved(true); setPayStatus("UNPAID"); setPayReason(null);
      setMessage(result.automationConfigured ? "Foto tersimpan. AI quality check sedang diantrekan." : "Foto tersimpan. AI QC (n8n) belum dikonfigurasi.");
      return session.id as string;
    } catch (e) { console.error("[Checkout]", e); setMessage(e instanceof Error ? e.message : "Foto belum bisa disimpan. Coba lagi."); return null; }
    finally { setBusy(false); }
  }

  async function downloadStrip() {
    // Unduhan hanya boleh jika backend sudah mengonfirmasi pembayaran (VERIFIED).
    if (!shots.length || payStatus !== "APPROVED") return;
    const bitmaps = await Promise.all(shots.map(s => createImageBitmap(s.blob)));
    const images = look === "none" ? bitmaps : bitmaps.map(b => processLook(b, look)); // filter yang sama dengan preview
    const canvas = document.createElement("canvas"); canvas.width = STRIP_W; canvas.height = STRIP_H;
    renderStrip(canvas.getContext("2d")!, frameId, images, 1); // renderer yang sama dengan preview
    bitmaps.forEach(im => im.close());
    const a = document.createElement("a"); a.download = `hoshi-studio-${frameId}${look === "none" ? "" : "-" + look}-${Date.now()}.png`; a.href = canvas.toDataURL("image/png"); a.click();
  }

  function reset() { if ((payStatus === "WAITING" || payStatus === "APPROVED") && !window.confirm("Foto dan status pembayaran sesi ini akan dilepas dari layar. Lanjutkan?")) return; shots.forEach(s => URL.revokeObjectURL(s.url)); setShots([]); setSessionId(null); setQcStatus(null); setSessionSaved(false); setPayStatus("UNPAID"); setPayReason(null); setPayError(null); setProofFile(null); setProofName(""); setPaymentSubmitted(false); setMessage("Siap untuk sesi foto berikutnya."); }

  return <main className="app-shell"><SvgDefs/><Sky/>
    <nav className="nav" aria-label="Navigasi utama"><button className="brand" onClick={() => setPage("home")} aria-label="Hoshi Studio, ke beranda"><span className="brand-mark"><MoonMark/></span><span>Hoshi <em>Studio</em></span></button>
      <div className="nav-links"><button className={page === "home" ? "nav-link active" : "nav-link"} onClick={() => setPage("home")}>Beranda</button><button className={page === "studio" ? "nav-link active" : "nav-link"} onClick={() => setPage("studio")}>Photobooth</button></div></nav>
    {page === "home" && <><section className="hero"><div className="hero-copy"><p className="eyebrow"><Sparkles size={14}/> PHOTOBOOTH ANIME · HOSHI STUDIO</p><h1>Abadikan momen,<br/><i>bersinar bersama bintang.</i></h1><p className="hero-text">Photobooth bernuansa anime Jepang di bawah langit malam penuh bintang dan sakura. Ambil 4 foto, pilih filter, lalu hadirkan karakter favoritmu.</p><div className="hero-tags"><span>♡ 4 CUT FOTO</span><span>✦ FILTER LEMBUT</span><span>✿ TAMBAH WAIFU</span></div><div className="hero-cta-row"><button className="btn-primary home-cta" onClick={() => setPage("studio")}>Mulai Foto <ChevronRight size={17}/></button><span className="hero-price">Hanya <strong>Rp15.000</strong> / sesi</span></div></div>
      <div className="hero-art" aria-hidden="true"><div className="hero-glow"/><HeroMoon/><div className="polaroid p-back"><div className="photo-art"><PhotoArtBack/></div></div><div className="polaroid p-front"><div className="photo-art"><PhotoArtFront/></div><small>setiap momen punya cahaya ✦</small></div><HeroBranch/><div className="tape">bintang kecilmu ♡</div><span className="sparkle s1">✦</span><span className="sparkle s2">✿</span><span className="sparkle s3">✧</span></div></section>
      <section className="feature-row" aria-label="Cara kerja"><article className="feature-card"><span className="feature-icon"><Camera size={22}/></span><span className="feature-step">LANGKAH 01</span><h3>Ambil 4 foto</h3><p>Nyalakan kamera, countdown berjalan otomatis, dan empat cut langsung siap.</p></article><article className="feature-card"><span className="feature-icon"><Wand2 size={22}/></span><span className="feature-step">LANGKAH 02</span><h3>Percantik gaya anime</h3><p>Pilih filter lembut, coba filter AR anime yang mengikuti wajahmu, lalu tambahkan waifu favoritmu dan atur posisinya dengan sekali seret.</p></article><article className="feature-card"><span className="feature-icon"><Heart size={22}/></span><span className="feature-step">LANGKAH 03</span><h3>Simpan &amp; bayar mudah</h3><p>Bayar lewat QRIS, lalu unduh photostrip-mu sebagai kenang-kenangan.</p></article></section></>}
    {page === "studio" && <section className="studio-card"><div className="section-heading"><div><p className="eyebrow">PHOTOBOOTH</p><h2>Ayo ambil <i>four cut</i></h2></div><span className="step-label">01 — STUDIO</span></div>
      <div className="studio-grid"><div className="camera-wrap"><div className="camera-top"><span><i className="live-dot"/> PREVIEW KAMERA</span><span>{streamOn ? "● LIVE" : "○ OFFLINE"}</span></div>
        <div className="video-stage" ref={stageRef}><video ref={videoRef} autoPlay playsInline muted className={streamOn ? "video-on" : "video-off"} style={{ filter: filters[filter] }}/>{!streamOn && <div className="camera-placeholder"><div className="camera-icon"><Camera size={30}/></div><strong>Momen kameramu</strong><span>Izinkan akses kamera untuk mulai</span></div>}
          {arFilter !== "none" && <canvas ref={arCanvasRef} className="ar-overlay" aria-hidden="true"/>}
          {waifuUrl && <img className={dragging ? "waifu-overlay dragging" : busy ? "waifu-overlay locked" : "waifu-overlay"} src={waifuUrl} alt={`Karakter ${waifuName}. Seret atau gunakan tombol panah untuk memindahkan`} draggable={false} tabIndex={0} data-testid="waifu-overlay" style={{ left: `${waifuX}%`, top: `${waifuY}%`, width: `${waifuSize}%`, transform: `translate(-50%,-50%) rotate(${waifuRotation}deg) scaleX(${waifuFlip ? -1 : 1})` }} onPointerDown={waifuPointerDown} onPointerMove={waifuPointerMove} onPointerUp={waifuPointerEnd} onPointerCancel={waifuPointerEnd} onKeyDown={waifuKeyDown}/>}
          {countdown !== null && <div className="countdown">{countdown === 0 ? "♡" : countdown}</div>}</div>
        <div className="camera-actions">{!streamOn ? <button className="btn-primary" onClick={startCamera}><Camera size={17}/> Aktifkan kamera</button> : <button className="btn-primary" onClick={takeFour} disabled={busy || shots.length > 0}><Camera size={17}/>{busy ? "Mengambil foto..." : "Ambil 4 Foto"}</button>}{streamOn && <button className="btn-icon" onClick={()=>{streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;setStreamOn(false);}} aria-label="Matikan kamera" disabled={busy}><X size={17}/></button>}</div>
        <div className="ar-picker"><div className="ar-picker-head"><strong><Sparkles size={16}/> ANIME AR FILTERS</strong>
          <span className="ar-status" role="status">{arStatus === "loading" ? <><LoaderCircle className="spin" size={13}/> Memuat pendeteksi wajah…</> : arFilter === "none" ? "Pilih filter untuk mencoba" : !streamOn ? "Aktifkan kamera untuk melihat filter" : faceFound ? "✓ Wajah terdeteksi" : "Hadapkan wajahmu ke kamera"}</span></div>
          <div className="ar-tabs" role="tablist" aria-label="Kategori AR filter">
            <button role="tab" aria-selected={arTab === "modes"} className={arTab === "modes" ? "ar-tab active" : "ar-tab"} onClick={() => setArTab("modes")} data-testid="ar-tab-modes">Anime Modes</button>
            <button role="tab" aria-selected={arTab === "kawaii"} className={arTab === "kawaii" ? "ar-tab active" : "ar-tab"} onClick={() => setArTab("kawaii")} data-testid="ar-tab-kawaii">Kawaii</button>
            <button className="ar-reset" onClick={() => setArFilter("none")} disabled={busy || arFilter === "none"} data-testid="ar-reset"><RefreshCw size={12}/> Reset AR</button>
          </div>
          <div className="ar-options" role="group" aria-label="Pilih Anime AR Filter">
            <button className={arFilter === "none" ? "ar-chip active" : "ar-chip"} aria-pressed={arFilter === "none"} onClick={() => setArFilter("none")} disabled={busy}><span className="ar-thumb none"><Ban size={20}/></span><span>None</span></button>
            {AR_FILTERS.filter(f => f.group === arTab).map(f => <button key={f.id} className={arFilter === f.id ? "ar-chip active" : "ar-chip"} aria-pressed={arFilter === f.id} onClick={() => setArFilter(f.id)} disabled={busy} data-testid={`ar-${f.id}`}><span className="ar-thumb"><img src={assetUrl(f.thumb)} alt="" draggable={false}/></span><span>{f.name}</span></button>)}
          </div></div>
        <p className="message-line" role="status">{message}</p>
        <div className="waifu-panel"><div className="waifu-panel-head"><strong><Wand2 size={16}/> KARAKTER / WAIFU</strong>
          <input ref={stickerInputRef} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={e=>{e.target.files?.[0]&&loadImageFile(e.target.files[0]);e.target.value="";}}/>
          <button className="btn-secondary small" onClick={()=>stickerInputRef.current?.click()} disabled={busy}><Upload size={14}/>{waifuUrl?"Ganti":"Unggah karakter"}</button></div>
          {!waifuUrl ? <p className="tip">Unggah PNG transparan (karakter anime, stiker, atau maskot). Setelah itu seret langsung di preview kamera untuk mengatur posisinya.</p> : <>
            <p className="waifu-hint"><Move size={14}/><span>Seret <strong>{waifuName}</strong> di preview, atau fokus lalu pakai tombol panah.</span></p>
            <div className="waifu-controls"><label>Ukuran<input type="range" min="8" max="60" value={waifuSize} disabled={busy} onChange={e=>setWaifuSize(+e.target.value)}/><output>{waifuSize}%</output></label>
              <label>Rotasi<input type="range" min="-90" max="90" value={waifuRotation} disabled={busy} onChange={e=>setWaifuRotation(+e.target.value)}/><output>{waifuRotation}°</output></label></div>
            <div className="waifu-buttons"><button className={waifuFlip ? "btn-secondary small active" : "btn-secondary small"} aria-pressed={waifuFlip} onClick={()=>setWaifuFlip(f=>!f)} disabled={busy}><FlipHorizontal size={14}/> Balik horizontal</button><button className="btn-secondary small" onClick={resetWaifu} disabled={busy}><RefreshCw size={14}/> Reset</button><button className="btn-secondary small" onClick={()=>{if(waifuUrl)URL.revokeObjectURL(waifuUrl);setWaifuUrl(null);setWaifuFlip(false);}} disabled={busy}><Trash2 size={14}/> Hapus</button></div></>}
        </div></div>
      <div className="editor-panel"><div className="panel-title"><span>POTRET BINTANGMU</span><Heart size={16}/></div><StripCanvas className="strip-canvas" frame={frameId} photos={stripPhotos} width={200} label={`Pratinjau photostrip frame ${ALL_FRAMES.find(f => f.id === frameId)?.name}, ${shots.length} dari 4 foto`}/>
        <div className="frame-label">PILIH FRAME</div>
        <div className="frame-options" role="group" aria-label="Pilih frame photostrip">{FRAMES.map(f => <button key={f.id} className={frameId === f.id ? "frame-chip active" : "frame-chip"} aria-pressed={frameId === f.id} onClick={() => setFrameId(f.id)} data-testid={`frame-${f.id}`}><StripCanvas className="frame-thumb" frame={f.id} photos={stripPhotos} width={36}/><span>{f.name}</span></button>)}</div>
        <div className="filter-label">FILTER WARNA KAMERA</div><div className="filter-options">{(Object.keys(filters) as FilterName[]).map(f=><button key={f} className={filter===f?"filter-chip active":"filter-chip"} onClick={()=>setFilter(f)} disabled={busy}>{f}</button>)}</div>
        <div className="editor-actions"><button className="btn-secondary" onClick={reset} disabled={!shots.length||busy}><RefreshCw size={15}/> Ulangi semua</button><button className="btn-outline" onClick={downloadStrip} disabled={shots.length!==4||payStatus!=="APPROVED"} title={payStatus!=="APPROVED"?"Unduhan aktif setelah pembayaran disetujui admin":undefined}>{payStatus==="APPROVED"?<Download size={15}/>:<Lock size={15}/>} Unduh</button></div>
        <button className="btn-primary full" onClick={checkout} disabled={shots.length!==4||busy}>{busy&&shots.length===4?<LoaderCircle className="spin" size={16}/>:<Sparkles size={16}/>} {busy&&shots.length===4?"Menyimpan…":"Checkout"} <ChevronRight size={16}/></button>
        <p className="tip">Checkout menyimpan fotomu, menjalankan AI quality check, lalu lanjut ke pembayaran QRIS. Tombol Unduh aktif setelah pembayaran disetujui admin.</p>
        {qcStatus&&<div className="status-note"><Check size={15}/> AI QC: {qcStatus} {sessionId?`· ${sessionId.slice(0,8)}`:""}</div>}
      </div></div>
      <CollectionPicker look={look} onLook={setLook} frame={frameId} onFrame={setFrameId} mood={mood} onMood={setMood} photos={stripPhotos} disabled={busy}/>
    </section>}
    {page === "payment" && <section className="studio-card payment-page"><div className="section-heading"><div><p className="eyebrow">PESANANMU</p><h2>Selesaikan <i>pembayaran</i></h2></div><span className="step-label">02 — PEMBAYARAN</span></div>
      <div className="payment-content"><div className="payment-preview"><h3>Photostrip-mu</h3>{shots.length === 4 ? <StripCanvas className="payment-canvas" frame={frameId} photos={stripPhotos} width={240} label="Photostrip-mu"/> : <div className="payment-empty"><ImagePlus size={28}/><p>Belum ada foto</p><button className="btn-primary" onClick={() => setPage("studio")}>Ke Photobooth</button></div>}</div>
      <div className="payment-details"><p className="eyebrow">CHECKOUT</p><h3>Hoshi 4-Cut</h3><p>Photostrip digital · 4 foto</p><div className="payment-price">Rp 15.000 <small>/ sesi</small></div>
        <PaymentStatusCard status={payStatus} reason={payReason} checking={payChecking} error={payError} canRefresh={!!sessionId} onRefresh={refreshPayment}/>
        {payStatus !== "APPROVED" && <><div className="qris-box"><p className="eyebrow">SCAN UNTUK BAYAR · QRIS</p><img src="/qris.jpg" alt="QRIS pembayaran Hoshi Studio" className="qris-image"/><a className="btn-secondary full qris-download" href="/qris.jpg" download="QRIS-Hoshi-Studio.jpg">Unduh QRIS</a></div>
        <ol className="pay-steps"><li>Buka e-wallet atau mobile banking, lalu scan QRIS di atas.</li><li>Masukkan nominal <strong>Rp15.000</strong> dan selesaikan pembayaran.</li><li>Simpan bukti pembayaran, lalu kirim lewat formulir di bawah.</li><li>Admin memeriksa pembayaranmu secara manual. Tombol Unduh aktif setelah disetujui.</li></ol></>}
        {(payStatus === "UNPAID" || payStatus === "REJECTED") && <div className="payment-form"><label>Nama pembayar<input value={payerName} onChange={e=>setPayerName(e.target.value)} placeholder="Nama sesuai pembayaran" autoComplete="name"/></label><label>Bukti pembayaran<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>chooseProof(e.target.files?.[0]||null)}/></label>{proofName&&<small className="tip">File dipilih: {proofName}</small>}<button className="btn-primary full" onClick={submitPayment} disabled={!sessionId||payerName.trim().length<2||!proofFile||payBusy}>{payBusy?<LoaderCircle className="spin" size={16}/>:null} {payStatus==="REJECTED"?"Kirim Ulang Bukti":"Saya Sudah Bayar"} <ChevronRight size={16}/></button></div>}
        {payStatus === "WAITING" && <button className="btn-primary full" onClick={() => setPage("success")}>Lihat status pembayaran <ChevronRight size={16}/></button>}
        {payStatus === "APPROVED" && <button className="btn-primary full" onClick={downloadStrip} disabled={shots.length!==4}><Download size={16}/> Unduh photostrip</button>}
        <button className="btn-secondary full" onClick={() => setPage("studio")}>Kembali ke photobooth</button><p className="tip">Pembayaran QRIS diverifikasi manual oleh admin. Status Disetujui hanya muncul setelah admin menyetujui di sistem.</p></div></div></section>}
    {page === "success" && <section className="studio-card success-page"><div className="success-icon">{payStatus==="APPROVED"?<Check size={36}/>:payStatus==="REJECTED"?<XCircle size={36}/>:<Clock size={36}/>}</div>
      <p className="eyebrow">{payStatus==="APPROVED"?"PEMBAYARAN DISETUJUI":payStatus==="REJECTED"?"PEMBAYARAN DITOLAK":payStatus==="WAITING"?"BUKTI TERKIRIM":"BELUM ADA BUKTI"}</p>
      <h2>{payStatus==="APPROVED"?<>Fotomu <i>siap diunduh!</i></>:payStatus==="REJECTED"?<>Bukti perlu <i>dikirim ulang</i></>:payStatus==="WAITING"?<>Terima kasih <i>banyak!</i></>:<>Kirim bukti <i>pembayaran</i></>}</h2>
      <PaymentStatusCard status={payStatus} reason={payReason} checking={payChecking} error={payError} canRefresh={!!sessionId} onRefresh={refreshPayment}/>
      <div className="success-actions"><button className="btn-primary" onClick={downloadStrip} disabled={shots.length!==4||payStatus!=="APPROVED"}>{payStatus==="APPROVED"?<Download size={16}/>:<Lock size={16}/>} Unduh photostrip</button>{(payStatus==="REJECTED"||payStatus==="UNPAID")&&<button className="btn-outline" onClick={()=>setPage("payment")}>Kirim bukti pembayaran</button>}<button className="btn-secondary" onClick={()=>setPage("home")}>Kembali ke beranda</button></div>
      <p className="tip">Admin memeriksa pembayaran secara manual. Tombol unduh baru aktif setelah status Disetujui.</p></section>}
    <footer><span>HOSHI STUDIO © 2026</span><span>ABADIKAN HAL-HAL KECIL ♡</span><span>PENGALAMAN FOTO LOCAL-FIRST</span></footer></main>;
}
