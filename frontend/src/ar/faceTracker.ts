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

const BASE = import.meta.env.BASE_URL;

export class FaceTracker {
  private fx = new Map<string, OneEuro>();
  private lastTs = 0;
  private lastSmoothAt = 0;
  private last: FacePose | null = null;
  private constructor(private lm: FaceLandmarker) {}

  static async create(): Promise<FaceTracker> {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
    const make = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${BASE}models/face_landmarker.task`, delegate },
      runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    let lm: FaceLandmarker;
    try { lm = await make("GPU"); } catch (e) { console.warn("[AR] GPU delegate tidak tersedia, memakai CPU", e); lm = await make("CPU"); }
    return new FaceTracker(lm);
  }

  /** Deteksi pada frame video saat ini. Hasil mentah (tanpa smoothing) dalam koordinat tampilan. */
  detect(video: HTMLVideoElement, crop: Crop, nowMs: number): FacePose | null {
    const ts = nowMs > this.lastTs ? nowMs : this.lastTs + 1; this.lastTs = ts; // timestamp harus naik terus
    const res = this.lm.detectForVideo(video, ts);
    const lmk = res.faceLandmarks?.[0]; if (!lmk) return null;
    const p = {} as Record<KeyName, Pt>;
    for (const k of KEYS) { const l = lmk[LM[k]]; p[k] = [1 - (l.x * crop.vw - crop.sx) / crop.sw, (l.y * crop.vh - crop.sy) / crop.sh]; }
    const cats = res.faceBlendshapes?.[0]?.categories ?? [];
    const bs = (name: string) => cats.find(c => c.categoryName === name)?.score ?? 0;
    return { p, blinkA: bs("eyeBlinkRight"), blinkB: bs("eyeBlinkLeft") };
  }

  /** Smoothing One-Euro per titik. Jika wajah hilang >0.4 dtk, state di-reset supaya tidak "meluncur" dari posisi lama. */
  smooth(pose: FacePose, nowMs: number): FacePose {
    if (nowMs - this.lastSmoothAt > 400) this.fx.forEach(f => f.reset());
    this.lastSmoothAt = nowMs;
    const f = (key: string, v: number) => { let o = this.fx.get(key); if (!o) { o = new OneEuro(); this.fx.set(key, o); } return o.filter(v, nowMs); };
    const p = {} as Record<KeyName, Pt>;
    for (const k of KEYS) p[k] = [f(k + "x", pose.p[k][0]), f(k + "y", pose.p[k][1])];
    this.last = { p, blinkA: f("bA", pose.blinkA), blinkB: f("bB", pose.blinkB) };
    return this.last;
  }
  /** Pose tersmooth terakhir bila masih segar (dipakai sebagai cadangan saat capture jika deteksi sesaat gagal). */
  recent(nowMs: number, maxAgeMs: number): FacePose | null { return this.last && nowMs - this.lastSmoothAt <= maxAgeMs ? this.last : null; }
  close() { this.lm.close(); }
}

let singleton: Promise<FaceTracker> | null = null;
export function getFaceTracker(): Promise<FaceTracker> {
  if (!singleton) singleton = FaceTracker.create().catch(e => { singleton = null; throw e; });
  return singleton;
}
