// Photo frame photostrip. SATU renderer dipakai untuk preview studio, preview pembayaran, thumbnail, dan file unduhan,
// sehingga hasil export identik dengan preview. Semua dekorasi digambar di dalam clip yang MENGECUALIKAN kotak foto,
// jadi frame tidak pernah menyentuh piksel foto. Tidak ada teks/branding pada photostrip.

export const STRIP_W = 900, PAD = 42, GAP = 22, PH_W = STRIP_W - PAD * 2, PH_H = Math.round(PH_W * 3 / 4), BOTTOM = 100;
export const STRIP_H = PAD * 2 + PH_H * 4 + GAP * 3 + BOTTOM; // 2698
export const photoRect = (i: number) => ({ x: PAD, y: PAD + i * (PH_H + GAP), w: PH_W, h: PH_H });

import { ALL_FRAMES, CLASSIC_FRAMES, COLLECTION_FRAMES, type CollectionFrameId, type FrameId } from "../collection/catalog";
import { collectionFill, decorateCollection, type FrameKit } from "./collectionFrames";
export type { FrameId };
/** FRAMES = 7 frame klasik (baris "PILIH FRAME"). ALL_FRAMES = klasik + 9 tema koleksi. */
export const FRAMES: { id: FrameId; name: string }[] = CLASSIC_FRAMES.map(f => ({ id: f.id, name: f.name }));
export { ALL_FRAMES };
const isCollection = (id: FrameId): id is CollectionFrameId => COLLECTION_FRAMES.some(f => f.id === id);

type Img = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
type Ctx = CanvasRenderingContext2D;
const imgSize = (i: Img) => i instanceof HTMLImageElement ? { w: i.naturalWidth, h: i.naturalHeight } : { w: i.width, h: i.height };

/* ---------- utilitas ---------- */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const GAP_Y = (k: number) => PAD + PH_H * (k + 1) + GAP * k + GAP / 2; // pusat celah ke-k (0..2)
const BAND_Y = (PAD + PH_H * 4 + GAP * 3 + STRIP_H) / 2; // pusat pita bawah (di bawah foto ke-4)

function vGrad(ctx: Ctx, stops: [number, string][]) { const g = ctx.createLinearGradient(0, 0, 0, STRIP_H); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function petal(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string, stroke?: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-.5 * s, -.3 * s, -.5 * s, -.9 * s, -.17 * s, -s); ctx.lineTo(0, -.88 * s); ctx.lineTo(.17 * s, -s); ctx.bezierCurveTo(.5 * s, -.9 * s, .5 * s, -.3 * s, 0, 0); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); } ctx.restore();
}
function flower(ctx: Ctx, x: number, y: number, r: number, rot: number, fill = "#ffc4de", stroke = "#f07fb5") {
  for (let k = 0; k < 5; k++) petal(ctx, x, y, r, rot + k * 2 * Math.PI / 5, fill, stroke);
  ctx.beginPath(); ctx.arc(x, y, r * .17, 0, 7); ctx.fillStyle = "#ffd76a"; ctx.fill();
}
function star5(ctx: Ctx, x: number, y: number, r: number, rot = 0) {
  ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = rot - Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
}
function sparkle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * .12, y - r * .12, x + r, y); ctx.quadraticCurveTo(x + r * .12, y + r * .12, x, y + r);
  ctx.quadraticCurveTo(x - r * .12, y + r * .12, x - r, y); ctx.quadraticCurveTo(x - r * .12, y - r * .12, x, y - r); ctx.closePath();
}
function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y + s * .9); ctx.bezierCurveTo(x - s * 1.3, y + s * .1, x - s * .8, y - s * .9, x, y - s * .35); ctx.bezierCurveTo(x + s * .8, y - s * .9, x + s * 1.3, y + s * .1, x, y + s * .9); ctx.closePath();
}
function bow(ctx: Ctx, x: number, y: number, s: number, c1: string, c2: string) {
  ctx.lineJoin = "round"; ctx.lineWidth = Math.max(2, s * .12); ctx.strokeStyle = "#fff";
  for (const d of [-1, 1]) { // ekor pita
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d * s * .55, y + s * 1.15); ctx.lineTo(x + d * s * .15, y + s * .95); ctx.lineTo(x, y); ctx.fillStyle = c1; ctx.fill(); ctx.stroke(); }
  for (const d of [-1, 1]) { // cuping
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + d * s * .6, y - s * 1.15, x + d * s * 1.75, y - s * .95, x + d * s * 1.6, y);
    ctx.bezierCurveTo(x + d * s * 1.75, y + s * .95, x + d * s * .6, y + s * 1.15, x, y); ctx.closePath(); ctx.fillStyle = c1; ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(x, y, s * .3, 0, 7); ctx.fillStyle = c2; ctx.fill(); ctx.stroke();
}
function crescent(ctx: Ctx, x: number, y: number, R: number, fill: string) {
  ctx.save(); ctx.beginPath(); ctx.rect(x - R * 3, y - R * 3, R * 6, R * 6); ctx.arc(x + R * .5, y - R * .25, R * .86, 0, 7); ctx.clip("evenodd");
  ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
}
/** Stiker: bentuk dengan kontur putih tebal. */
function sticker(ctx: Ctx, path: () => void, fill: string, outline = "#fff") {
  path(); ctx.lineJoin = "round"; ctx.lineWidth = 9; ctx.strokeStyle = outline; ctx.stroke(); ctx.fillStyle = fill; ctx.fill();
}
function smiley(ctx: Ctx, x: number, y: number, r: number) {
  sticker(ctx, () => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); }, "#ffe27a");
  ctx.fillStyle = "#6a4a4a"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * .36, y - r * .15, r * .1, 0, 7); ctx.fill(); }
  ctx.strokeStyle = "#6a4a4a"; ctx.lineWidth = r * .09; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(x, y + r * .05, r * .42, .2, Math.PI - .2); ctx.stroke();
  ctx.fillStyle = "#ff9fbf"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * .58, y + r * .22, r * .13, 0, 7); ctx.fill(); }
}

/* ---------- desain tiap frame: latar + dekorasi (dekorasi di-clip di luar kotak foto) ---------- */
function background(ctx: Ctx, id: FrameId) {
  switch (id) {
    case "basic": ctx.fillStyle = "#fffdfb"; break;
    case "minimalist": ctx.fillStyle = vGrad(ctx, [[0, "#ffffff"], [.5, "#fff5f9"], [1, "#f3f0ff"]]); break;
    case "sakura": ctx.fillStyle = vGrad(ctx, [[0, "#fff9fb"], [1, "#ffe3ee"]]); break;
    case "scrapbook": ctx.fillStyle = "#fff4e4"; break;
    case "celestial": ctx.fillStyle = vGrad(ctx, [[0, "#1a1d52"], [.55, "#3a2f84"], [1, "#7b64c9"]]); break;
    case "pink": ctx.fillStyle = "#ffe2ee"; break;
    case "retro": ctx.fillStyle = "#f5ead2"; break;
    default: if (isCollection(id)) ctx.fillStyle = collectionFill(ctx, id, KIT);
  }
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);
}
function outlineAll(ctx: Ctx, off: number, lw: number, color: string, dash: number[] = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash(dash);
  for (let i = 0; i < 4; i++) { const r = photoRect(i); ctx.strokeRect(r.x - off, r.y - off, r.w + off * 2, r.h + off * 2); } ctx.restore();
}
function matAll(ctx: Ctx, m: number, color: string) { ctx.fillStyle = color; for (let i = 0; i < 4; i++) { const r = photoRect(i); ctx.fillRect(r.x - m, r.y - m, r.w + m * 2, r.h + m * 2); } }

function decorate(ctx: Ctx, id: FrameId) {
  if (isCollection(id)) { decorateCollection(ctx, id, KIT); return; }
  const R = rng(id.length * 977 + id.charCodeAt(0));
  switch (id) {
    case "basic": break;
    case "minimalist": {
      outlineAll(ctx, 7, 2, "#e6dcf2");
      [["#ffd1e3", -34], ["#d9ccff", 0], ["#c9ecdf", 34]].forEach(([c, dx]) => { ctx.beginPath(); ctx.arc(STRIP_W / 2 + (dx as number), BAND_Y, 8, 0, 7); ctx.fillStyle = c as string; ctx.fill(); });
      ctx.fillStyle = "#e9dff3"; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(STRIP_W / 2, GAP_Y(k), 3, 0, 7); ctx.fill(); }
      break;
    }
    case "sakura": {
      const cols = ["#ffc2da", "#ffb0cf", "#ffd9e8", "#ff9fc3"];
      for (const side of [0, 1]) for (let k = 0; k < 70; k++) petal(ctx, side ? STRIP_W - 6 - R() * 30 : 6 + R() * 30, R() * (STRIP_H - 150), 11 + R() * 9, R() * 6.28, cols[k % 4], "rgba(240,127,181,.55)");
      for (const side of [0, 1]) for (let k = 0; k < 9; k++) flower(ctx, side ? STRIP_W - 21 : 21, 120 + k * 275 + (side ? 130 : 0), 15, k * 1.3, "#ffc4de", "#f07fb5");
      for (let k = 0; k < 3; k++) for (const dx of [-170, 0, 170]) flower(ctx, STRIP_W / 2 + dx, GAP_Y(k), 8, k + dx, "#ffc4de", "#f07fb5");
      // ranting sakura di pita bawah
      const by = BAND_Y; ctx.strokeStyle = "#9b6b7d"; ctx.lineCap = "round"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-10, by + 26); ctx.bezierCurveTo(220, by + 52, 380, by - 14, 910, by + 22); ctx.stroke();
      ctx.lineWidth = 4; for (const [x, y, ex, ey] of [[150, by + 38, 120, by + 8], [420, by + 16, 450, by - 22], [650, by + 10, 690, by + 44], [800, by + 22, 820, by - 6]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 - 8, ex, ey); ctx.stroke(); }
      for (const [x, y, rot] of [[90, by + 18, -.6], [300, by + 30, .5], [560, by - 4, -.4], [760, by + 4, .4]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.ellipse(18, 0, 20, 8, 0, 0, 7); ctx.fillStyle = "#a9dcb8"; ctx.fill(); ctx.restore(); }
      [[120, by + 6, 30], [210, by + 36, 24], [340, by + 22, 32], [450, by - 20, 28], [560, by + 2, 34], [690, by + 40, 26], [820, by - 8, 30], [60, by + 40, 22]].forEach(([x, y, r], i) => flower(ctx, x, y, r, i * .9, i % 2 ? "#ffd2e4" : "#ffbad6"));
      break;
    }
    case "scrapbook": {
      ctx.fillStyle = "#f0dcc0"; for (let y = 14; y < STRIP_H; y += 28) for (let x = 14; x < STRIP_W; x += 28) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); }
      matAll(ctx, 9, "#ffffff");
      const tape = ["#ffc9de", "#c8e6ff", "#d9f2c9", "#ffe9a8"];
      for (let i = 0; i < 4; i++) { const r = photoRect(i); for (const [cx, cy, rot, k] of [[r.x + 6, r.y + 4, -.62, i], [r.x + r.w - 6, r.y + r.h - 4, -.62, i + 2]] as [number, number, number, number][]) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = tape[k % 4]; ctx.globalAlpha = .92; ctx.fillRect(-38, -12, 76, 24);
        ctx.globalAlpha = .45; ctx.fillStyle = "#fff"; for (let s = -34; s < 38; s += 16) ctx.fillRect(s, -12, 7, 24); ctx.restore(); } }
      for (let k = 0; k < 18; k++) { const left = k % 2 === 0, x = left ? 21 : STRIP_W - 21, y = 120 + k * 140, t = k % 3;
        if (t === 0) sticker(ctx, () => star5(ctx, x, y, 13, .3), "#ffd54d"); else if (t === 1) sticker(ctx, () => heart(ctx, x, y, 10), "#ff8fb8"); else { sticker(ctx, () => { ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); }, "#fff"); flower(ctx, x, y, 11, k, "#ffc4de", "#f07fb5"); } }
      [[300, 2628, "star"], [450, 2622, "smile"], [600, 2628, "heart"], [150, 2632, "flower"], [750, 2632, "cloud"]].forEach(([x, y, k]) => {
        const X = x as number, Y = y as number;
        if (k === "star") sticker(ctx, () => star5(ctx, X, Y, 30, .2), "#ffd54d");
        else if (k === "smile") smiley(ctx, X, Y, 32);
        else if (k === "heart") sticker(ctx, () => heart(ctx, X, Y, 26), "#ff8fb8");
        else if (k === "flower") { sticker(ctx, () => { ctx.beginPath(); ctx.arc(X, Y, 28, 0, 7); }, "#ffffff"); flower(ctx, X, Y, 26, .2, "#ffc4de", "#f07fb5"); }
        else sticker(ctx, () => { ctx.beginPath(); ctx.arc(X - 16, Y + 6, 15, 0, 7); ctx.arc(X + 2, Y - 6, 20, 0, 7); ctx.arc(X + 22, Y + 6, 15, 0, 7); ctx.rect(X - 16, Y + 6, 38, 15); }, "#cfe8ff");
      });
      ctx.fillStyle = "#ffb74d"; for (let k = 0; k < 3; k++) { sparkle(ctx, 150, GAP_Y(k), 9); ctx.fill(); sparkle(ctx, 750, GAP_Y(k), 9); ctx.fill(); }
      break;
    }
    case "celestial": {
      for (let k = 0; k < 520; k++) { const r = R(); ctx.beginPath(); ctx.arc(R() * STRIP_W, R() * STRIP_H, .8 + r * 1.9, 0, 7); ctx.fillStyle = `rgba(255,255,255,${(.35 + R() * .65).toFixed(2)})`; ctx.fill(); }
      ctx.fillStyle = "#fff6c9"; for (let k = 0; k < 46; k++) { sparkle(ctx, R() * STRIP_W, R() * STRIP_H, 5 + R() * 7); ctx.fill(); }
      outlineAll(ctx, 6, 2, "#e4d9ff");
      const g = ctx.createRadialGradient(STRIP_W / 2, BAND_Y, 4, STRIP_W / 2, BAND_Y, 70); g.addColorStop(0, "rgba(255,241,184,.55)"); g.addColorStop(1, "rgba(255,241,184,0)"); ctx.fillStyle = g; ctx.fillRect(STRIP_W / 2 - 70, BAND_Y - 70, 140, 140);
      crescent(ctx, STRIP_W / 2, BAND_Y, 38, "#fff1b8");
      for (const [dx, dy, r] of [[-120, -12, 13], [-190, 14, 9], [120, 10, 14], [190, -14, 9], [-70, 26, 7], [74, -26, 8]]) { ctx.fillStyle = "#fff"; sparkle(ctx, STRIP_W / 2 + dx, BAND_Y + dy, r); ctx.fill(); }
      ctx.fillStyle = "#ffe08a"; for (let k = 0; k < 3; k++) { star5(ctx, STRIP_W / 2, GAP_Y(k), 8); ctx.fill(); }
      break;
    }
    case "pink": {
      ctx.fillStyle = "#ffd0e3"; for (let r = 0, y = 20; y < STRIP_H; y += 46, r++) for (let x = (r % 2) * 30 + 14; x < STRIP_W; x += 60) { ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); }
      matAll(ctx, 9, "#ffffff"); outlineAll(ctx, 12, 2.5, "#ff9fc4", [7, 6]);
      ctx.fillStyle = "#ff8fb8"; for (let k = 0; k < 3; k++) for (const dx of [-110, 0, 110]) { heart(ctx, STRIP_W / 2 + dx, GAP_Y(k), 7); ctx.fill(); }
      for (const side of [0, 1]) for (let k = 0; k < 9; k++) { const x = side ? STRIP_W - 21 : 21, y = 150 + k * 290; if (k % 2) { ctx.fillStyle = "#ff8fb8"; heart(ctx, x, y, 9); ctx.fill(); } else { ctx.fillStyle = "#fff"; sparkle(ctx, x, y, 12); ctx.fill(); } }
      [[130, 2622, 22, "#ff7fb0"], [450, 2618, 28, "#ff5f9f"], [770, 2622, 22, "#ff7fb0"]].forEach(([x, y, s, c]) => bow(ctx, x as number, y as number, s as number, c as string, "#ffe0ee"));
      for (const [x, y, s] of [[290, 2620, 16], [610, 2620, 16], [210, 2650, 10], [700, 2652, 10]]) { ctx.fillStyle = "#ff9fc4"; heart(ctx, x, y, s); ctx.fill(); }
      for (const [x, y] of [[360, 2650], [540, 2652], [450, 2680]]) { ctx.fillStyle = "#fff"; sparkle(ctx, x, y, 10); ctx.fill(); }
      break;
    }
    case "retro": {
      ctx.fillStyle = "#e6d6b4"; for (let k = 0; k < 900; k++) { ctx.beginPath(); ctx.arc(R() * STRIP_W, R() * STRIP_H, .7 + R() * 1.1, 0, 7); ctx.fill(); }
      outlineAll(ctx, 5, 4, "#2b2320");
      for (const side of [0, 1]) for (let y = 30; y < STRIP_H - 160; y += 46) { ctx.fillStyle = "#fffaf0"; ctx.strokeStyle = "#2b2320"; ctx.lineWidth = 2; const x = side ? STRIP_W - 33 : 19; ctx.beginPath(); ctx.roundRect(x, y, 14, 22, 4); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = "#c0392b"; for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(STRIP_W / 2, GAP_Y(k)); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore(); }
      ctx.beginPath(); ctx.arc(STRIP_W / 2, BAND_Y - 14, 34, 0, 7); ctx.fillStyle = "#c0392b"; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(18, 2610, STRIP_W - 36, STRIP_H - 18 - 2610); ctx.clip();
      const wy = BAND_Y + 8; ctx.lineWidth = 2.5; ctx.strokeStyle = "#2e6f9e"; ctx.fillStyle = "#f5ead2";
      for (let row = 0; row < 5; row++) for (let x = -30 + (row % 2) * 30; x < STRIP_W + 60; x += 60) { const y = wy + row * 14; for (const rr of [30, 22, 14, 6]) { ctx.beginPath(); ctx.arc(x, y, rr, Math.PI, 0); ctx.lineTo(x + rr, y + 40); ctx.lineTo(x - rr, y + 40); ctx.closePath(); if (rr === 30) ctx.fill(); ctx.stroke(); } }
      ctx.restore();
      ctx.lineWidth = 4; ctx.strokeStyle = "#c0392b"; ctx.strokeRect(8, 8, STRIP_W - 16, STRIP_H - 16);
      ctx.lineWidth = 2; ctx.strokeStyle = "#2e6f77"; ctx.strokeRect(15, 15, STRIP_W - 30, STRIP_H - 30);
      break;
    }
  }
}

/* ---------- aksen mode tampilan (Kawaii / Boy) ----------
   Tanpa teks. Digambar di dalam clip yang sama (di luar kotak foto), kecil dan hanya di tepi, supaya frame pilihan pengguna tetap terbaca. */
export type StripMode = "kawaii" | "boy" | "none";

function tape(ctx: Ctx, cx: number, cy: number, deg: number, w: number, h: number, fill: string) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(deg * Math.PI / 180);
  ctx.fillStyle = fill; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = "rgba(255,255,255,.4)"; for (let x = -w / 2 + 14; x < w / 2 - 8; x += 26) ctx.fillRect(x, -h / 2, 9, h); // garis washi
  ctx.restore();
}
function modeAccents(ctx: Ctx, mode: StripMode) {
  if (mode === "none") return;
  const W = STRIP_W, H = STRIP_H, gapY = (i: number) => PAD + i * (PH_H + GAP) + PH_H + GAP / 2;
  ctx.save();
  if (mode === "kawaii") { // scrapbook: washi tape di sudut, pita dan kilau di pita bawah, hati dan bintang kecil di celah
    tape(ctx, 40, 34, -38, 200, 46, "rgba(243,168,184,.94)"); tape(ctx, W - 40, 34, 38, 200, 46, "rgba(250,214,150,.94)");
    bow(ctx, W / 2, H - 50, 27, "#E0566F", "#FFF3E8");
    ctx.fillStyle = "#F4A09A"; for (const d of [-1, 1]) { sparkle(ctx, W / 2 + d * 150, H - 52, 15); ctx.fill(); sparkle(ctx, W / 2 + d * 208, H - 38, 8); ctx.fill(); }
    for (let i = 0; i < 3; i++) for (const x of [21, W - 21]) { ctx.fillStyle = (i + (x > 100 ? 1 : 0)) % 2 ? "#F4A09A" : "#F07A92"; if ((i + (x > 100 ? 1 : 0)) % 2) { sparkle(ctx, x, gapY(i), 9); ctx.fill(); } else { heart(ctx, x, gapY(i), 8); ctx.fill(); } }
  } else { // street editorial: bingkai hairline + tanda potong, silang registrasi di celah, penggaris dan penanda di pita bawah
    const c = "rgba(142,154,171,.95)"; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = "butt";
    ctx.lineWidth = 2; ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.lineWidth = 4; const m = 9, L = 40; ctx.beginPath();
    ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m); ctx.moveTo(W - m - L, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + L);
    ctx.moveTo(m, H - m - L); ctx.lineTo(m, H - m); ctx.lineTo(m + L, H - m); ctx.moveTo(W - m - L, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - L); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 3; i++) for (const x of [21, W - 21]) { ctx.moveTo(x - 9, gapY(i)); ctx.lineTo(x + 9, gapY(i)); ctx.moveTo(x, gapY(i) - 9); ctx.lineTo(x, gapY(i) + 9); } ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 20; k++) { const x = W / 2 - 100 + k * 10, tall = k % 5 === 0; ctx.moveTo(x, H - 66); ctx.lineTo(x, H - (tall ? 36 : 50)); } ctx.stroke();
    ctx.fillRect(PAD + 4, H - 62, 20, 20); ctx.lineWidth = 3; for (let k = 0; k < 4; k++) ctx.strokeRect(W - PAD - 24 - k * 32, H - 62, 20, 20);
  }
  ctx.restore();
}

/* ---------- renderer utama ---------- */
function drawPhoto(ctx: Ctx, img: Img | null | undefined, i: number, mode: StripMode) {
  const r = photoRect(i);
  ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (img) {
    const { w, h } = imgSize(img); const s = Math.max(r.w / w, r.h / h), sw = r.w / s, sh = r.h / s;
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, r.x, r.y, r.w, r.h);
  } else { // slot kosong
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    if (mode === "boy") { // slot kosong: abu dingin + tanda silang bidik
      ctx.fillStyle = "#D5DAE0"; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = "rgba(60,72,90,.45)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 34, cy); ctx.lineTo(cx + 34, cy); ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy + 34); ctx.stroke();
    } else if (mode === "kawaii") { ctx.fillStyle = "#F7E3E0"; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.fillStyle = "rgba(194,48,70,.3)"; sparkle(ctx, cx, cy, 46); ctx.fill(); }
    else { ctx.fillStyle = "#EFE2D8"; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.fillStyle = "rgba(196,69,47,.28)"; sparkle(ctx, cx, cy, 46); ctx.fill(); }
  }
  ctx.restore();
}

/** Render photostrip penuh. scale=1 -> 900×2698 (resolusi export). photos: 4 gambar (null = slot kosong). */
export function renderStrip(ctx: Ctx, frame: FrameId, photos: (Img | null | undefined)[], scale = 1, mode: StripMode = "none") {
  ctx.save(); ctx.scale(scale, scale);
  background(ctx, frame);
  ctx.save(); // clip evenodd: dekorasi hanya di luar keempat kotak foto
  ctx.beginPath(); ctx.rect(0, 0, STRIP_W, STRIP_H); for (let i = 0; i < 4; i++) { const r = photoRect(i); ctx.rect(r.x, r.y, r.w, r.h); } ctx.clip("evenodd");
  decorate(ctx, frame);
  modeAccents(ctx, mode);
  ctx.restore();
  for (let i = 0; i < 4; i++) drawPhoto(ctx, photos[i], i, mode);
  ctx.restore();
}

/** Helper yang dibagikan ke frame tema koleksi (frames/collectionFrames.ts). */
const KIT: FrameKit = { W: STRIP_W, H: STRIP_H, bandY: BAND_Y, photoRect, gapY: GAP_Y, rng, petal, flower, star5, sparkle, heart, bow, outlineAll, matAll, vGrad };
