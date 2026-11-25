// Desain frame tema "Anime & Japanese Culture Collection". Semua orisinal (canvas vector), tanpa logo/karakter resmi.
// Dipanggil dari photoFrames.ts di dalam clip evenodd: dekorasi tidak pernah menyentuh kotak foto (area foto = "transparan").
// Helper dasar diteruskan lewat `k` (kit) agar tidak ada import melingkar dengan photoFrames.ts.
import type { CollectionFrameId } from "../collection/catalog";

type Ctx = CanvasRenderingContext2D;
export type FrameKit = {
  W: number; H: number; bandY: number;
  photoRect: (i: number) => { x: number; y: number; w: number; h: number };
  gapY: (k: number) => number;
  rng: (seed: number) => () => number;
  petal: (ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string, stroke?: string) => void;
  flower: (ctx: Ctx, x: number, y: number, r: number, rot: number, fill?: string, stroke?: string) => void;
  star5: (ctx: Ctx, x: number, y: number, r: number, rot?: number) => void;
  sparkle: (ctx: Ctx, x: number, y: number, r: number) => void;
  heart: (ctx: Ctx, x: number, y: number, s: number) => void;
  bow: (ctx: Ctx, x: number, y: number, s: number, c1: string, c2: string) => void;
  outlineAll: (ctx: Ctx, off: number, lw: number, color: string, dash?: number[]) => void;
  matAll: (ctx: Ctx, m: number, color: string) => void;
  vGrad: (ctx: Ctx, stops: [number, string][]) => CanvasGradient;
};

const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Zen Maru Gothic','Nunito','Hiragino Sans','Yu Gothic',system-ui,sans-serif";
const IMPACT = "Impact,'Arial Narrow Bold','Arial Black',sans-serif";
const CJK = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP','MS Mincho','Hiragino Sans','Yu Gothic',serif";

type TextOpt = { size: number; color: string; font?: string; weight?: string; style?: string; align?: CanvasTextAlign; track?: number; stroke?: string; strokeW?: number; rot?: number };
function text(ctx: Ctx, s: string, x: number, y: number, o: TextOpt) {
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
  ctx.font = `${o.style ?? "normal"} ${o.weight ?? "800"} ${o.size}px ${o.font ?? SANS}`; ctx.textAlign = o.align ?? "center"; ctx.textBaseline = "middle";
  (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${o.track ?? 0}px`;
  if (o.stroke) { ctx.lineJoin = "round"; ctx.lineWidth = o.strokeW ?? 6; ctx.strokeStyle = o.stroke; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = o.color; ctx.fillText(s, 0, 0); ctx.restore();
}
function swirl(ctx: Ctx, x: number, y: number, r: number, color: string, lw: number) {
  ctx.beginPath(); for (let a = 0; a <= Math.PI * 4; a += .18) { const rr = r * a / (Math.PI * 4); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.stroke();
}
function shuriken(ctx: Ctx, x: number, y: number, r: number, fill: string, hole: string, rot = 0) {
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .3 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#0a0d18"; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * .16, 0, 7); ctx.fillStyle = hole; ctx.fill();
}
function wheel(ctx: Ctx, x: number, y: number, r: number) {
  ctx.lineCap = "round"; ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3); ctx.stroke(); }
  ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.fillStyle = "#a3261f"; ctx.beginPath(); ctx.arc(x, y, r * .3, 0, 7); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
}
function lightstick(ctx: Ctx, x: number, y: number, len: number, rot: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.shadowColor = color; ctx.shadowBlur = 22;
  const g = ctx.createLinearGradient(0, -len, 0, 0); g.addColorStop(0, "#fff"); g.addColorStop(.25, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-9, -len, 18, len * .72, 9); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = "#1b1740"; ctx.fillRect(-5, -len * .28, 10, len * .28); ctx.fillStyle = color; ctx.fillRect(-7, -len * .3, 14, 5); ctx.restore();
}
function seigaiha(ctx: Ctx, x0: number, y0: number, w: number, h: number, r: number, stroke: string, fill: string) {
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); ctx.lineWidth = 2; ctx.strokeStyle = stroke;
  for (let row = 0, y = y0 + h + r * .5; y > y0 - r; y -= r * .5, row++) for (let x = x0 - r + (row % 2) * r; x < x0 + w + r; x += r * 2) {
    for (const rr of [r, r * .72, r * .44, r * .18]) { ctx.beginPath(); ctx.arc(x, y, rr, Math.PI, 0); ctx.closePath(); if (rr === r) { ctx.fillStyle = fill; ctx.fill(); } ctx.stroke(); }
  }
  ctx.restore();
}

export function collectionFill(ctx: Ctx, id: CollectionFrameId, k: FrameKit): string | CanvasGradient {
  switch (id) {
    case "pirate": return k.vGrad(ctx, [[0, "#f3e3c0"], [.5, "#ead2a0"], [1, "#d6b377"]]);
    case "shinobi": return k.vGrad(ctx, [[0, "#090c17"], [.6, "#12203d"], [1, "#1d2c52"]]);
    case "military": return "#2c3627";
    case "photocard": return k.vGrad(ctx, [[0, "#ffd6ea"], [.5, "#ffe9f4"], [1, "#e9dcff"]]);
    case "concert": return k.vGrad(ctx, [[0, "#080626"], [.5, "#2a0f55"], [1, "#5a147a"]]);
    case "graduation": return k.vGrad(ctx, [[0, "#d6eaff"], [.6, "#f0f7ff"], [1, "#ffe4ef"]]);
    case "idolmag": return "#fff6fa";
    case "jpmag": return "#f5efe3";
    case "vintagejp": return k.vGrad(ctx, [[0, "#ecd6a6"], [1, "#dcbf8a"]]);
  }
}

export function decorateCollection(ctx: Ctx, id: CollectionFrameId, k: FrameKit) {
  const { W, H, bandY } = k, R = k.rng(id.length * 131 + id.charCodeAt(1) * 7);
  switch (id) {
    case "pirate": { // poster buronan di kertas tua + tali + kemudi
      ctx.strokeStyle = "rgba(120,80,40,.12)"; ctx.lineWidth = 1; for (let n = 0; n < 700; n++) { const x = R() * W, y = R() * H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R() * 18 - 9, y + R() * 18 - 9); ctx.stroke(); }
      for (let n = 0; n < 16; n++) { const x = R() * W, y = R() * H, r = 40 + R() * 90, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(120,70,30,.14)"); g.addColorStop(1, "rgba(120,70,30,0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      for (const x0 of [3, W - 39]) { ctx.fillStyle = "#8a5e34"; ctx.fillRect(x0, 0, 36, H); ctx.lineCap = "round"; for (let y = -8; y < H; y += 13) { ctx.strokeStyle = "#4a2e18"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0 + 4, y); ctx.lineTo(x0 + 32, y + 10); ctx.stroke(); ctx.strokeStyle = "#d3ac74"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 4, y + 1); ctx.lineTo(x0 + 32, y + 11); ctx.stroke(); } }
      k.outlineAll(ctx, 6, 3, "#4a2e18"); k.outlineAll(ctx, 10, 2, "#a3261f");
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.setLineDash([12, 9]); ctx.strokeStyle = "#a3261f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = "#4a2e18"; k.star5(ctx, W / 2, y, 9); ctx.fill(); }
      wheel(ctx, 100, bandY, 36); wheel(ctx, W - 100, bandY, 36);
      text(ctx, "WANTED", W / 2, bandY - 20, { size: 74, color: "#3a2414", font: SERIF, weight: "900", track: 6 });
      text(ctx, "ADVENTURE CREW · REWARD", W / 2, bandY + 34, { size: 20, color: "#a3261f", font: SERIF, weight: "800", track: 4 });
      ctx.strokeStyle = "#4a2e18"; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 20; x <= W - 20; x += 6) ctx.lineTo(x, H - 14 + Math.sin(x / 16) * 4); ctx.stroke();
      break;
    }
    case "shinobi": { // malam desa ninja: awan, pusaran chakra, kain merah, shuriken
      for (let n = 0; n < 160; n++) { ctx.fillStyle = `rgba(255,255,255,${(.2 + R() * .6).toFixed(2)})`; ctx.beginPath(); ctx.arc(R() * W, R() * H, .6 + R() * 1.4, 0, 7); ctx.fill(); }
      const bg = ctx.createRadialGradient(W / 2, bandY, 10, W / 2, bandY, 330); bg.addColorStop(0, "rgba(255,138,31,.45)"); bg.addColorStop(1, "rgba(255,138,31,0)"); ctx.fillStyle = bg; ctx.fillRect(0, bandY - 330, W, 660);
      for (const side of [0, 1]) for (let n = 0; n < 11; n++) { const x = side ? W - 21 : 21, y = 70 + n * 245 + (side ? 120 : 0); swirl(ctx, x, y, 14, n % 2 ? "#4f78c8" : "#ff8a1f", 3); ctx.beginPath(); ctx.moveTo(x - 14, y + 16); ctx.quadraticCurveTo(x, y + 26, x + 14, y + 16); ctx.strokeStyle = n % 2 ? "#4f78c8" : "#ff8a1f"; ctx.lineWidth = 3; ctx.stroke(); }
      k.outlineAll(ctx, 5, 3, "#ff8a1f");
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.fillStyle = "#c62828"; ctx.fillRect(0, y - 6, W, 12); ctx.setLineDash([6, 6]); ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, y - 3); ctx.lineTo(W, y - 3); ctx.moveTo(0, y + 3); ctx.lineTo(W, y + 3); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = "#b9c4dc"; ctx.beginPath(); ctx.roundRect(W / 2 - 34, y - 10, 68, 20, 4); ctx.fill(); ctx.strokeStyle = "#0a0d18"; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(W / 2 - 26, y); ctx.lineTo(W / 2 + 26, y); ctx.stroke(); }
      ctx.save(); ctx.shadowColor = "#ff8a1f"; ctx.shadowBlur = 18; swirl(ctx, 125, bandY, 46, "#ff8a1f", 6); ctx.restore(); swirl(ctx, 125, bandY, 46, "#ffd9a0", 2);
      shuriken(ctx, W - 125, bandY, 44, "#c9d3ea", "#0a0d18", .3);
      text(ctx, "SHINOBI", W / 2, bandY - 12, { size: 70, color: "#ff8a1f", font: IMPACT, weight: "400", style: "italic", track: 6, stroke: "#090c17", strokeW: 9 });
      text(ctx, "HIDDEN CLOUD VILLAGE", W / 2, bandY + 40, { size: 18, color: "#8fb0ff", font: SANS, weight: "800", track: 6 });
      break;
    }
    case "military": { // pelat baja, kamuflase, emblem bersayap
      for (let n = 0; n < 28; n++) { ctx.fillStyle = n % 2 ? "rgba(58,74,48,.55)" : "rgba(22,28,20,.5)"; ctx.beginPath(); ctx.ellipse(R() * W, R() * H, 40 + R() * 90, 20 + R() * 50, R() * 3, 0, 7); ctx.fill(); }
      for (let n = 0; n < 900; n++) { ctx.fillStyle = R() > .5 ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.05)"; ctx.fillRect(R() * W, R() * H, 2, 2); }
      k.outlineAll(ctx, 6, 3, "#9aa093");
      for (let i = 0; i < 4; i++) { const r = k.photoRect(i); ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 4; ctx.lineCap = "butt";
        for (const [cx, cy, sx, sy] of [[r.x - 11, r.y - 11, 1, 1], [r.x + r.w + 11, r.y - 11, -1, 1], [r.x - 11, r.y + r.h + 11, 1, -1], [r.x + r.w + 11, r.y + r.h + 11, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx, cy + sy * 24); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * 24, cy); ctx.stroke(); }
        for (const [rx, ry] of [[21, r.y + 22], [W - 21, r.y + 22], [21, r.y + r.h - 22], [W - 21, r.y + r.h - 22]]) { ctx.fillStyle = "#6e7568"; ctx.beginPath(); ctx.arc(rx, ry, 6, 0, 7); ctx.fill(); ctx.strokeStyle = "#171c15"; ctx.lineWidth = 2; ctx.stroke(); } }
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.setLineDash([14, 8]); ctx.strokeStyle = "#8d9486"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = "#c0392b"; ctx.fillRect(W / 2 - 6, y - 6, 12, 12); }
      text(ctx, "FIELD UNIT 04", 21, H / 2, { size: 18, color: "rgba(200,205,190,.55)", font: IMPACT, weight: "400", track: 5, rot: -Math.PI / 2 }); text(ctx, "FIELD UNIT 04", W - 21, H / 2, { size: 18, color: "rgba(200,205,190,.55)", font: IMPACT, weight: "400", track: 5, rot: Math.PI / 2 });
      for (const d of [-1, 1]) for (let n = 0; n < 6; n++) { const len = 175 - n * 18, ang = -.18 + n * .13; ctx.save(); ctx.translate(W / 2 + d * 34, bandY - 18); ctx.scale(d, 1); ctx.rotate(ang);
        const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, "#e1e5d8"); g.addColorStop(1, "#8c9286"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(len * .5, -16, len, 2); ctx.quadraticCurveTo(len * .5, 12, 0, 8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#11150f"; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      ctx.beginPath(); ctx.moveTo(W / 2 - 32, bandY - 46); ctx.lineTo(W / 2 + 32, bandY - 46); ctx.lineTo(W / 2 + 32, bandY + 2); ctx.quadraticCurveTo(W / 2 + 32, bandY + 34, W / 2, bandY + 48); ctx.quadraticCurveTo(W / 2 - 32, bandY + 34, W / 2 - 32, bandY + 2); ctx.closePath();
      ctx.fillStyle = "#171c15"; ctx.fill(); ctx.strokeStyle = "#cfd4c4"; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = "#c0392b"; k.star5(ctx, W / 2, bandY - 6, 21); ctx.fill();
      text(ctx, "VANGUARD", 112, bandY - 8, { size: 34, color: "#cfd4c4", font: IMPACT, weight: "400", track: 3 }); text(ctx, "CORPS", W - 100, bandY - 8, { size: 34, color: "#cfd4c4", font: IMPACT, weight: "400", track: 3 });
      text(ctx, "SQUAD 04", 112, bandY + 28, { size: 16, color: "#c0392b", font: IMPACT, weight: "400", track: 4 }); text(ctx, "WINGS OF DUTY", W - 100, bandY + 28, { size: 16, color: "#c0392b", font: IMPACT, weight: "400", track: 3 });
      break;
    }
    case "photocard": { // kartu foto pastel
      for (let n = 0; n < 110; n++) { const x = R() * W, y = R() * H, t = n % 3; if (t === 0) { ctx.fillStyle = "#ffbfdc"; k.heart(ctx, x, y, 7 + R() * 6); ctx.fill(); } else if (t === 1) { ctx.fillStyle = "#fff"; k.sparkle(ctx, x, y, 7 + R() * 8); ctx.fill(); } else { ctx.fillStyle = "#d6c9ff"; ctx.beginPath(); ctx.arc(x, y, 3 + R() * 3, 0, 7); ctx.fill(); } }
      k.matAll(ctx, 6, "#ffffff"); k.outlineAll(ctx, 9, 2.5, "#ff9fc4", [8, 6]);
      for (const x of [21, W - 21]) { ctx.fillStyle = "#ff9fc4"; ctx.fillRect(x - 7, 0, 14, H); ctx.setLineDash([8, 8]); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.setLineDash([]); }
      for (let i = 0; i < 4; i++) { const r = k.photoRect(i); k.bow(ctx, r.x + 6, r.y + 2, 9, "#ff7fb0", "#ffe0ee"); k.bow(ctx, r.x + r.w - 6, r.y + r.h - 2, 9, "#ff7fb0", "#ffe0ee"); }
      for (const dx of [-210, 210]) { ctx.fillStyle = "#ff7fb0"; k.heart(ctx, W / 2 + dx, bandY - 8, 22); ctx.fill(); }
      for (const [x, y, r] of [[W / 2 - 300, bandY + 36, 11], [W / 2 + 300, bandY + 36, 11], [W / 2 - 150, bandY + 42, 8], [W / 2 + 150, bandY + 42, 8]]) { ctx.fillStyle = "#fff"; k.sparkle(ctx, x, y, r); ctx.fill(); }
      text(ctx, "PHOTO CARD", W / 2, bandY - 12, { size: 60, color: "#ff5fa2", weight: "900", track: 3, stroke: "#ffffff", strokeW: 12 });
      text(ctx, "IDOL COLLECTION · No.0001", W / 2, bandY + 38, { size: 18, color: "#b06ad8", weight: "800", track: 4 });
      break;
    }
    case "concert": { // lampu panggung, neon, lightstick
      ctx.save(); ctx.globalCompositeOperation = "screen";
      for (let n = 0; n < 7; n++) { const x = (n + .5) * W / 7, col = ["255,95,200", "90,170,255", "170,110,255", "255,150,90"][n % 4];
        const g = ctx.createLinearGradient(x, 0, x + (n - 3) * 70, H * .8); g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 12, 0); ctx.lineTo(x + 12, 0); ctx.lineTo(x + (n - 3) * 70 + 120, H * .8); ctx.lineTo(x + (n - 3) * 70 - 120, H * .8); ctx.fill(); }
      ctx.restore();
      for (let n = 0; n < 60; n++) { const x = R() * W, y = R() * H, r = 6 + R() * 22; ctx.fillStyle = `rgba(${R() > .5 ? "255,140,220" : "140,190,255"},${(.1 + R() * .15).toFixed(2)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#fff"; for (let n = 0; n < 50; n++) { k.sparkle(ctx, R() * W, R() * H, 4 + R() * 8); ctx.fill(); }
      ctx.save(); ctx.shadowColor = "#ff5fc8"; ctx.shadowBlur = 16; k.outlineAll(ctx, 6, 3, "#ff8ad6"); ctx.restore();
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.fillStyle = "#7fd0ff"; for (let x = 90; x < W - 80; x += 60) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); } }
      const cols = ["#ff5fc8", "#5fb4ff", "#b07bff", "#ffd45f", "#5fffd0"];
      for (let n = 0; n < 15; n++) lightstick(ctx, 30 + n * 60, H - 4, 40 + (n % 3) * 7, (n - 7) * .05, cols[n % 5]);
      ctx.save(); ctx.shadowColor = "#ff5fc8"; ctx.shadowBlur = 22; text(ctx, "LIVE ON STAGE", W / 2, bandY - 34, { size: 54, color: "#fff", font: SANS, weight: "900", track: 4 }); ctx.restore();
      text(ctx, "IDOL CONCERT", W / 2, bandY + 2, { size: 22, color: "#ff9bdc", weight: "900", track: 10 });
      break;
    }
    case "graduation": { // biru pastel, bunga, toga, ijazah
      for (const side of [0, 1]) for (let n = 0; n < 40; n++) k.petal(ctx, side ? W - 5 - R() * 32 : 5 + R() * 32, R() * (H - 150), 10 + R() * 8, R() * 6.28, n % 2 ? "#ffd2e4" : "#cfe6ff", "rgba(240,127,181,.4)");
      for (const side of [0, 1]) for (let n = 0; n < 9; n++) k.flower(ctx, side ? W - 21 : 21, 90 + n * 285 + (side ? 140 : 0), 14, n * 1.3, n % 2 ? "#ffd2e4" : "#bcdcff", n % 2 ? "#f07fb5" : "#6aa6e8");
      k.matAll(ctx, 6, "#ffffff"); k.outlineAll(ctx, 10, 2, "#9cc6f0", [3, 6]);
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); for (const dx of [-120, 0, 120]) k.flower(ctx, W / 2 + dx, y, 7, n + dx, "#ffd2e4", "#f07fb5"); }
      const cx = 135, cy = bandY - 6; // topi toga
      ctx.fillStyle = "#2a3f6e"; ctx.beginPath(); ctx.moveTo(cx - 62, cy - 4); ctx.lineTo(cx, cy - 30); ctx.lineTo(cx + 62, cy - 4); ctx.lineTo(cx, cy + 22); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#1e2e54"; ctx.beginPath(); ctx.moveTo(cx - 34, cy + 6); ctx.lineTo(cx - 34, cy + 28); ctx.quadraticCurveTo(cx, cy + 42, cx + 34, cy + 28); ctx.lineTo(cx + 34, cy + 6); ctx.lineTo(cx, cy + 20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#f3c04a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx + 52, cy + 2); ctx.lineTo(cx + 52, cy + 34); ctx.stroke(); ctx.fillStyle = "#f3c04a"; ctx.beginPath(); ctx.arc(cx + 52, cy + 38, 6, 0, 7); ctx.fill();
      const dx = W - 135; // gulungan ijazah
      ctx.fillStyle = "#fffaf0"; ctx.strokeStyle = "#c9b48a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(dx - 56, bandY - 22, 112, 40, 12); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(dx - 56, bandY - 2, 9, 20, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(dx + 56, bandY - 2, 9, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff7fb0"; ctx.fillRect(dx - 8, bandY - 22, 16, 40); k.bow(ctx, dx, bandY - 2, 11, "#ff7fb0", "#ffe0ee");
      text(ctx, "GRADUATION", W / 2, bandY - 14, { size: 54, color: "#4a78c8", weight: "900", track: 4, stroke: "#ffffff", strokeW: 10 });
      text(ctx, "卒業 · THANK YOU FOR THE MEMORIES", W / 2, bandY + 36, { size: 17, color: "#e58bb5", font: CJK, weight: "800", track: 2 });
      break;
    }
    case "idolmag": { // sampul majalah idol
      ctx.fillStyle = "#ffdcec"; ctx.fillRect(0, H - 142, W, 142); ctx.fillStyle = "#ff3f90"; ctx.fillRect(0, H - 142, W, 6); ctx.fillStyle = "#8a5cc8"; ctx.fillRect(0, 0, W, 8);
      ctx.fillStyle = "rgba(255,120,175,.28)"; for (let y = 8, r = 0; y < H; y += 17, r++) for (let x = (r % 2) * 8; x < 90; x += 16) { const s = Math.max(0, 3.4 * (1 - x / 90)); if (s > .4) { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(W - x, y, s, 0, 7); ctx.fill(); } }
      k.outlineAll(ctx, 5, 2.5, "#ff4f9a");
      text(ctx, "IDOL MAGAZINE · SPECIAL EDITION", 21, H / 2, { size: 16, color: "#ff4f9a", font: SANS, weight: "900", track: 6, rot: -Math.PI / 2 }); text(ctx, "SNAP ISSUE · PHOTO FEATURE · STYLE", W - 21, H / 2, { size: 16, color: "#8a5cc8", font: SANS, weight: "900", track: 6, rot: Math.PI / 2 });
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.fillStyle = "#ff4f9a"; ctx.fillRect(60, y - 1.5, W / 2 - 100, 3); ctx.fillRect(W / 2 + 40, y - 1.5, W / 2 - 100, 3); ctx.fillStyle = "#8a5cc8"; k.star5(ctx, W / 2, y, 9); ctx.fill(); }
      text(ctx, "IDOL", 232, bandY - 4, { size: 118, color: "#ff3f90", font: SERIF, weight: "900", style: "italic", track: 2 });
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, rr = i % 2 ? 44 : 60; ctx.lineTo(W / 2 + 70 + Math.cos(a) * rr, bandY - 4 + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#ff3f90"; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, "NEW!", W / 2 + 70, bandY - 4, { size: 36, color: "#ff3f90", font: SANS, weight: "900", rot: -.15 });
      text(ctx, "VOL.07", W - 118, bandY - 36, { size: 22, color: "#8a5cc8", weight: "900", track: 3 });
      ctx.fillStyle = "#1b1b2b"; for (let x = W - 190; x < W - 50; x += 6) ctx.fillRect(x, bandY - 16, 2 + (x * 7 % 3), 40);
      text(ctx, "MAGAZINE", 232, bandY + 54, { size: 18, color: "#8a5cc8", weight: "900", track: 12 });
      break;
    }
    case "jpmag": { // majalah Jepang bergaya editorial
      for (let n = 0; n < 500; n++) { ctx.fillStyle = "rgba(90,70,40,.08)"; ctx.fillRect(R() * W, R() * H, 2, 2); }
      k.outlineAll(ctx, 5, 2, "#1d1d1d");
      text(ctx, "TOKYO  PHOTO  ISSUE  ·  EDITORIAL  ·  STYLE", 21, H / 2, { size: 16, color: "#1d1d1d", font: SERIF, weight: "700", track: 7, rot: -Math.PI / 2 }); text(ctx, "NO.24  ·  AUTUMN COLLECTION  ·  SNAP", W - 21, H / 2, { size: 16, color: "#c0392b", font: SERIF, weight: "700", track: 7, rot: Math.PI / 2 });
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.fillStyle = "#1d1d1d"; ctx.fillRect(60, y - 1, W - 120, 2); ctx.fillStyle = "#c0392b"; ctx.fillRect(W / 2 - 6, y - 5, 12, 10); }
      ctx.fillStyle = "#1d1d1d"; ctx.fillRect(70, bandY - 58, W - 140, 3); ctx.fillRect(70, bandY + 58, W - 140, 1.5);
      text(ctx, "TOKYO SNAP", W / 2 - 40, bandY - 4, { size: 76, color: "#1d1d1d", font: SERIF, weight: "900", track: 2 });
      text(ctx, "PHOTO ISSUE  ·  AUTUMN", W / 2 - 40, bandY + 42, { size: 17, color: "#c0392b", font: SERIF, weight: "700", track: 8 });
      ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.roundRect(W - 148, bandY - 40, 76, 76, 6); ctx.fill(); ctx.strokeStyle = "#f5efe3"; ctx.lineWidth = 3; ctx.strokeRect(W - 143, bandY - 35, 66, 66);
      text(ctx, "写", W - 120, bandY - 12, { size: 30, color: "#f5efe3", font: CJK, weight: "900" }); text(ctx, "真", W - 100, bandY + 18, { size: 30, color: "#f5efe3", font: CJK, weight: "900" });
      break;
    }
    case "vintagejp": { // retro Jepang: kraft, seigaiha, matahari merah
      for (let n = 0; n < 1100; n++) { ctx.fillStyle = R() > .5 ? "rgba(110,70,30,.12)" : "rgba(255,245,220,.18)"; ctx.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); }
      ctx.save(); ctx.globalAlpha = .55; for (const x0 of [4, W - 38]) { for (let y = 6; y < H - 160; y += 34) { ctx.strokeStyle = "#8a3b2a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 17, y); ctx.lineTo(x0 + 32, y + 17); ctx.lineTo(x0 + 17, y + 34); ctx.lineTo(x0 + 2, y + 17); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x0 + 17, y + 6); ctx.lineTo(x0 + 17, y + 28); ctx.moveTo(x0 + 8, y + 17); ctx.lineTo(x0 + 26, y + 17); ctx.stroke(); } } ctx.restore();
      k.outlineAll(ctx, 5, 3, "#3a2a1c"); k.outlineAll(ctx, 9, 1.5, "#2f4d6b");
      for (let n = 0; n < 3; n++) { const y = k.gapY(n); ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(W / 2, y, 7, 0, 7); ctx.fill(); ctx.fillStyle = "#2f4d6b"; for (const dx of [-60, -30, 30, 60]) { ctx.beginPath(); ctx.arc(W / 2 + dx, y, 3, 0, 7); ctx.fill(); } }
      seigaiha(ctx, 0, bandY + 2, W, H - bandY - 2, 28, "#2f4d6b", "#ecd6a6");
      ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(W / 2, bandY - 26, 40, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillRect(W / 2 - 40, bandY - 26, 80, 4);
      ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 3; for (let n = 0; n < 9; n++) { const a = Math.PI + (n + .5) * Math.PI / 9; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * 48, bandY - 26 + Math.sin(a) * 48); ctx.lineTo(W / 2 + Math.cos(a) * 66, bandY - 26 + Math.sin(a) * 66); ctx.stroke(); }
      text(ctx, "VINTAGE JAPAN", W / 2 - 250, bandY - 18, { size: 34, color: "#2f4d6b", font: SERIF, weight: "900", track: 4, stroke: "#ecd6a6", strokeW: 6 }); text(ctx, "PHOTO CLUB 1975", W / 2 + 250, bandY - 18, { size: 24, color: "#8a3b2a", font: SERIF, weight: "900", track: 3, stroke: "#ecd6a6", strokeW: 6 });
      break;
    }
  }
}
