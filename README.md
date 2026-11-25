# Seoul Snap Studio

Local-first Korean aesthetic photobooth starter.

## Stack
- Frontend: React + Vite + TypeScript
- Backend: Express + TypeScript
- Database: PostgreSQL
- Automation: n8n (optional webhook integration)
- Photo storage: Docker bind-mounted volume
- AI QC: n8n -> Hermes adapter (integration contract; configure your Hermes endpoint)

## Run locally
1. Copy `.env.example` to `.env`.
2. Set secure values for `POSTGRES_PASSWORD`, `JWT_SECRET`, and optional webhook URLs.
3. Run `docker compose up --build`.
4. Open http://localhost:5173
5. API health: http://localhost:3001/api/health
6. n8n: http://localhost:5678

The camera requires browser permission. `localhost` is treated as a secure context by modern browsers.

## Current MVP scope
- Landing page and studio interface
- Webcam preview and countdown
- Four-shot capture
- Basic browser-side filter selection
- Photo strip preview and PNG export
- Backend session creation and photo upload
- Files persisted under `./storage/photos`
- PostgreSQL session/photo metadata
- Optional n8n event notifications

## Important integration notes
- Payment is intentionally not represented as a real payment. Connect a payment gateway and verify signed server-to-server callbacks before enabling paid sessions.
- Hermes is not called as an undocumented direct API. Configure `N8N_PHOTO_QC_WEBHOOK` and build an n8n workflow that validates the event, passes image references to a Hermes vision-capable model/adapter, validates its structured response, and calls the backend QC callback.
- The browser must never be allowed to mark a payment as paid or set a QC result as trusted.
- For production, add authentication/admin authorization, rate limiting, upload limits, malware/content checks, backups, HTTPS, and a retention policy.

## Suggested n8n event flow
`Webhook -> validate event -> fetch authorized photo files -> Hermes/vision QC -> validate JSON -> POST /api/sessions/:id/qc`

Expected QC callback body:
```json
{
  "overallStatus": "PASS",
  "summary": "All photos meet the configured quality criteria.",
  "photos": [
    { "photoId": "uuid", "score": 91, "status": "PASS", "reason": null }
  ]
}
```

Photo statuses: `PASS`, `RETAKE`, `REVIEW`.
Overall statuses: `PASS`, `RETAKE_REQUIRED`, `REVIEW`.

## Anime AR Face Filters (frontend)
Filter wajah real-time (Neko-chan, Usagi, Sakura, Kawaii, Magical Girl, Anime Eyes) memakai MediaPipe Face Landmarker
(`@mediapipe/tasks-vision`), dijalankan sepenuhnya di browser, tidak ada gambar wajah yang dikirim ke server.

- Kode: `frontend/src/ar/` (`faceTracker.ts` deteksi + smoothing One-Euro, `arFilters.ts` katalog + penggambaran, `oneEuro.ts`).
- Preview dan hasil foto memakai fungsi gambar yang sama (`drawArFilter`), sehingga filter yang terlihat = filter yang tersimpan.
- Aset PNG transparan: `frontend/public/filters/`, dirender dari SVG sumber di `frontend/art/` (`npm run ar:assets`, butuh Chrome).
- Model `public/models/face_landmarker.task` (Google, float16) dan runtime WASM `public/mediapipe/wasm/` di-host sendiri.
  Setelah upgrade `@mediapipe/tasks-vision`, jalankan `npm run ar:sync` agar versi WASM cocok dengan package.
- Menambah filter: tambahkan SVG di `art/`, jalankan `npm run ar:assets`, lalu daftarkan di `AR_FILTERS` dan `drawArFilter`.

## Photo Frame photostrip (frontend)
Pilihan frame: Basic, Minimalist, Sakura, Scrapbook, Celestial, Pink Kawaii, Retro.
- `frontend/src/frames/photoFrames.ts`: satu renderer `renderStrip()` dipakai untuk preview studio, preview pembayaran, thumbnail, dan file unduhan (900×2698 px).
- Dekorasi digambar dengan clip yang mengecualikan keempat kotak foto, sehingga frame tidak pernah mengubah piksel foto. Tidak ada teks/branding pada photostrip.
- Menambah frame: tambahkan id di `FRAMES`, latar di `background()`, dan dekorasi di `decorate()`.

## Anime & Japanese Culture Collection
Katalog tema di halaman Photobooth (`frontend/src/collection/`): **filter foto** (Manga Mood: Pencil Sketch, Classic Screentone, Dramatic Ink, Shoujo Manga; plus Vintage Film) dan **9 frame tema** (Pirate Adventure, Shinobi, Military, Idol Photocard, Idol Concert, Graduation, Idol Magazine, Japanese Magazine, Vintage Japan). Filter dan frame dipilih terpisah; mood selector merekomendasikan kombinasi.
- `collection/catalog.ts` data & mood, `collection/looks.ts` pemrosesan canvas (non-destruktif, deterministik), `frames/collectionFrames.ts` desain frame (vektor canvas orisinal, tanpa logo/karakter resmi).
- Filter diterapkan ke salinan foto saat preview/export; foto asli tidak diubah.
