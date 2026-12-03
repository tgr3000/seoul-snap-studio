import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { OneEuro } from "./oneEuro";

// Indeks landmark MediaPipe Face Mesh (478 titik, termasuk iris). A = sisi kanan subjek, B = sisi kiri subjek.
const LM = { top: 10, chin: 152, faceA: 234, faceB: 454, nose: 1, bridge: 168, eAout: 33, eAin: 133, eBout: 263, eBin: 362, irisA: 468, irisB: 473, cheekA: 205, cheekB: 425, forehead: 9, mouth: 13 } as const;
export type KeyName = keyof typeof LM;
const KEYS = Object.keys(LM) as KeyName[];
export type Pt = [number, number];
// Semua titik dalam koordinat TAMPILAN ternormalisasi: 0..1 dari area 4:3 yang dipotong (cover) dan sudah di-mirror,
// persis sama dengan yang terlihat di preview dan yang disimpan ke foto.
export type FacePose = { p: Record<KeyName, Pt>; blinkA: number; blinkB: number };
export type Crop = { vw: number; vh: number; sx: number; sy: number; sw: number; sh: number };
/** Satu wajah yang dilacak. `id` tetap sama selama wajah itu terus terlihat, sehingga filter tidak berpindah antar orang. */
export type TrackedFace = { id: number; pose: FacePose };

/** Jumlah wajah maksimum yang dideteksi sekaligus. */
export const MAX_FACES = 4;
/** Wajah yang sesaat tidak terdeteksi tetap digambar sebesar ini (ms) agar filter tidak berkedip; setelah itu menghilang. */
const HOLD_MS = 260;
/** Rasio lebar:tinggi area deteksi (4:3). Dipakai agar jarak antar wajah dihitung dalam satuan piksel yang sama di sumbu x dan y. */
const ASPECT = 4 / 3;

const BASE = import.meta.env.BASE_URL;

type Track = { id: number; fx: Map<string, OneEuro>; pose: FacePose; seenAt: number };

const centre = (p: FacePose): Pt => [p.p.bridge[0] * ASPECT, p.p.bridge[1]];
const faceSize = (p: FacePose) => Math.hypot((p.p.top[0] - p.p.chin[0]) * ASPECT, p.p.top[1] - p.p.chin[1]);

export class FaceTracker {
  private tracks: Track[] = [];
  private nextId = 1;
  private lastTs = 0;
  private constructor(private lm: FaceLandmarker | null) {}

  static async create(): Promise<FaceTracker> {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
    const make = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${BASE}models/face_landmarker.task`, delegate },
      runningMode: "VIDEO", numFaces: MAX_FACES, outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    let lm: FaceLandmarker;
    try { lm = await make("GPU"); } catch (e) { console.warn("[AR] GPU delegate tidak tersedia, memakai CPU", e); lm = await make("CPU"); }
    return new FaceTracker(lm);
  }

  /** Hanya untuk pengujian: tracker tanpa model, yang menerima pose mentah lewat `track()`. */
  static forTest(): FaceTracker { return new FaceTracker(null); }

  /** Deteksi semua wajah pada frame video saat ini. Hasil mentah (tanpa smoothing, tanpa identitas) dalam koordinat tampilan. */
  detect(video: HTMLVideoElement, crop: Crop, nowMs: number): FacePose[] {
    if (!this.lm) return [];
    const ts = nowMs > this.lastTs ? nowMs : this.lastTs + 1; this.lastTs = ts; // timestamp harus naik terus
    const res = this.lm.detectForVideo(video, ts);
    const out: FacePose[] = [];
    (res.faceLandmarks ?? []).forEach((lmk, i) => {
      const p = {} as Record<KeyName, Pt>;
      for (const k of KEYS) { const l = lmk[LM[k]]; p[k] = [1 - (l.x * crop.vw - crop.sx) / crop.sw, (l.y * crop.vh - crop.sy) / crop.sh]; }
      const cats = res.faceBlendshapes?.[i]?.categories ?? [];
      const bs = (name: string) => cats.find(c => c.categoryName === name)?.score ?? 0;
      out.push({ p, blinkA: bs("eyeBlinkRight"), blinkB: bs("eyeBlinkLeft") });
    });
    return out;
  }

  /**
   * Cocokkan deteksi baru dengan wajah yang sedang dilacak (terdekat dulu, dalam batas ukuran wajah), lalu smoothing per wajah.
   * Wajah baru mendapat id baru. Wajah yang tidak terlihat > HOLD_MS dibuang. Mengembalikan semua wajah aktif.
   */
  track(raws: FacePose[], nowMs: number): TrackedFace[] {
    const pairs: { t: number; d: number; dist: number }[] = [];
    raws.forEach((r, d) => this.tracks.forEach((t, ti) => {
      const a = centre(r), b = centre(t.pose);
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (dist <= Math.max(faceSize(r), faceSize(t.pose)) * 0.8) pairs.push({ t: ti, d, dist }); // batas: kurang dari 0,8 tinggi wajah
    }));
    pairs.sort((x, y) => x.dist - y.dist);
    const usedT = new Set<number>(), usedD = new Set<number>(), assign = new Map<number, number>();
    for (const pr of pairs) { if (usedT.has(pr.t) || usedD.has(pr.d)) continue; usedT.add(pr.t); usedD.add(pr.d); assign.set(pr.d, pr.t); }

    raws.forEach((raw, d) => {
      let tr: Track;
      const ti = assign.get(d);
      if (ti === undefined) { tr = { id: this.nextId++, fx: new Map(), pose: raw, seenAt: nowMs }; this.tracks.push(tr); }
      else tr = this.tracks[ti];
      const f = (key: string, v: number) => { let o = tr.fx.get(key); if (!o) { o = new OneEuro(); tr.fx.set(key, o); } return o.filter(v, nowMs); };
      const p = {} as Record<KeyName, Pt>;
      for (const k of KEYS) p[k] = [f(k + "x", raw.p[k][0]), f(k + "y", raw.p[k][1])];
      tr.pose = { p, blinkA: f("bA", raw.blinkA), blinkB: f("bB", raw.blinkB) };
      tr.seenAt = nowMs;
    });
    this.tracks = this.tracks.filter(t => nowMs - t.seenAt <= HOLD_MS);
    return this.tracks.map(t => ({ id: t.id, pose: t.pose }));
  }

  /** Wajah yang masih segar tanpa deteksi baru (cadangan saat capture jika deteksi sesaat gagal). */
  recent(nowMs: number, maxAgeMs: number): TrackedFace[] {
    return this.tracks.filter(t => nowMs - t.seenAt <= maxAgeMs).map(t => ({ id: t.id, pose: t.pose }));
  }

  /** Tanpa wajah aktif sama sekali? Dipakai untuk membersihkan state saat filter dimatikan. */
  reset() { this.tracks = []; }
  close() { this.lm?.close(); }
}

let singleton: Promise<FaceTracker> | null = null;
export function getFaceTracker(): Promise<FaceTracker> {
  if (!singleton) singleton = FaceTracker.create().catch(e => { singleton = null; throw e; });
  return singleton;
}
