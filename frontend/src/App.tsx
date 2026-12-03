import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Download, Heart, ImagePlus, LoaderCircle, RefreshCw, Wand2, Lock, Clock, XCircle, Mail, Palette, VideoOff } from "lucide-react";
import { StripCanvas } from "./frames/StripCanvas";
import { ALL_FRAMES, FRAMES, STRIP_H, STRIP_W, renderStrip, type FrameId } from "./frames/photoFrames";
import { ThemeDrawer } from "./collection/ThemeDrawer";
import { ArFilterPanel, ArStatus } from "./ar/ArFilterPanel";
import { CharacterPanel } from "./studio/CharacterPanel";
import { Bow, ModeMark, Sparkle, Rule } from "./ui/Decor";
import { ModeSwitch, applyMode, readMode, type Mode } from "./ui/ModeSwitch";
import { lookedPhoto, processLook } from "./collection/looks";
import { lookName, frameName, type LookId, type MoodId } from "./collection/catalog";
import { getFaceTracker, type FaceTracker, type TrackedFace } from "./ar/faceTracker";
import { AR_FILTERS, drawArFilters, loadFilterAssets, type ArFilterId } from "./ar/arFilters";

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
function Sky() { return null; } // tema baru: tanpa latar bintang/kelopak animasi

/** Logo: stempel hanko persegi dengan karakter 星 (hoshi = bintang). */
function MoonMark() {
  return <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="6" fill="currentColor" />
    <text x="20" y="29" textAnchor="middle" fontSize="25" fontWeight="700" fill="var(--paper)" fontFamily="'Shippori Mincho','Noto Serif JP',serif">星</text></svg>;
}

/** Ilustrasi hero: photostrip 4-cut datar (ink + vermilion) di atas lingkaran matahari. */
function HeroStrip() {
  const panels = [
    <g key="0"><rect width="150" height="112" fill="#E9DFCB"/><circle cx="75" cy="58" r="30" fill="#E5432D"/><rect y="84" width="150" height="28" fill="#17140F"/></g>,
    <g key="1"><rect width="150" height="112" fill="#17140F"/><path d="M75 18l8 24 25 1-20 16 7 25-20-15-20 15 7-25-20-16 25-1z" fill="#F4EFE6"/></g>,
    <g key="2"><rect width="150" height="112" fill="#F4EFE6"/>{[0,72,144,216,288].map(r => <ellipse key={r} cx="75" cy="38" rx="13" ry="22" fill="#E5432D" transform={`rotate(${r} 75 58)`}/>)}<circle cx="75" cy="58" r="7" fill="#17140F"/></g>,
    <g key="3"><rect width="150" height="112" fill="#E5432D"/><path d="M0 112 L50 46 L88 90 L110 62 L150 112Z" fill="#17140F"/><circle cx="112" cy="30" r="12" fill="#F4EFE6"/></g>
  ];
  return <svg className="hero-strip" viewBox="0 0 220 560" aria-hidden="true">
    <rect x="4" y="4" width="212" height="552" rx="6" fill="#F4EFE6" stroke="#17140F" strokeWidth="3"/>
    {panels.map((g, i) => <g key={i} transform={`translate(35 ${24 + i * 126})`}><clipPath id={`hsp${i}`}><rect width="150" height="112"/></clipPath><g clipPath={`url(#hsp${i})`}>{g}</g><rect width="150" height="112" fill="none" stroke="#17140F" strokeWidth="2"/></g>)}
    <text x="110" y="540" textAnchor="middle" fontSize="13" letterSpacing="4" fontWeight="700" fill="#17140F" fontFamily="'Zen Kaku Gothic New',sans-serif">HOSHI STUDIO</text>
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

/** Lebar photostrip di panel hasil: pada desktop menyesuaikan tinggi layar supaya tombol checkout tetap terlihat tanpa scroll. */
function useStripWidth() {
  const calc = () => window.innerWidth <= 960 ? 170 : Math.round(Math.min(176, Math.max(120, (window.innerHeight - 400) / 3)));
  const [w, setW] = useState(calc);
  useEffect(() => { const on = () => setW(calc()); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  return w;
}

export default function App() {
  const stripW = useStripWidth();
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
  const intensityRef = useRef(100);
  const [arFilter, setArFilter] = useState<ArFilterId | "none">("none");
  const [arStatus, setArStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [faceCount, setFaceCount] = useState(0);
  const [intensity, setIntensityState] = useState(100); // persen; opasitas aksesori AR
  const setIntensity = (v: number) => { intensityRef.current = v; setIntensityState(v); };
  type CamState = "idle" | "requesting" | "on" | "denied" | "unavailable" | "inuse" | "unsupported";
  const [camState, setCamState] = useState<CamState>("idle");
  const [shotNo, setShotNo] = useState(0); // foto yang sedang disiapkan saat capture (1..4), 0 = tidak sedang capture
  const [themeOpen, setThemeOpen] = useState(false);
  const [toolTab, setToolTab] = useState<"filter" | "char">("filter");
  const [mode, setModeState] = useState<Mode>(readMode); // tema visual saja: tidak menyentuh state kamera, foto, atau checkout
  useLayoutEffect(() => { applyMode(mode, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setMode = (m: Mode) => { if (m === mode) return; applyMode(m, true); setModeState(m); };
  const [notice, setNotice] = useState<string | null>(null); // umpan balik singkat (mis. unduhan berhasil)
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

  // Loop tracking + render overlay pada preview. Semua wajah dilacak (id tetap per orang) dan masing-masing digambari filter.
  // Deteksi diatur adaptif (16–66 ms) agar kamera tetap lancar.
  useEffect(() => {
    const canvas = arCanvasRef.current; const tracker = trackerRef.current;
    if (page !== "studio" || arFilter === "none" || arStatus !== "ready" || !canvas || !tracker) { setFaceCount(0); return; }
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let raf = 0, lastVideoTime = -1, lastDetectAt = 0, avgMs = 20, count = 0; let faces: TrackedFace[] = [];
    tracker.reset();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dpr = window.devicePixelRatio || 1; const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const now = performance.now(); const video = videoRef.current;
      if (video && streamOn && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime && now - lastDetectAt >= Math.min(66, Math.max(16, avgMs * 1.1))) {
        lastVideoTime = video.currentTime; lastDetectAt = now;
        const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight, PHOTO_ASPECT);
        const raws = tracker.detect(video, { vw: video.videoWidth, vh: video.videoHeight, sx, sy, sw, sh }, now);
        avgMs = avgMs * 0.8 + (performance.now() - now) * 0.2;
        faces = tracker.track(raws, now); // wajah yang hilang > 0,26 dtk dibuang -> filternya ikut hilang
        if (count !== faces.length) { count = faces.length; setFaceCount(count); }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (faces.length && streamOn) drawArFilters(ctx, arFilter, faces, canvas.width, canvas.height, now / 1000, intensityRef.current / 100);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, canvas.width, canvas.height); setFaceCount(0); };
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

  const [emailTo, setEmailTo] = useState(""); const [emailBusy, setEmailBusy] = useState(false); const [emailMsg, setEmailMsg] = useState<{ ok: boolean; text: string } | null>(null);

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

  function stopCamera() {
    streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStreamOn(false); setCamState("idle"); setMessage("Kamera dimatikan.");
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) { setCamState("unsupported"); setMessage("Browser ini tidak mendukung kamera, atau halaman tidak dibuka lewat HTTPS."); return; }
    setCamState("requesting"); setMessage("Menunggu izin kamera dari browser…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", () => { streamRef.current = null; setStreamOn(false); setCamState("unavailable"); setMessage("Kamera terputus. Hubungkan kembali lalu aktifkan lagi."); });
      setStreamOn(true); setCamState("on"); setMessage("Kamera siap. Tekan Ambil 4 Foto.");
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") { setCamState("denied"); setMessage("Izin kamera ditolak. Klik ikon kamera di address bar, pilih Izinkan, lalu coba lagi."); }
      else if (name === "NotReadableError" || name === "AbortError") { setCamState("inuse"); setMessage("Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi."); }
      else { setCamState("unavailable"); setMessage("Kamera tidak ditemukan. Sambungkan kamera lalu coba lagi."); }
    }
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
        setShotNo(i + 1);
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
          const raws = trackerRef.current.detect(video, { vw: video.videoWidth, vh: video.videoHeight, sx, sy, sw, sh }, nowMs);
          const faces = raws.length ? trackerRef.current.track(raws, nowMs) : trackerRef.current.recent(nowMs, 600); // semua wajah, bukan hanya satu
          if (faces.length) drawArFilters(ctx, arFilter, faces, canvas.width, canvas.height, nowMs / 1000, intensity / 100);
        }
        if (waifuImg) drawWaifu(ctx, waifuImg, canvas.width, canvas.height, { x: waifuX, y: waifuY, size: waifuSize, rotation: waifuRotation, flip: waifuFlip });
        const blob = await canvasBlob(canvas);
        captured.push({ blob, url: URL.createObjectURL(blob) }); setShots([...captured]);
        setCountdown(null); if (i < 3) await new Promise(r => setTimeout(r, 900));
      }
      setMessage("Empat foto berhasil diambil. Lanjut ke Checkout.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Gagal mengambil foto"); }
    finally { setCountdown(null); setShotNo(0); setBusy(false); }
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

  /** Render photostrip final (filter + frame yang sama dengan preview) -> canvas 900x2698. */
  async function renderFinalCanvas() {
    const bitmaps = await Promise.all(shots.map(s => createImageBitmap(s.blob)));
    const images = look === "none" ? bitmaps : bitmaps.map(b => processLook(b, look)); // filter yang sama dengan preview
    const canvas = document.createElement("canvas"); canvas.width = STRIP_W; canvas.height = STRIP_H;
    renderStrip(canvas.getContext("2d")!, frameId, images, 1, mode); // renderer yang sama dengan preview
    bitmaps.forEach(im => im.close());
    return canvas;
  }

  async function downloadStrip() {
    // Unduhan hanya boleh jika backend sudah mengonfirmasi pembayaran (VERIFIED).
    if (!shots.length || payStatus !== "APPROVED") return;
    const canvas = await renderFinalCanvas();
    const a = document.createElement("a"); a.download = `hoshi-studio-${frameId}${look === "none" ? "" : "-" + look}-${Date.now()}.png`; a.href = canvas.toDataURL("image/png"); a.click();
    setNotice("Photostrip tersimpan di folder Unduhan."); setTimeout(() => setNotice(null), 5000);
  }

  async function sendEmail() {
    if (!sessionId || shots.length !== 4 || payStatus !== "APPROVED" || emailBusy) return;
    const addr = emailTo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { setEmailMsg({ ok: false, text: "Masukkan alamat email yang valid." }); return; }
    setEmailBusy(true); setEmailMsg(null);
    try {
      const canvas = await renderFinalCanvas();
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/png"));
      if (!blob) throw new Error("Foto belum bisa disiapkan. Coba lagi.");
      const form = new FormData(); form.append("email", addr); form.append("photo", blob, "hoshi-studio.png");
      const res = await fetch(`${API}/sessions/${sessionId}/photo/email`, { method: "POST", body: form });
      if (!res.ok) {
        const detail = await res.json().catch(() => null) as { error?: string } | null;
        throw new Error(res.status === 429 ? "Tunggu sebentar sebelum mengirim lagi." : res.status === 403 ? "Pembayaran belum disetujui admin." : detail?.error || "Email gagal dikirim. Coba lagi nanti.");
      }
      setEmailMsg({ ok: true, text: `Tautan foto dikirim ke ${addr}. Cek kotak masuk (atau folder spam).` });
    } catch (e) { setEmailMsg({ ok: false, text: e instanceof TypeError ? "Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi." : e instanceof Error ? e.message : "Email gagal dikirim." }); }
    finally { setEmailBusy(false); }
  }

  function reset() { if ((payStatus === "WAITING" || payStatus === "APPROVED") && !window.confirm("Foto dan status pembayaran sesi ini akan dilepas dari layar. Lanjutkan?")) return; shots.forEach(s => URL.revokeObjectURL(s.url)); setShots([]); setSessionId(null); setQcStatus(null); setSessionSaved(false); setPayStatus("UNPAID"); setPayReason(null); setPayError(null); setProofFile(null); setProofName(""); setPaymentSubmitted(false); setMessage("Siap untuk sesi foto berikutnya."); }

  const emailBox = payStatus === "APPROVED" && shots.length === 4 ? <div className="email-box" data-testid="email-box"><label htmlFor="email-to">Kirim foto ke email</label><div className="email-row"><input id="email-to" type="email" inputMode="email" autoComplete="email" placeholder="nama@email.com" value={emailTo} onChange={e=>{setEmailTo(e.target.value);setEmailMsg(null);}} disabled={emailBusy}/><button className="btn-primary" onClick={sendEmail} disabled={emailBusy||!emailTo.trim()}>{emailBusy?<LoaderCircle className="spin" size={16}/>:<Mail size={16}/>} {emailBusy?"Mengirim…":"Kirim Foto ke Email"}</button></div>{emailMsg&&<p className={emailMsg.ok?"email-msg ok":"email-msg err"} role="status">{emailMsg.text}</p>}</div> : null;

  return <main className="app-shell"><Sky/>
    <nav className="nav" aria-label="Navigasi utama"><button className="brand" onClick={() => setPage("home")} aria-label="Hoshi Studio, ke beranda"><span className="brand-mark"><MoonMark/></span><span>Hoshi <em>Studio</em></span></button>
      <div className="nav-links"><button className={page === "home" ? "nav-link active" : "nav-link"} onClick={() => setPage("home")}>Beranda</button><button className={page === "studio" ? "nav-link active" : "nav-link"} onClick={() => setPage("studio")}>Photobooth</button></div></nav>
    {page === "home" && <><section className="hero"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot"/> PHOTOBOOTH ANIME · HOSHI STUDIO</p><h1>Abadikan momen,<br/><i>bersinar bersama bintang.</i></h1><p className="hero-text">Photobooth bernuansa anime Jepang di bawah langit malam penuh bintang dan sakura. Ambil 4 foto, pilih filter, lalu hadirkan karakter favoritmu.</p><div className="hero-tags"><span>♡ 4 CUT FOTO</span><span>✦ FILTER LEMBUT</span><span>✿ TAMBAH WAIFU</span></div><div className="hero-cta-row"><button className="btn-primary home-cta" onClick={() => setPage("studio")}>Mulai Foto <ChevronRight size={17}/></button><span className="hero-price">Hanya <strong>Rp15.000</strong> / sesi</span></div></div>
      <div className="hero-art" aria-hidden="true"><div className="hero-sun"/><HeroStrip/><Sparkle size={26} className="hero-spark a"/><Sparkle size={16} className="hero-spark b"/><span className="hero-stamp">星<small>HOSHI</small></span><span className="hero-vert">四コマ · 4 CUT</span></div></section>
      <Rule/>
      <section className="feature-row" aria-label="Cara kerja"><article className="feature-card"><span className="feature-icon"><Camera size={22}/></span><span className="feature-step">LANGKAH 01</span><h3>Ambil 4 foto</h3><p>Nyalakan kamera, countdown berjalan otomatis, dan empat cut langsung siap.</p></article><article className="feature-card"><span className="feature-icon"><Wand2 size={22}/></span><span className="feature-step">LANGKAH 02</span><h3>Percantik gaya anime</h3><p>Pilih filter lembut, coba filter AR anime yang mengikuti wajahmu, lalu tambahkan waifu favoritmu dan atur posisinya dengan sekali seret.</p></article><article className="feature-card"><span className="feature-icon"><Heart size={22}/></span><span className="feature-step">LANGKAH 03</span><h3>Simpan &amp; bayar mudah</h3><p>Bayar lewat QRIS, lalu unduh photostrip-mu sebagai kenang-kenangan.</p></article></section></>}
    {page === "studio" && <section className="studio" aria-labelledby="studio-title">
      <header className="studio-head"><ModeMark/><h2 id="studio-title">Photobooth</h2><p>Ambil empat foto, pilih frame, lalu lanjut ke checkout.</p><ModeSwitch mode={mode} onChange={setMode}/></header>
      <div className="booth">
        <div className="booth-stage">
          <div className="stage-wrap"><span className="tape tape-l deco-k" aria-hidden="true"/><span className="tape tape-r deco-k" aria-hidden="true"/><span className="vf tl deco-b" aria-hidden="true"/><span className="vf tr deco-b" aria-hidden="true"/><span className="vf bl deco-b" aria-hidden="true"/><span className="vf br deco-b" aria-hidden="true"/>
          <div className="video-stage" ref={stageRef}>
            <video ref={videoRef} autoPlay playsInline muted className={streamOn ? "video-on" : "video-off"} style={{ filter: filters[filter] }}/>
            {!streamOn && <div className="camera-placeholder" role={camState === "idle" || camState === "requesting" ? undefined : "alert"}>
              {camState === "requesting" ? <LoaderCircle className="spin" size={30} aria-hidden="true"/> : camState === "idle" ? <Camera size={30} aria-hidden="true"/> : <VideoOff size={30} aria-hidden="true"/>}
              <strong>{camState === "idle" ? "Kamera belum aktif" : camState === "requesting" ? "Menunggu izin kamera" : camState === "denied" ? "Izin kamera ditolak" : camState === "inuse" ? "Kamera sedang dipakai" : camState === "unsupported" ? "Kamera tidak didukung" : "Kamera tidak ditemukan"}</strong>
              <span>{camState === "idle" ? "Tekan Aktifkan kamera, lalu pilih Izinkan di browser." : camState === "requesting" ? "Pilih Izinkan pada jendela izin browser." : message}</span>
            </div>}
            {arFilter !== "none" && <canvas ref={arCanvasRef} className="ar-overlay" aria-hidden="true"/>}
            {waifuUrl && <img className={dragging ? "waifu-overlay dragging" : busy ? "waifu-overlay locked" : "waifu-overlay"} src={waifuUrl} alt={`Karakter ${waifuName}. Seret atau gunakan tombol panah untuk memindahkan`} draggable={false} tabIndex={0} data-testid="waifu-overlay" style={{ left: `${waifuX}%`, top: `${waifuY}%`, width: `${waifuSize}%`, transform: `translate(-50%,-50%) rotate(${waifuRotation}deg) scaleX(${waifuFlip ? -1 : 1})` }} onPointerDown={waifuPointerDown} onPointerMove={waifuPointerMove} onPointerUp={waifuPointerEnd} onPointerCancel={waifuPointerEnd} onKeyDown={waifuKeyDown}/>}
            <span className="vf-note deco-b" aria-hidden="true">FRM {String(shots.length).padStart(2, "0")}/04 · 4:3</span>
            <span className="stage-chip"><i className={streamOn ? "dot live" : "dot"} aria-hidden="true"/>{busy && shotNo ? `Foto ${shotNo} dari 4` : streamOn ? "Kamera aktif" : "Kamera mati"}</span>
            {(streamOn || camState === "idle") && <p className="stage-note" role="status" aria-live="polite">{arFilter !== "none" && streamOn ? <ArStatus value={arFilter} arStatus={arStatus} faceCount={faceCount} streamOn={streamOn}/> : message}</p>}
            {countdown !== null && <div className="countdown" aria-hidden="true">{countdown === 0 ? "✓" : countdown}</div>}
          </div></div>
          <div className="cam-bar">
            {!streamOn
              ? <button className="btn-primary grow" onClick={startCamera} disabled={camState === "requesting"}>{camState === "requesting" ? <LoaderCircle className="spin" size={17} aria-hidden="true"/> : <Camera size={17} aria-hidden="true"/>}{camState === "requesting" ? "Menunggu izin…" : camState === "idle" ? "Aktifkan kamera" : "Coba lagi"}</button>
              : shots.length === 4 && !busy
                ? <button className="btn-primary grow" onClick={reset}><RefreshCw size={17} aria-hidden="true"/> Ambil ulang 4 foto</button>
                : <button className="btn-primary grow" onClick={takeFour} disabled={busy || shots.length > 0}>{busy ? <LoaderCircle className="spin" size={17} aria-hidden="true"/> : <Camera size={17} aria-hidden="true"/>}{busy ? `Mengambil foto ${shotNo} dari 4…` : "Ambil 4 foto"}</button>}
            {streamOn && <button className="btn-secondary" onClick={stopCamera} disabled={busy}><VideoOff size={16} aria-hidden="true"/> Matikan</button>}
          </div>
        </div>

        <aside className="booth-side" aria-label="Hasil foto">
          <div className="side-head"><h3><span className="marker">Photostrip</span><Bow size={30} className="side-bow deco-k"/></h3><span>{shots.length} dari 4 foto</span></div>
          <div className="strip-row">
            <StripCanvas className="strip-canvas" mode={mode} frame={frameId} photos={stripPhotos} width={stripW} label={`Pratinjau photostrip frame ${ALL_FRAMES.find(f => f.id === frameId)?.name}, ${shots.length} dari 4 foto`}/>
            <div className="side-controls">
              <h4>Frame</h4>
              <div className="frame-grid" role="group" aria-label="Pilih frame photostrip">{FRAMES.map(f => <button key={f.id} className={frameId === f.id ? "frame-chip on" : "frame-chip"} aria-pressed={frameId === f.id} onClick={() => setFrameId(f.id)} data-testid={`frame-${f.id}`}><StripCanvas className="frame-thumb" frame={f.id} photos={stripPhotos} width={30}/><span>{f.name}</span></button>)}</div>
              <h4>Warna kamera</h4>
              <div className="seg" role="group" aria-label="Warna kamera">{(Object.keys(filters) as FilterName[]).map(f => <button key={f} className={filter === f ? "seg-btn on" : "seg-btn"} aria-pressed={filter === f} onClick={() => setFilter(f)} disabled={busy}>{f}</button>)}</div>
            </div>
          </div>
          <button className="theme-btn" onClick={() => setThemeOpen(true)} disabled={busy} aria-haspopup="dialog" data-testid="open-themes">
            <Palette size={18} aria-hidden="true"/>
            <span><b>Tema &amp; gaya foto</b><small>{frameName(frameId)} · {lookName(look)}</small></span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button>
          <div className="side-actions">
            <button className="btn-primary" onClick={checkout} disabled={shots.length !== 4 || busy}>{busy && shots.length === 4 ? <LoaderCircle className="spin" size={16} aria-hidden="true"/> : null}{busy && shots.length === 4 ? "Menyimpan…" : "Lanjut ke checkout"}{!busy && <ChevronRight size={16} aria-hidden="true"/>}</button>
            <button className="btn-secondary" onClick={downloadStrip} disabled={shots.length !== 4 || payStatus !== "APPROVED"}>{payStatus === "APPROVED" ? <Download size={15} aria-hidden="true"/> : <Lock size={15} aria-hidden="true"/>} Unduh</button>
          </div>
          <p className="side-hint">{payStatus === "APPROVED" ? "Pembayaran disetujui. Photostrip siap diunduh." : "Unduhan aktif setelah pembayaran disetujui admin. Checkout menyimpan foto dan menjalankan AI quality check."}</p>
          {notice && <p className="note ok" role="status"><Check size={14} aria-hidden="true"/> {notice}</p>}
          {qcStatus && <p className="note" role="status"><Check size={14} aria-hidden="true"/> AI QC: {qcStatus}{sessionId ? ` · ${sessionId.slice(0, 8)}` : ""}</p>}
        </aside>

        <div className="booth-tools">
          <div className="tool-tabs" role="tablist" aria-label="Alat kamera">
            <button role="tab" id="tab-filter" aria-selected={toolTab === "filter"} aria-controls="panel-tool" className={toolTab === "filter" ? "tool-tab on" : "tool-tab"} onClick={() => setToolTab("filter")} data-testid="tab-filter">Filter wajah{arFilter !== "none" ? <i className="tab-dot" aria-label="aktif"/> : null}</button>
            <button role="tab" id="tab-char" aria-selected={toolTab === "char"} aria-controls="panel-tool" className={toolTab === "char" ? "tool-tab on" : "tool-tab"} onClick={() => setToolTab("char")} data-testid="tab-char">Karakter sendiri{waifuUrl ? <i className="tab-dot" aria-label="aktif"/> : null}</button>
          </div>
          <div id="panel-tool" role="tabpanel" aria-labelledby={toolTab === "filter" ? "tab-filter" : "tab-char"} className="tool-panel">
            {toolTab === "filter"
              ? <ArFilterPanel value={arFilter} onChange={setArFilter} intensity={intensity} onIntensity={setIntensity} busy={busy}/>
              : <CharacterPanel url={waifuUrl} name={waifuName} size={waifuSize} rotation={waifuRotation} flip={waifuFlip} busy={busy} inputRef={stickerInputRef}
                  onFile={loadImageFile} onSize={setWaifuSize} onRotation={setWaifuRotation} onFlip={() => setWaifuFlip(f => !f)} onReset={resetWaifu}
                  onRemove={() => { if (waifuUrl) URL.revokeObjectURL(waifuUrl); setWaifuUrl(null); setWaifuFlip(false); }}/>}
          </div>
        </div>
      </div>
      <ThemeDrawer open={themeOpen} onClose={() => setThemeOpen(false)} look={look} onLook={setLook} frame={frameId} onFrame={setFrameId} mood={mood} onMood={setMood} photos={stripPhotos} disabled={busy}/>
    </section>}
    {page === "payment" && <section className="studio-card payment-page"><div className="section-heading"><div><p className="eyebrow">PESANANMU</p><h2>Selesaikan <i>pembayaran</i></h2></div><span className="step-label">02 — PEMBAYARAN</span></div>
      <div className="payment-content"><div className="payment-preview"><h3>Photostrip-mu</h3>{shots.length === 4 ? <StripCanvas className="payment-canvas" mode={mode} frame={frameId} photos={stripPhotos} width={240} label="Photostrip-mu"/> : <div className="payment-empty"><ImagePlus size={28}/><p>Belum ada foto</p><button className="btn-primary" onClick={() => setPage("studio")}>Ke Photobooth</button></div>}</div>
      <div className="payment-details"><p className="eyebrow">CHECKOUT</p><h3>Hoshi 4-Cut</h3><p>Photostrip digital · 4 foto</p><div className="payment-price">Rp 15.000 <small>/ sesi</small></div>
        <PaymentStatusCard status={payStatus} reason={payReason} checking={payChecking} error={payError} canRefresh={!!sessionId} onRefresh={refreshPayment}/>
        {payStatus !== "APPROVED" && <><div className="qris-box"><p className="eyebrow">SCAN UNTUK BAYAR · QRIS</p><img src="/qris.jpg" alt="QRIS pembayaran Hoshi Studio" className="qris-image"/><a className="btn-secondary full qris-download" href="/qris.jpg" download="QRIS-Hoshi-Studio.jpg">Unduh QRIS</a></div>
        <ol className="pay-steps"><li>Buka e-wallet atau mobile banking, lalu scan QRIS di atas.</li><li>Masukkan nominal <strong>Rp15.000</strong> dan selesaikan pembayaran.</li><li>Simpan bukti pembayaran, lalu kirim lewat formulir di bawah.</li><li>Admin memeriksa pembayaranmu secara manual. Tombol Unduh aktif setelah disetujui.</li></ol></>}
        {(payStatus === "UNPAID" || payStatus === "REJECTED") && <div className="payment-form"><label>Nama pembayar<input value={payerName} onChange={e=>setPayerName(e.target.value)} placeholder="Nama sesuai pembayaran" autoComplete="name"/></label><label>Bukti pembayaran<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>chooseProof(e.target.files?.[0]||null)}/></label>{proofName&&<small className="tip">File dipilih: {proofName}</small>}<button className="btn-primary full" onClick={submitPayment} disabled={!sessionId||payerName.trim().length<2||!proofFile||payBusy}>{payBusy?<LoaderCircle className="spin" size={16}/>:null} {payStatus==="REJECTED"?"Kirim Ulang Bukti":"Saya Sudah Bayar"} <ChevronRight size={16}/></button></div>}
        {payStatus === "WAITING" && <button className="btn-primary full" onClick={() => setPage("success")}>Lihat status pembayaran <ChevronRight size={16}/></button>}
        {payStatus === "APPROVED" && <button className="btn-primary full" onClick={downloadStrip} disabled={shots.length!==4}><Download size={16}/> Unduh photostrip</button>}
        {emailBox}
        <button className="btn-secondary full" onClick={() => setPage("studio")}>Kembali ke photobooth</button><p className="tip">Pembayaran QRIS diverifikasi manual oleh admin. Status Disetujui hanya muncul setelah admin menyetujui di sistem.</p></div></div></section>}
    {page === "success" && <section className="studio-card success-page"><div className="success-icon">{payStatus==="APPROVED"?<Check size={36}/>:payStatus==="REJECTED"?<XCircle size={36}/>:<Clock size={36}/>}</div>
      <p className="eyebrow">{payStatus==="APPROVED"?"PEMBAYARAN DISETUJUI":payStatus==="REJECTED"?"PEMBAYARAN DITOLAK":payStatus==="WAITING"?"BUKTI TERKIRIM":"BELUM ADA BUKTI"}</p>
      <h2>{payStatus==="APPROVED"?<>Fotomu <i>siap diunduh!</i></>:payStatus==="REJECTED"?<>Bukti perlu <i>dikirim ulang</i></>:payStatus==="WAITING"?<>Terima kasih <i>banyak!</i></>:<>Kirim bukti <i>pembayaran</i></>}</h2>
      <PaymentStatusCard status={payStatus} reason={payReason} checking={payChecking} error={payError} canRefresh={!!sessionId} onRefresh={refreshPayment}/>
      <div className="success-actions"><button className="btn-primary" onClick={downloadStrip} disabled={shots.length!==4||payStatus!=="APPROVED"}>{payStatus==="APPROVED"?<Download size={16}/>:<Lock size={16}/>} Unduh photostrip</button>{(payStatus==="REJECTED"||payStatus==="UNPAID")&&<button className="btn-outline" onClick={()=>setPage("payment")}>Kirim bukti pembayaran</button>}<button className="btn-secondary" onClick={()=>setPage("home")}>Kembali ke beranda</button></div>
      {emailBox}
      <p className="tip">Admin memeriksa pembayaran secara manual. Tombol unduh baru aktif setelah status Disetujui.</p></section>}
    <footer><span>HOSHI STUDIO © 2026</span><span>ABADIKAN HAL-HAL KECIL ♡</span><span>PENGALAMAN FOTO LOCAL-FIRST</span></footer></main>;
}
