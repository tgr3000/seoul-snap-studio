import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  // Port harus 5173 (satu-satunya port localhost yang diizinkan CORS backend).
  // strictPort: jika 5173 sedang dipakai, Vite berhenti dengan error, tidak diam-diam pindah ke 5174.
  server: { port: 5173, strictPort: true }
});
