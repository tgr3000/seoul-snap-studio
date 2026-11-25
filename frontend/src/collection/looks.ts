// Filter foto "look" (Manga Mood + Vintage Film). Semua diproses di canvas 2D dari foto ASLI, hasilnya canvas baru:
// foto asli (blob) tidak pernah diubah, sehingga ganti/reset filter selalu aman. Noise memakai hash deterministik,
// jadi preview dan export identik. Dipakai oleh preview strip, halaman pembayaran, dan file unduhan.
import type { LookId } from "./catalog";

export const LOOK_W = 816, LOOK_H = 612; // = ukuran kotak foto pada photostrip
type Src = HTMLImageElement | ImageBitmap | HTMLCanvasElement;
type Ctx = CanvasRenderingContext2D;
const sizeOf = (s: Src) => s instanceof HTMLImageElement ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height };
function mk(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
const clamp = (v: number, a = 0, b = 255) => v < a ? a : v > b ? b : v;
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function hash(x: number, y: number, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
function gray(d: Uint8ClampedArray, n: number) { const g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; return g; }
/** Blur murah: kecilkan lalu besarkan dengan interpolasi (tanpa ctx.filter agar jalan di semua browser). */
function blurData(c: HTMLCanvasElement, f: number) {
  const sw = Math.max(2, Math.round(c.width / f)), sh = Math.max(2, Math.round(c.height / f));
  const small = mk(sw, sh), sctx = small.getContext("2d")!; sctx.imageSmoothingQuality = "high"; sctx.drawImage(c, 0, 0, sw, sh);
  const big = mk(c.width, c.height), bctx = big.getContext("2d", { willReadFrequently: true })!; bctx.imageSmoothingQuality = "high"; bctx.drawImage(small, 0, 0, c.width, c.height);
  return bctx.getImageData(0, 0, c.width, c.height).data;
}
function sobel(g: Float32Array, W: number, H: number) {
  const e = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const gx = -g[i - W - 1] - 2 * g[i - 1] - g[i + W - 1] + g[i - W + 1] + 2 * g[i + 1] + g[i + W + 1];
    const gy = -g[i - W - 1] - 2 * g[i - W] - g[i - W + 1] + g[i + W - 1] + 2 * g[i + W] + g[i + W + 1];
    e[i] = Math.sqrt(gx * gx + gy * gy);
  }
  return e;
}
function sparkle4(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * .14, y - r * .14, x + r, y); ctx.quadraticCurveTo(x + r * .14, y + r * .14, x, y + r);
  ctx.quadraticCurveTo(x - r * .14, y + r * .14, x - r, y); ctx.quadraticCurveTo(x - r * .14, y - r * .14, x, y - r); ctx.closePath();
}
/** true bila titik (px,py) jatuh di area tengah (tempat wajah biasanya berada): overlay tidak boleh menutupinya. */
function inFaceZone(px: number, py: number, W: number, H: number, pad = 0) {
  const nx = (px / W - .5) / (.40 + pad), ny = (py / H - .5) / (.46 + pad); return nx * nx + ny * ny < 1;
}

/* ---------------- PENCIL SKETCH ---------------- */
function pencil(c: HTMLCanvasElement, ctx: Ctx, W: number, H: number, u: number) {
  const img = ctx.getImageData(0, 0, W, H), d = img.data, n = W * H, g = gray(d, n), bg = gray(blurData(c, Math.max(2, 5 * u)), n);
  const period = Math.max(2.5, 5 * u);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = i * 4;
    let line = Math.min(255, g[i] * 255 / Math.max(bg[i], 1)); line = Math.pow(line / 255, 2.6) * 255; // garis tepi = graphite gelap
    let v = line * .8 + 255 * Math.pow(g[i] / 255, 1.6) * .2;
    if (g[i] < 125) { const t = (125 - g[i]) / 125, ph = ((x + y) / period) % 1; if (ph < .26 + .22 * t) v -= 85 * t; } // arsiran di bayangan
    v += (hash(x, y, 1) - .5) * 30 + (hash(x >> 1, y >> 1, 2) - .5) * 14; // butir kertas/graphite
    v = clamp(v);
    d[p] = v / 255 * 252; d[p + 1] = v / 255 * 249; d[p + 2] = v / 255 * 240; d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/* ---------------- CLASSIC SCREENTONE ---------------- */
function screentone(c: HTMLCanvasElement, ctx: Ctx, W: number, H: number, u: number) {
  const img = ctx.getImageData(0, 0, W, H), d = img.data, n = W * H, g = gray(d, n), e = sobel(gray(blurData(c, Math.max(1.5, 2 * u)), n), W, H);
  const cell = 7 * u, ca = Math.cos(Math.PI / 4), sa = Math.sin(Math.PI / 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = i * 4, gv = clamp((g[i] - 128) * 1.35 + 136);
    const t = 1 - gv / 255; // gelap = titik besar
    const rx = (x * ca + y * sa) / cell, ry = (-x * sa + y * ca) / cell, fx = rx - Math.floor(rx) - .5, fy = ry - Math.floor(ry) - .5;
    const dist = Math.sqrt(fx * fx + fy * fy), rad = t < .1 ? 0 : Math.min(.74, .78 * Math.sqrt(t));
    let ink = clamp((rad - dist) * cell * 1.3 + .5, 0, 1);
    if (t > .86) ink = 1;
    ink = Math.max(ink, clamp((e[i] - 150) / 110, 0, 1)); // garis tepi tegas
    d[p] = mix(255, 24, ink); d[p + 1] = mix(252, 22, ink); d[p + 2] = mix(244, 32, ink); d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/* ---------------- DRAMATIC INK ---------------- */
function ink(c: HTMLCanvasElement, ctx: Ctx, W: number, H: number, u: number) {
  const img = ctx.getImageData(0, 0, W, H), d = img.data, n = W * H, g = gray(d, n), e = sobel(gray(blurData(c, Math.max(1.5, 2 * u)), n), W, H);
  const period = Math.max(3, 5 * u);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = i * 4, gv = clamp((g[i] - 118) * 2.1 + 118);
    let inkV = 1 - sstep(62, 88, gv); // bayangan pekat
    if (inkV < 1) { const t = sstep(88, 150, gv), ph = ((x + y * .6) / period) % 1; inkV = Math.max(inkV, ph < (1 - t) * .62 ? .95 : 0); } // arsiran
    inkV = Math.max(inkV, clamp((e[i] - 90) / 90, 0, 1)); // kontur tebal
    const nx = (x / W - .5) * 2, ny = (y / H - .5) * 2, vg = sstep(.78, 1.5, Math.sqrt(nx * nx + ny * ny)); // vinyet tinta
    inkV = Math.max(inkV, vg * .92);
    const gr = (hash(x, y, 3) - .5) * 10;
    d[p] = clamp(mix(250, 14, inkV) + gr); d[p + 1] = clamp(mix(247, 12, inkV) + gr); d[p + 2] = clamp(mix(238, 22, inkV) + gr); d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // garis kecepatan hanya di cincin luar (tidak menutupi wajah)
  const R0 = Math.hypot(W, H) / 2; ctx.fillStyle = "rgba(14,12,22,.9)";
  for (let k = 0; k < 90; k++) {
    const a = hash(k, 1, 7) * Math.PI * 2, r0 = R0 * (.7 + hash(k, 2, 7) * .14), da = (.003 + hash(k, 3, 7) * .012);
    ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
    ctx.lineTo(W / 2 + Math.cos(a - da) * R0 * 1.15, H / 2 + Math.sin(a - da) * R0 * 1.15); ctx.lineTo(W / 2 + Math.cos(a + da) * R0 * 1.15, H / 2 + Math.sin(a + da) * R0 * 1.15); ctx.fill();
  }
}

/* ---------------- SHOUJO MANGA ---------------- */
function shoujo(c: HTMLCanvasElement, ctx: Ctx, W: number, H: number, u: number) {
  const img = ctx.getImageData(0, 0, W, H), d = img.data, n = W * H, bl = blurData(c, Math.max(2, 7 * u));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = i * 4, l = d[p] * .299 + d[p + 1] * .587 + d[p + 2] * .114;
    let r = mix(l, d[p], .78), gg = mix(l, d[p + 1], .78), b = mix(l, d[p + 2], .78); // saturasi lembut
    r = 255 * Math.pow(r / 255, .78) + 10; gg = 255 * Math.pow(gg / 255, .8) + 4; b = 255 * Math.pow(b / 255, .78) + 10; // terang & pastel
    const gl = .55; r = 255 - (255 - r) * (1 - bl[p] / 255 * gl); gg = 255 - (255 - gg) * (1 - bl[p + 1] / 255 * gl); b = 255 - (255 - b) * (1 - bl[p + 2] / 255 * gl); // glow screen
    const nx = (x / W - .5) * 2, ny = (y / H - .5) * 2, vg = sstep(.7, 1.45, Math.sqrt(nx * nx + ny * ny)) * .4; // vinyet pink
    r = mix(r, 255, vg); gg = mix(gg, 214, vg); b = mix(b, 232, vg);
    const gr = (hash(x, y, 4) - .5) * 8;
    d[p] = clamp(r + gr); d[p + 1] = clamp(gg + gr); d[p + 2] = clamp(b + gr); d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // titik halftone lembut di sudut + kilau + bokeh, selalu di luar area wajah
  ctx.fillStyle = "rgba(255,160,205,.32)"; const cell = 12 * u;
  for (let y = 0; y < H; y += cell) for (let x = (Math.round(y / cell) % 2) * cell / 2; x < W; x += cell) {
    const dc = Math.hypot(x / W - (x < W / 2 ? 0 : 1), y / H - (y < H / 2 ? 0 : 1)); // jarak ke sudut terdekat
    const rr = (1 - sstep(.05, .38, dc)) * 4.2 * u; if (rr > .5) { ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); }
  }
  for (let k = 0; k < 14; k++) { // bokeh
    const x = hash(k, 1, 9) * W, y = hash(k, 2, 9) * H; if (inFaceZone(x, y, W, H, .02)) continue;
    ctx.beginPath(); ctx.arc(x, y, (8 + hash(k, 3, 9) * 22) * u, 0, 7); ctx.fillStyle = `rgba(255,${200 + Math.round(hash(k, 4, 9) * 40)},230,${.16 + hash(k, 5, 9) * .16})`; ctx.fill();
  }
  for (let k = 0; k < 16; k++) { // kilau 4 sudut
    const x = hash(k, 1, 11) * W, y = hash(k, 2, 11) * H, r = (9 + hash(k, 3, 11) * 20) * u; if (inFaceZone(x, y, W, H, .03)) continue;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gr; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); ctx.fillStyle = "#fff"; ctx.globalAlpha = .95; sparkle4(ctx, x, y, r); ctx.fill(); ctx.globalAlpha = 1;
  }
}

/* ---------------- VINTAGE FILM ---------------- */
function vintage(c: HTMLCanvasElement, ctx: Ctx, W: number, H: number, u: number) {
  void c;
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4;
    let r = d[p] * 1.06 + 12, g = d[p + 1] * .98 + 6, b = d[p + 2] * .8 + 14; // hangat
    r = r * .9 + 24; g = g * .9 + 20; b = b * .88 + 22; // blacks terangkat (fade)
    const l = (r + g + b) / 3; r = mix(l, r, .85); g = mix(l, g, .85); b = mix(l, b, .8);
    const nx = (x / W - .5) * 2, ny = (y / H - .5) * 2, vg = sstep(.6, 1.5, Math.sqrt(nx * nx + ny * ny)) * .5;
    const gr = (hash(x, y, 5) - .5) * 30 + (hash(x >> 1, y >> 1, 6) - .5) * 16;
    d[p] = clamp(r * (1 - vg * .55) + gr); d[p + 1] = clamp(g * (1 - vg * .62) + gr); d[p + 2] = clamp(b * (1 - vg * .7) + gr); d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = "screen"; // light leak oranye di sisi kiri
  const lg = ctx.createLinearGradient(0, 0, W * .3, 0); lg.addColorStop(0, "rgba(255,120,40,.42)"); lg.addColorStop(1, "rgba(255,120,40,0)"); ctx.fillStyle = lg; ctx.fillRect(0, 0, W * .3, H);
  const rg = ctx.createRadialGradient(W, H * .1, 0, W, H * .1, W * .35); rg.addColorStop(0, "rgba(255,190,120,.3)"); rg.addColorStop(1, "rgba(255,190,120,0)"); ctx.fillStyle = rg; ctx.fillRect(W * .6, 0, W * .4, H);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,248,230,.55)"; ctx.fillStyle = "rgba(255,248,230,.5)"; ctx.lineWidth = Math.max(.6, u); // debu & goresan
  for (let k = 0; k < 40; k++) { const x = hash(k, 1, 13) * W, y = hash(k, 2, 13) * H; if (k % 3) { ctx.beginPath(); ctx.arc(x, y, (.6 + hash(k, 3, 13) * 1.6) * u, 0, 7); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (hash(k, 4, 13) - .5) * 14 * u, y + hash(k, 5, 13) * 30 * u); ctx.stroke(); } }
}

/** Terapkan look ke foto (cover-crop 4:3 ke W×H). "none" mengembalikan salinan apa adanya. */
export function processLook(src: Src, look: LookId, W = LOOK_W, H = LOOK_H): HTMLCanvasElement {
  const c = mk(W, H), ctx = c.getContext("2d", { willReadFrequently: true })!;
  const { w, h } = sizeOf(src), s = Math.max(W / w, H / h), sw = W / s, sh = H / s;
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(src, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, W, H);
  const u = W / LOOK_W;
  if (look === "pencil") pencil(c, ctx, W, H, u); else if (look === "screentone") screentone(c, ctx, W, H, u); else if (look === "ink") ink(c, ctx, W, H, u);
  else if (look === "shoujo") shoujo(c, ctx, W, H, u); else if (look === "vintage") vintage(c, ctx, W, H, u);
  return c;
}

/** Versi ber-cache untuk preview: kunci = objek gambar (WeakMap), jadi ganti-ganti filter tidak memproses ulang. */
const cache = new WeakMap<object, Map<LookId, HTMLCanvasElement>>();
export function lookedPhoto<T extends HTMLImageElement>(img: T, look: LookId): T | HTMLCanvasElement {
  if (look === "none") return img;
  let m = cache.get(img); if (!m) { m = new Map(); cache.set(img, m); }
  let c = m.get(look); if (!c) { c = processLook(img, look); m.set(look, c); }
  return c;
}

/** Foto contoh orisinal (ilustrasi anime sederhana) untuk thumbnail filter. Digambar sendiri, bukan aset luar. */
let sampleCache: HTMLCanvasElement | null = null;
export function samplePortrait(): HTMLCanvasElement {
  if (sampleCache) return sampleCache;
  const W = 408, H = 306, c = mk(W, H), x = c.getContext("2d")!;
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#9fb6ff"); bg.addColorStop(1, "#ffd0e4"); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,.5)"; for (const [cx, cy, r] of [[70, 70, 30], [100, 62, 22], [330, 50, 26], [350, 66, 18]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  x.fillStyle = "#2a2f5c"; x.beginPath(); x.ellipse(204, 330, 140, 100, 0, 0, 7); x.fill(); // seragam
  x.fillStyle = "#fff"; x.beginPath(); x.moveTo(170, 236); x.lineTo(204, 280); x.lineTo(238, 236); x.lineTo(222, 232); x.lineTo(204, 252); x.lineTo(186, 232); x.fill();
  x.fillStyle = "#c0334f"; x.beginPath(); x.moveTo(204, 256); x.lineTo(190, 290); x.lineTo(204, 280); x.lineTo(218, 290); x.fill();
  x.fillStyle = "#3a2a4a"; x.beginPath(); x.ellipse(204, 128, 100, 112, 0, 0, 7); x.fill(); // rambut belakang
  x.fillStyle = "#f6cdb6"; x.fillRect(190, 196, 28, 44); // leher
  const sk = x.createLinearGradient(0, 70, 0, 210); sk.addColorStop(0, "#ffe3d0"); sk.addColorStop(1, "#f2b9a0"); x.fillStyle = sk; x.beginPath(); x.ellipse(204, 140, 72, 82, 0, 0, 7); x.fill(); // wajah
  x.fillStyle = "#3a2a4a"; x.beginPath(); x.moveTo(128, 120); x.quadraticCurveTo(160, 40, 204, 52); x.quadraticCurveTo(250, 40, 280, 120); x.quadraticCurveTo(250, 96, 224, 104); x.quadraticCurveTo(210, 124, 196, 100); x.quadraticCurveTo(160, 96, 128, 120); x.fill(); // poni
  for (const dx of [-30, 30]) { // mata
    x.fillStyle = "#fff"; x.beginPath(); x.ellipse(204 + dx, 148, 14, 17, 0, 0, 7); x.fill();
    x.fillStyle = "#4a5ac8"; x.beginPath(); x.ellipse(204 + dx, 150, 10, 14, 0, 0, 7); x.fill();
    x.fillStyle = "#1a1530"; x.beginPath(); x.ellipse(204 + dx, 151, 5, 8, 0, 0, 7); x.fill();
    x.fillStyle = "#fff"; x.beginPath(); x.arc(204 + dx - 3, 144, 3.4, 0, 7); x.fill();
    x.strokeStyle = "#3a2a4a"; x.lineWidth = 3; x.beginPath(); x.arc(204 + dx, 146, 15, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
    x.fillStyle = "rgba(255,120,150,.35)"; x.beginPath(); x.ellipse(204 + dx * 1.7, 172, 11, 6, 0, 0, 7); x.fill();
  }
  x.strokeStyle = "#c0505f"; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.arc(204, 176, 10, .25, Math.PI - .25); x.stroke();
  x.fillStyle = "#ffc2dc"; for (const [px, py, r] of [[40, 200, 8], [360, 210, 9], [60, 250, 6], [330, 260, 7]]) { x.beginPath(); x.ellipse(px, py, r, r * .6, .6, 0, 7); x.fill(); }
  return (sampleCache = c);
}
const thumbCache = new Map<LookId, string>();
export function lookThumb(look: LookId): string {
  let t = thumbCache.get(look); if (!t) { t = processLook(samplePortrait(), look, 204, 153).toDataURL("image/jpeg", .85); thumbCache.set(look, t); }
  return t;
}
