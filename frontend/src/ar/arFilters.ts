import type { FacePose, Pt, KeyName } from "./faceTracker";

export type ArFilterId = "neko" | "usagi" | "sakura" | "kawaii" | "magical" | "eyes";
export const AR_FILTERS: { id: ArFilterId; name: string; thumb: string; assets: string[] }[] = [
  { id: "neko", name: "Neko-chan", thumb: "neko-ears", assets: ["neko-ears"] },
  { id: "usagi", name: "Usagi", thumb: "usagi-ears", assets: ["usagi-ears"] },
  { id: "sakura", name: "Sakura", thumb: "sakura-crown", assets: ["sakura-crown"] },
  { id: "kawaii", name: "Kawaii", thumb: "blush", assets: ["blush", "sparkle"] },
  { id: "magical", name: "Magical Girl", thumb: "tiara", assets: ["tiara", "star", "sparkle"] },
  { id: "eyes", name: "Anime Eyes", thumb: "anime-eye", assets: ["anime-eye"] }
];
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

function place(ctx: CanvasRenderingContext2D, name: string, p: Pt, w: number, rot: number, o: { ax?: number; ay?: number; flip?: boolean; sy?: number; alpha?: number } = {}) {
  const img = loaded.get(name); if (!img) return;
  const h = w * img.naturalHeight / img.naturalWidth;
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.sy !== undefined) ctx.scale(1, o.sy);
  ctx.globalAlpha = o.alpha ?? 1;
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

/** Menggambar filter di kanvas (preview maupun hasil foto memakai fungsi yang sama). pose = koordinat tampilan ternormalisasi. */
export function drawArFilter(ctx: CanvasRenderingContext2D, id: ArFilterId, pose: FacePose, W: number, H: number, t: number) {
  const g = geometry(pose, W, H); const top = g.px("top");
  switch (id) {
    case "neko": place(ctx, "neko-ears", at(g, top, 0, .24), g.S * 1.05, g.roll, { ay: .93 }); break;
    case "usagi": place(ctx, "usagi-ears", at(g, top, 0, .22), g.S * .92, g.roll, { ay: .94 }); break;
    case "sakura": place(ctx, "sakura-crown", at(g, top, 0, .1), g.S * 1.22, g.roll, { ay: .8 }); break;
    case "kawaii":
      for (const k of ["cheekA", "cheekB"] as const) place(ctx, "blush", g.px(k), g.S * .36, g.roll);
      sparkles(ctx, g, t, [[-.82, .12, .34, "sparkle"], [.86, .3, .42, "sparkle"], [-.66, -.5, .28, "sparkle"], [.7, -.58, .34, "sparkle"], [.05, 1.25, .32, "sparkle"]]);
      break;
    case "magical":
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
