# Kirim link foto ke email (n8n → Brevo SMTP)

Backend **tidak** memakai SMTP dan tidak memegang kredensial Brevo. Backend hanya menyimpan foto final, membuat tautan, dan memanggil webhook n8n. Workflow n8n (`Webhook → Edit Fields → Send an Email (SMTP Brevo)`) yang mengirim email.

## Alur
1. Frontend (setelah pembayaran **Disetujui**) mengirim `multipart/form-data` ke
   `POST /api/sessions/:id/photo/email`: field `email` (teks) + `photo` (photostrip final PNG/JPEG).
2. Backend memvalidasi email, file (PNG/JPEG ≤ 10 MB), dan status payment sesi = `VERIFIED` (jeda 30 detik per sesi).
3. Backend menyimpan foto final di bucket foto yang sudah ada (`seoul-snap-photos`) pada path `<sessionId>/strip.png` (ditimpa jika kirim ulang; tanpa perubahan skema DB).
4. Backend membuat **signed URL** (berlaku `PHOTO_RETENTION_HOURS`, default 24 jam; berfungsi untuk bucket publik maupun privat).
5. Backend `POST` JSON ke `N8N_EMAIL_WEBHOOK_URL`. Kegagalan email **tidak** menghapus foto, tidak mengubah pembayaran, dan tidak mengunci unduhan.

## Environment variable (Render, hanya backend)
| Nama | Keterangan |
|---|---|
| `N8N_EMAIL_WEBHOOK_URL` | **Production URL** webhook n8n (wajib) |
| `N8N_EMAIL_WEBHOOK_SECRET` | wajib bila Webhook n8n memakai Header Auth; harus sama persis dengan **Value** credential |
| `N8N_EMAIL_WEBHOOK_HEADER_NAME` | nama header, default `x-admin-key`; harus sama persis dengan **Name** credential Header Auth |
| `PHOTO_RETENTION_HOURS` | sudah ada (default 24); juga menjadi masa berlaku link |
| `MAX_EMAIL_PHOTO_MB` | opsional, default 10 |

## Payload ke webhook n8n
`POST <N8N_EMAIL_WEBHOOK_URL>` · `Content-Type: application/json`

```json
{
  "email": "budi@example.com",
  "photoUrl": "https://<project>.supabase.co/storage/v1/object/sign/seoul-snap-photos/<sessionId>/strip.png?token=..."
}
```
`email` sudah huruf kecil dan tervalidasi. Di n8n: `{{ $json.body.email }}` dan `{{ $json.body.photoUrl }}`.

## Setup n8n
- **Webhook**: Method `POST`, Respond **"When Last Node Finishes"** (jika "Immediately", sukses selalu dilaporkan walau SMTP gagal). Authentication = Header Auth; credential **Name** = nilai `N8N_EMAIL_WEBHOOK_HEADER_NAME` (default `x-admin-key`), **Value** = `N8N_EMAIL_WEBHOOK_SECRET`. Workflow **Active**, pakai Production URL.
- **Edit Fields**: `email` = `{{ $json.body.email }}`, `photoUrl` = `{{ $json.body.photoUrl }}`.
- **Send an Email** (credential SMTP Brevo): From = pengirim Brevo terverifikasi, To = `{{ $json.email }}`, Subject = `Your Hoshi Studio Photos Are Ready!`, HTML berisi tautan `{{ $json.photoUrl }}`. Node harus gagal jika SMTP menolak (jangan aktifkan Continue On Fail).

## Respons backend
| Status | Arti |
|---|---|
| 200 `{ "sent": true }` | n8n membalas 2xx |
| 400 | email tidak valid / file bukan PNG-JPEG / terlalu besar |
| 403 | pembayaran belum `VERIFIED` |
| 404 | sesi belum punya payment |
| 429 | terlalu sering (30 detik per sesi) |
| 500 | foto gagal disimpan / tautan gagal dibuat |
| 502 / 504 | n8n error / timeout 15 detik (`photoStored: true`, foto tetap tersimpan) |
| 503 | `N8N_EMAIL_WEBHOOK_URL` belum diatur |

## Catatan masa berlaku
Foto final ikut dihapus oleh job retensi saat foto sesi itu kedaluwarsa (sama dengan 4 foto mentah, dihitung dari saat foto diunggah). Jadi link bisa berlaku lebih singkat dari 24 jam jika email dikirim lama setelah sesi. Naikkan `PHOTO_RETENTION_HOURS` jika perlu.

## Uji manual
```bash
curl -i -F email=kamu@example.com -F photo=@strip.png \
  https://seoul-snap-studio.onrender.com/api/sessions/<sessionId>/photo/email
```
Sesi harus sudah `VERIFIED`. Log: `[PHOTO EMAIL] Sent via n8n …` (email disamarkan; secret/URL bertanda tangan tidak dicatat).
