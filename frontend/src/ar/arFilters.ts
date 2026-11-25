import type { FacePose, Pt, KeyName } from "./faceTracker";

export type ArFilterId = "neko" | "usagi" | "sakura" | "kawaii" | "magical" | "eyes" | "shinobi" | "kitsune" | "cyber" | "samurai" | "demon";
export type ArGroup = "kawaii" | "modes";

/** Satu lapisan aksesori. Semua angka relatif terhadap kepala, jadi aksesori otomatis ikut skala/rotasi/gerak kepala. */
export type ArAnchor = KeyName | "eyes" | "head";
export type ArLayer = {
  asset: string;               // nama PNG di public/filters
  anchor: ArAnchor;            // landmark acuan ("eyes" = titik tengah mata, "head" = pusat wajah)
  dx?: number; dy?: number;    // offset dalam satuan-S kepala: dx ke kanan kepala, dy ke atas kepala
  scale: number;               // lebar aset = scale × S (S = ukuran kepala saat ini)
  rotation?: number;           // derajat, ditambah rotasi (roll) kepala
  layer?: number;              // urutan gambar, kecil = di bawah
  opacity?: number;
  ax?: number; ay?: number;    // titik pivot aset (0..1), default tengah
  pair?: boolean;              // gambar juga sisi seberang (cermin); anchor ...A/...B memakai kedua landmark
  blend?: GlobalCompositeOperation;
  anim?: "pulse" | "spin" | "spinRev" | "float" | "flicker";
  blink?: boolean;             // ikuti kedipan mata (untuk anchor iris)
};
export type ArFilterDef = { id: ArFilterId; name: string; group: ArGroup; thumb: string; assets: string[]; layers?: ArLayer[] };

const L = (l: ArLayer) => l;
export const AR_FILTERS: ArFilterDef[] = [
  { id: "neko", name: "Neko-chan", group: "kawaii", thumb: "neko-ears", assets: ["neko-ears"] },
  { id: "usagi", name: "Usagi", group: "kawaii", thumb: "usagi-ears", assets: ["usagi-ears"] },
  { id: "sakura", name: "Sakura", group: "kawaii", thumb: "sakura-crown", assets: ["sakura-crown"] },
  { id: "kawaii", name: "Kawaii", group: "kawaii", thumb: "blush", assets: ["blush", "sparkle"] },
  { id: "eyes", name: "Anime Eyes", group: "kawaii", thumb: "anime-eye", assets: ["anime-eye"] },
  // ---- Anime Modes: berbasis konfigurasi layer (tambah/ubah aksesori cukup edit data di bawah) ----
  { id: "shinobi", name: "Shinobi", group: "modes", thumb: "headband", assets: [], layers: [
    L({ asset: "chakra-aura", anchor: "head", scale: 2.45, layer: 0, opacity: .85, blend: "lighter", anim: "spin" }),
    L({ asset: "ninja-mask", anchor: "mouth", dy: -.02, scale: .9, ay: .5, layer: 1 }),
    L({ asset: "headband", anchor: "forehead", dy: .2, scale: 1.12, layer: 2 }),
    L({ asset: "eye-ring", anchor: "irisA", scale: .3, layer: 3, opacity: .9, blend: "lighter", pair: true, blink: true })] },
  { id: "kitsune", name: "Kitsune", group: "modes", thumb: "fox-ears", assets: [], layers: [
    L({ asset: "spirit-aura", anchor: "head", scale: 2.45, layer: 0, opacity: .85, blend: "lighter", anim: "pulse" }),
    L({ asset: "whisker-marks", anchor: "cheekA", dx: .1, dy: .02, scale: .3, layer: 1, pair: true }),
    L({ asset: "fox-ears", anchor: "top", dy: .22, scale: 1.18, ay: .92, layer: 2 }),
    L({ asset: "kitsune-mask", anchor: "top", dx: .52, dy: -.1, scale: .46, rotation: 16, layer: 3, pair: true }),
    L({ asset: "hitodama", anchor: "head", dx: 1.12, dy: .28, scale: .2, layer: 4, blend: "lighter", pair: true, anim: "float" }),
    L({ asset: "hitodama", anchor: "head", dx: .95, dy: -.62, scale: .14, layer: 4, blend: "lighter", pair: true, anim: "flicker" })] },
  { id: "magical", name: "Magical Girl", group: "modes", thumb: "tiara", assets: ["tiara", "star", "sparkle", "magic-glow"] },
  { id: "cyber", name: "Cyber Anime", group: "modes", thumb: "neon-glasses", assets: [], layers: [
    L({ asset: "holo-ring", anchor: "top", dy: .55, scale: 1.4, layer: 0, opacity: .9, blend: "lighter", anim: "float" }),
    L({ asset: "cyber-mark", anchor: "cheekA", dx: .12, dy: .06, scale: .24, layer: 1, opacity: .9, blend: "lighter", pair: true }),
    L({ asset: "visor", anchor: "forehead", dy: .3, scale: 1.2, layer: 2 }),
    L({ asset: "neon-glasses", anchor: "eyes", scale: .9, layer: 3 })] },
  { id: "samurai", name: "Samurai", group: "modes", thumb: "kabuto-crest", assets: [], layers: [
    L({ asset: "kabuto-helmet", anchor: "forehead", dy: .08, scale: 1.6, ay: .86, layer: 1 }),
    L({ asset: "kabuto-crest", anchor: "forehead", dy: .7, scale: .66, ay: .9, layer: 2 }),
    L({ asset: "war-paint", anchor: "cheekA", dx: .1, dy: .02, scale: .28, layer: 3, opacity: .92, pair: true })] },
  { id: "demon", name: "Demon", group: "modes", thumb: "demon-horn", assets: [], layers: [
    L({ asset: "dark-aura", anchor: "head", scale: 2.5, layer: 0, opacity: .9, anim: "pulse" }),
    L({ asset: "demon-marks", anchor: "cheekA", dx: .1, dy: .04, scale: .24, layer: 1, opacity: .92, pair: true }),
    L({ asset: "demon-horn", anchor: "top", dx: .42, dy: .1, scale: .36, rotation: 14, ax: .3, ay: .95, layer: 2, pair: true }),
    L({ asset: "demon-eye", anchor: "irisA", scale: .28, layer: 3, opacity: .9, pair: true, blink: true })] }
];
for (const f of AR_FILTERS) if (f.layers) f.assets = [...new Set(f.layers.map(l => l.asset))];
export const assetUrl = (name: string) => `${import.meta.env.BASE_URL}filters/${name}.png`;

const loaded = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();
function loadAsset(name: string): Promise<void> {
  if (loaded.has(name)) return Promise.resolve();
  let p = loading.get(name);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const img = new Image(); img.onload = () => { loaded.set(name, img); resolve(); };
      img.onerror = () => { loading.delete(name); reject(new Error(`Aset filter gagal dimuat: ${name}`)); }; img.src = assetUrl(name);
    });
    loading.set(name, p);
  }
  return p;
}
export async function loadFilterAssets(id: ArFilterId) { await Promise.all(AR_FILTERS.find(f => f.id === id)!.assets.map(loadAsset)); }

/* ---------- Geometri kepala (dalam piksel kanvas target) ---------- */
type Geo = { W: number; H: number; S: number; roll: number; u: Pt; r: Pt; px: (k: KeyName) => Pt; pose: FacePose };
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function geometry(pose: FacePose, W: number, H: number): Geo {
  const px = (k: KeyName): Pt => [pose.p[k][0] * W, pose.p[k][1] * H];
  const faceH = dist(px("top"), px("chin")), faceW = dist(px("faceA"), px("faceB"));
  // Skala stabil terhadap menoleh (lebar wajah mengecil) dan mengangguk (tinggi wajah mengecil).
  const S = (faceW + 0.77 * faceH) / 2;
  const eA = mid(px("eAout"), px("eAin")), eB = mid(px("eBout"), px("eBin"));
  const [eL, eR] = eA[0] < eB[0] ? [eA, eB] : [eB, eA];
  const roll = Math.atan2(eR[1] - eL[1], eR[0] - eL[0]); // kemiringan kepala (garis antar mata)
  return { W, H, S, roll, u: [Math.sin(roll), -Math.cos(roll)], r: [Math.cos(roll), Math.sin(roll)], px, pose };
}
/** Titik pada kerangka kepala: dari anchor, a satuan-S ke kanan kepala, b satuan-S ke atas kepala. */
const at = (g: Geo, o: Pt, a: number, b: number): Pt => [o[0] + (g.r[0] * a + g.u[0] * b) * g.S, o[1] + (g.r[1] * a + g.u[1] * b) * g.S];

function place(ctx: CanvasRenderingContext2D, name: string, p: Pt, w: number, rot: number, o: { ax?: number; ay?: number; flip?: boolean; sy?: number; alpha?: number; blend?: GlobalCompositeOperation } = {}) {
  const img = loaded.get(name); if (!img) return;
  const h = w * img.naturalHeight / img.naturalWidth;
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.sy !== undefined) ctx.scale(1, o.sy);
  ctx.globalAlpha = o.alpha ?? 1; if (o.blend) ctx.globalCompositeOperation = o.blend;
  ctx.drawImage(img, -(o.ax ?? .5) * w, -(o.ay ?? .5) * h, w, h);
  ctx.restore();
}

const sparkles = (ctx: CanvasRenderingContext2D, g: Geo, t: number, list: [number, number, number, string][]) => {
  const c = g.px("bridge");
  list.forEach(([a, b, size, name], i) => {
    const pulse = 1 + .2 * Math.sin(t * 3 + i * 1.7);
    place(ctx, name, at(g, c, a, b), size * g.S * pulse, name === "star" ? g.roll + Math.sin(t * 1.4 + i) * .35 : t * .6 + i, { alpha: .85 + .15 * Math.sin(t * 2.4 + i) });
  });
};

const PAIR: Partial<Record<KeyName, KeyName>> = { faceA: "faceB", eAout: "eBout", eAin: "eBin", irisA: "irisB", cheekA: "cheekB" };
function anchorPt(g: Geo, a: ArAnchor): Pt { return a === "eyes" ? mid(g.px("irisA"), g.px("irisB")) : a === "head" ? mid(g.px("top"), g.px("chin")) : g.px(a); }

/** Gambar semua layer sebuah filter berbasis konfigurasi (urut berdasarkan `layer`). */
function drawLayers(ctx: CanvasRenderingContext2D, g: Geo, layers: ArLayer[], t: number) {
  const bx = g.px("bridge")[0];
  [...layers].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0)).forEach((l, li) => {
    // titik-titik yang digambar: [titik acuan, sisi (+1 kanan layar, -1 kiri layar), landmark kedipan]
    let pts: [Pt, number, "A" | "B" | null][];
    const partner = l.anchor in PAIR ? PAIR[l.anchor as KeyName] : undefined;
    if (l.pair && partner) { const a = g.px(l.anchor as KeyName), b = g.px(partner); pts = [[a, a[0] >= bx ? 1 : -1, "A"], [b, b[0] >= bx ? 1 : -1, "B"]]; }
    else if (l.pair) { const p = anchorPt(g, l.anchor); pts = [[p, 1, null], [p, -1, null]]; }
    else pts = [[anchorPt(g, l.anchor), 1, null]];
    const ph = li * 1.3;
    const pulse = l.anim === "pulse" ? 1 + .05 * Math.sin(t * 2.2 + ph) : 1;
    const spin = l.anim === "spin" ? t * .35 : l.anim === "spinRev" ? -t * .35 : 0;
    const float = l.anim === "float" ? .035 * Math.sin(t * 2 + ph) : 0;
    const alpha = (l.opacity ?? 1) * (l.anim === "flicker" ? .75 + .25 * Math.sin(t * 9 + ph) : 1);
    for (const [p0, side, eye] of pts) {
      const p = at(g, p0, (l.dx ?? 0) * side, (l.dy ?? 0) + float);
      const k = l.blink && eye ? Math.min(1, Math.max(0, ((eye === "A" ? g.pose.blinkA : g.pose.blinkB) - .25) / .55)) : 0;
      place(ctx, l.asset, p, l.scale * g.S * pulse, g.roll + (l.rotation ?? 0) * side * Math.PI / 180 + spin, { ax: l.ax, ay: l.ay, flip: side < 0, sy: l.blink ? 1 - .92 * k : undefined, alpha, blend: l.blend });
    }
  });
}

/** Menggambar filter di kanvas (preview maupun hasil foto memakai fungsi yang sama). pose = koordinat tampilan ternormalisasi. */
export function drawArFilter(ctx: CanvasRenderingContext2D, id: ArFilterId, pose: FacePose, W: number, H: number, t: number) {
  const g = geometry(pose, W, H); const top = g.px("top");
  const def = AR_FILTERS.find(f => f.id === id);
  if (def?.layers) { drawLayers(ctx, g, def.layers, t); return; }
  switch (id) {
    case "neko": place(ctx, "neko-ears", at(g, top, 0, .24), g.S * 1.05, g.roll, { ay: .93 }); break;
    case "usagi": place(ctx, "usagi-ears", at(g, top, 0, .22), g.S * .92, g.roll, { ay: .94 }); break;
    case "sakura": place(ctx, "sakura-crown", at(g, top, 0, .1), g.S * 1.22, g.roll, { ay: .8 }); break;
    case "kawaii":
      for (const k of ["cheekA", "cheekB"] as const) place(ctx, "blush", g.px(k), g.S * .36, g.roll);
      sparkles(ctx, g, t, [[-.82, .12, .34, "sparkle"], [.86, .3, .42, "sparkle"], [-.66, -.5, .28, "sparkle"], [.7, -.58, .34, "sparkle"], [.05, 1.25, .32, "sparkle"]]);
      break;
    case "magical":
      place(ctx, "magic-glow", mid(g.px("top"), g.px("chin")), g.S * 2.4, 0, { alpha: .75 + .15 * Math.sin(t * 2), blend: "lighter" }); // glow di sekeliling kepala (tengah transparan)
      place(ctx, "tiara", at(g, top, 0, .16), g.S * .86, g.roll, { ay: .9 });
      sparkles(ctx, g, t, [[-.98, .7, .3, "star"], [1.0, .62, .28, "star"], [-.84, -.2, .38, "sparkle"], [.9, -.1, .34, "sparkle"], [-.35, 1.3, .3, "sparkle"], [.5, 1.22, .24, "star"], [0, 1.58, .3, "sparkle"]]);
      break;
    case "eyes": {
      const eyes: [KeyName, KeyName, KeyName, number][] = [["eAout", "eAin", "irisA", pose.blinkA], ["eBout", "eBin", "irisB", pose.blinkB]];
      for (const [o, i, iris, blink] of eyes) {
        const ew = dist(g.px(o), g.px(i)); const outer = g.px(o), inner = g.px(i);
        const k = Math.min(1, Math.max(0, (blink - .25) / .55));
        // Sisi luar mata menghadap keluar wajah: lash-flick di gambar ada di kanan, jadi balik jika mata ada di kiri layar.
        place(ctx, "anime-eye", g.px(iris), ew * 1.55, g.roll, { ay: .53, flip: outer[0] < inner[0], sy: 1 - .92 * k });
      }
      break;
    }
  }
}
