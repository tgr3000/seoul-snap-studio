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
