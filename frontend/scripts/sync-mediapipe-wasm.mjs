// Menyalin runtime WASM MediaPipe dari node_modules ke public/ (di-host sendiri, tanpa CDN).
// Jalankan setelah meng-upgrade @mediapipe/tasks-vision: npm run ar:sync
// Hanya varian "vision_wasm_internal" yang dipakai (FaceTracker memanggil forVisionTasks tanpa useModule).
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const from = path.join(root, "node_modules/@mediapipe/tasks-vision/wasm"), to = path.join(root, "public/mediapipe/wasm");
fs.mkdirSync(to, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) { fs.copyFileSync(path.join(from, f), path.join(to, f)); console.log("ok", f); }
