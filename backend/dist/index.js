"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
const zod_1 = require("zod");
const db_1 = require("./db");
const supabase_js_1 = require("@supabase/supabase-js");
const app = (0, express_1.default)();
const supabase = (0, supabase_js_1.createClient)(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const photoBucket = process.env.SUPABASE_STORAGE_BUCKET || "seoul-snap-photos";
// Payment proofs use a separate private bucket. The backend creates it
// automatically when it does not exist; the Supabase secret key stays server-side.
const paymentProofBucket = process.env.SUPABASE_PAYMENT_BUCKET || "payment-proofs";
let paymentBucketReady = null;
async function ensurePaymentBucket() {
    if (!paymentBucketReady) {
        paymentBucketReady = (async () => {
            console.log(`[PAYMENT STORAGE] Checking bucket: ${paymentProofBucket}`);
            if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
                throw new Error("SUPABASE_URL or SUPABASE_SECRET_KEY is not set");
            }
            // Only a successful listing may conclude "bucket missing"; any list error is
            // reported as-is instead of being treated as "bucket does not exist".
            const { data: buckets, error: listError } = await supabase.storage.listBuckets();
            if (listError) {
                throw new Error(`Unable to check Supabase Storage buckets: ${listError.message}`);
            }
            const exists = buckets.some((bucket) => bucket.name === paymentProofBucket);
            const bucketOptions = {
                public: false,
                fileSizeLimit: 8 * 1024 * 1024,
                allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
            };
            if (!exists) {
                const { error: createError } = await supabase.storage.createBucket(paymentProofBucket, bucketOptions);
                // Another server instance may have created it at the same time.
                if (createError && !createError.message.toLowerCase().includes("already exists")) {
                    throw new Error(`Unable to create payment proof bucket: ${createError.message}`);
                }
                console.log(`[PAYMENT STORAGE] Bucket created: ${paymentProofBucket} (private, 8 MB, jpeg/png/webp)`);
            }
            else {
                console.log(`[PAYMENT STORAGE] Bucket already exists: ${paymentProofBucket}`);
                // Keep an existing bucket aligned with the required private settings.
                // Failing here is non-fatal: the bucket exists and uploads still work.
                const { error: updateError } = await supabase.storage.updateBucket(paymentProofBucket, bucketOptions);
                if (updateError) {
                    console.warn(`[PAYMENT STORAGE] Could not update bucket settings: ${updateError.message}`);
                }
            }
            console.log(`[PAYMENT STORAGE] Private bucket ready: ${paymentProofBucket}`);
        })().catch((error) => {
            paymentBucketReady = null;
            throw error;
        });
    }
    await paymentBucketReady;
}
const port = Number(process.env.PORT || 3001);
const storageDir = process.env.PHOTO_STORAGE_DIR || path_1.default.resolve("storage/photos");
const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 12);
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));
// CORS: izinkan frontend production (Vercel) dan localhost untuk development.
const allowedOrigins = [
    "https://seoul-snap-studio.vercel.app",
    "http://localhost:5173",
    ...(process.env.FRONTEND_ORIGIN || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
];
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        // Request server-to-server / health check tanpa Origin tetap diizinkan.
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error(`CORS blocked for origin: ${origin}`));
        }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express_1.default.json({ limit: "1mb" }));
// ============================================================
// MULTER - PHOTO UPLOAD
// ============================================================
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: maxUploadMb * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error("Only JPG, PNG, and WebP images are allowed"));
        }
    },
});
// ============================================================
// PHOTO RETENTION: delete photo files + metadata after 24 hours
// ============================================================
const PHOTO_RETENTION_HOURS = Number(process.env.PHOTO_RETENTION_HOURS || 24);
const CLEANUP_INTERVAL_MS = Number(process.env.PHOTO_CLEANUP_INTERVAL_MS || 60 * 60 * 1000);
async function cleanupExpiredPhotos() {
    const expired = await db_1.pool.query(`SELECT id, session_id, filename
     FROM photos
     WHERE created_at < NOW() - ($1::text || ' hours')::interval`, [PHOTO_RETENTION_HOURS]);
    let removedFiles = 0;
    for (const photo of expired.rows) {
        const storagePath = `${photo.session_id}/${photo.filename}`;
        const { error } = await supabase.storage
            .from(photoBucket)
            .remove([storagePath]);
        if (error) {
            console.error("Could not delete expired photo from Supabase:", storagePath, error);
            continue;
        }
        removedFiles++;
        // Final photostrip stored for the email link (idempotent; ignore if absent).
        await supabase.storage.from(photoBucket).remove([stripStoragePath(photo.session_id)]);
        await db_1.pool.query("DELETE FROM photos WHERE id = $1", [photo.id]);
    }
    if (expired.rowCount) {
        console.log(`Photo cleanup: ${expired.rowCount} metadata rows removed; ${removedFiles} cloud files deleted`);
    }
}
// Run once at startup and then periodically. Cleanup failures must not crash API.
void cleanupExpiredPhotos().catch((error) => console.error("Initial photo cleanup failed:", error));
setInterval(() => {
    void cleanupExpiredPhotos().catch((error) => console.error("Photo cleanup failed:", error));
}, CLEANUP_INTERVAL_MS).unref();
// ============================================================
// HEALTH CHECK
// ============================================================
app.get("/api/health", async (_req, res) => {
    try {
        await db_1.pool.query("SELECT 1");
        res.json({
            status: "ok",
            service: "seoul-snap-api",
            database: "connected",
        });
    }
    catch {
        res.status(503).json({
            status: "degraded",
            database: "unavailable",
        });
    }
});
// ============================================================
// CREATE SESSION
// ============================================================
app.post("/api/sessions", async (_req, res, next) => {
    console.log("[CREATE SESSION] Request received");
    try {
        console.log("[CREATE SESSION] Running INSERT query");
        const result = await db_1.pool.query(`INSERT INTO sessions(status)
       VALUES('CAPTURING')
       RETURNING id,status,created_at`);
        console.log("[CREATE SESSION] INSERT success:", result.rows[0]);
        res.status(201).json({ session: result.rows[0] });
    }
    catch (error) {
        console.error("[CREATE SESSION] Error:", error);
        next(error);
    }
});
// ============================================================
// GET SESSION DETAIL
// ============================================================
app.get("/api/sessions/:id", async (req, res, next) => {
    const sessionId = String(req.params.id);
    try {
        const result = await db_1.pool.query(`SELECT
        s.id,
        s.status,
        s.qc_status,
        s.qc_summary,
        s.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', p.id,
              'shotNumber', p.shot_number,
              'filename', p.filename,
              'qcScore', p.qc_score,
              'qcStatus', p.qc_status,
              'qcReason', p.qc_reason
            )
          ) FILTER (WHERE p.id IS NOT NULL),
          '[]'
        ) AS photos
       FROM sessions s
       LEFT JOIN photos p ON p.session_id = s.id
       WHERE s.id = $1
       GROUP BY s.id`, [sessionId]);
        if (result.rowCount === 0) {
            return res.status(404).json({
                error: "Session not found",
            });
        }
        res.json({
            session: result.rows[0],
        });
    }
    catch (error) {
        next(error);
    }
});
// ============================================================
// UPLOAD PHOTO
// ============================================================
app.post("/api/sessions/:id/photos/:shot", upload.single("photo"), async (req, res, next) => {
    const sessionId = String(req.params.id);
    const shot = Number(req.params.shot);
    console.log("[PHOTO UPLOAD] Request received:", {
        sessionId,
        shot,
        fileReceived: Boolean(req.file),
        fileSize: req.file?.size,
        mimeType: req.file?.mimetype,
    });
    try {
        if (!Number.isInteger(shot) || shot < 1 || shot > 4) {
            return res.status(400).json({
                error: "Shot number must be 1 through 4",
            });
        }
        if (!req.file) {
            return res.status(400).json({
                error: "Photo file is required",
            });
        }
        const session = await db_1.pool.query("SELECT id FROM sessions WHERE id = $1", [sessionId]);
        if (session.rowCount === 0) {
            return res.status(404).json({
                error: "Session not found",
            });
        }
        const ext = req.file.mimetype === "image/png"
            ? "png"
            : req.file.mimetype === "image/webp"
                ? "webp"
                : "jpg";
        const filename = `shot-${shot}-${(0, uuid_1.v4)()}.${ext}`;
        const storagePath = `${sessionId}/${filename}`;
        console.log("[PHOTO UPLOAD] Uploading to bucket:", photoBucket);
        console.log("[PHOTO UPLOAD] Storage path:", storagePath);
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from(photoBucket)
            .upload(storagePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: false,
        });
        console.log("[PHOTO UPLOAD] Upload response:", {
            path: uploadData?.path ?? null,
            error: uploadError?.message ?? null,
        });
        if (uploadError) {
            console.error("Supabase photo upload failed:", uploadError);
            return res.status(500).json({
                error: "Failed to upload photo to cloud storage",
            });
        }
        try {
            const saved = await db_1.pool.query(`INSERT INTO photos(
            session_id,
            shot_number,
            filename,
            mime_type,
            size_bytes
          )
          VALUES($1,$2,$3,$4,$5)
          ON CONFLICT(session_id, shot_number)
          DO UPDATE SET
            filename = EXCLUDED.filename,
            mime_type = EXCLUDED.mime_type,
            size_bytes = EXCLUDED.size_bytes,
            qc_score = NULL,
            qc_status = 'PENDING',
            qc_reason = NULL
          RETURNING id, shot_number, filename, qc_status`, [
                sessionId,
                shot,
                filename,
                req.file.mimetype,
                req.file.size,
            ]);
            console.log("[PHOTO UPLOAD] Metadata saved:", {
                sessionId,
                shot,
                filename,
                photoId: saved.rows[0]?.id,
            });
            res.status(201).json({
                photo: saved.rows[0],
            });
        }
        catch (dbError) {
            await supabase.storage
                .from(photoBucket)
                .remove([storagePath]);
            throw dbError;
        }
    }
    catch (error) {
        next(error);
    }
});
// ============================================================
// COMPLETE SESSION + TRIGGER N8N QC
// ============================================================
app.post("/api/sessions/:id/complete", async (req, res, next) => {
    const sessionId = String(req.params.id);
    try {
        const photos = await db_1.pool.query(`SELECT id, shot_number, filename, mime_type, size_bytes
       FROM photos
       WHERE session_id = $1
       ORDER BY shot_number`, [sessionId]);
        if (photos.rowCount !== 4) {
            return res.status(409).json({
                error: "Exactly four photos are required before QC",
                uploaded: photos.rowCount,
            });
        }
        const updated = await db_1.pool.query(`UPDATE sessions
       SET status = 'QC_PENDING',
           updated_at = NOW()
       WHERE id = $1
       RETURNING id`, [sessionId]);
        if (updated.rowCount === 0) {
            return res.status(404).json({
                error: "Session not found",
            });
        }
        const event = {
            event: "photobooth.session.completed",
            sessionId,
            photos: photos.rows,
        };
        const webhook = process.env.N8N_PHOTO_QC_WEBHOOK;
        if (webhook) {
            const response = await fetch(webhook, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                },
                body: JSON.stringify(event),
            });
            if (!response.ok) {
                return res.status(502).json({
                    error: "Could not notify QC workflow",
                    detail: `n8n returned ${response.status}`,
                });
            }
        }
        res.json({
            accepted: true,
            sessionId,
            qcStatus: "PENDING",
            automationConfigured: Boolean(webhook),
        });
    }
    catch (error) {
        next(error);
    }
});
// ============================================================
// PAYMENT API (manual QRIS verification)
// ============================================================
const proofUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: Number(process.env.MAX_PROOF_UPLOAD_MB || 8) * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (allowed.includes(file.mimetype))
            cb(null, true);
        else
            cb(new Error("Payment proof must be JPG, PNG, or WebP"));
    },
});
const paymentCreateSchema = zod_1.z.object({
    payerName: zod_1.z.string().trim().min(2).max(120),
});
function requireAdmin(req, res, next) {
    const secret = process.env.ADMIN_API_KEY;
    if (!secret) {
        return res.status(503).json({ error: "Admin API is not configured" });
    }
    const provided = req.header("x-admin-key");
    if (!provided || provided !== secret) {
        return res.status(401).json({ error: "Unauthorized admin request" });
    }
    next();
}
// Create/get payment for a session (fixed price Rp15.000)
app.post("/api/sessions/:id/payment", async (req, res, next) => {
    const sessionId = String(req.params.id);
    const parsed = paymentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "Invalid payer name", details: parsed.error.flatten() });
    }
    try {
        const session = await db_1.pool.query("SELECT id FROM sessions WHERE id=$1", [sessionId]);
        if (!session.rowCount)
            return res.status(404).json({ error: "Session not found" });
        const result = await db_1.pool.query(`INSERT INTO payments(session_id, amount, payer_name)
       VALUES($1,15000,$2)
       ON CONFLICT(session_id) DO UPDATE SET
         payer_name=EXCLUDED.payer_name,
         updated_at=NOW()
       RETURNING id, session_id, amount, currency, status, payer_name, created_at`, [sessionId, parsed.data.payerName]);
        res.status(201).json({ payment: result.rows[0] });
    }
    catch (error) {
        next(error);
    }
});
// Notify n8n (Payment Sync) after a proof is saved. Never throws: a webhook failure must not undo the upload.
async function notifyPaymentSync(paymentId, sessionId) {
    const url = process.env.N8N_PAYMENT_SYNC_WEBHOOK_URL;
    const secret = process.env.N8N_PAYMENT_SYNC_WEBHOOK_SECRET;
    if (!url || !secret) {
        console.warn(`[PAYMENT SYNC] Webhook skipped: ${[!url && "N8N_PAYMENT_SYNC_WEBHOOK_URL", !secret && "N8N_PAYMENT_SYNC_WEBHOOK_SECRET"].filter(Boolean).join(", ")} not set`);
        return;
    }
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-admin-key": secret },
            body: JSON.stringify({ event: "payment.proof_submitted", paymentId, sessionId }),
            signal: AbortSignal.timeout(10_000),
        });
        if (response.ok) {
            console.log(`[PAYMENT SYNC] Webhook sent for payment ${paymentId} (HTTP ${response.status})`);
        }
        else {
            console.error(`[PAYMENT SYNC] Webhook failed for payment ${paymentId}: HTTP ${response.status}`);
        }
    }
    catch (error) {
        const name = error instanceof Error ? error.name : "Error";
        console.error(`[PAYMENT SYNC] Webhook error for payment ${paymentId}: ${name === "TimeoutError" ? "timeout after 10s" : error instanceof Error ? error.message : String(error)}`);
    }
}
// Upload proof: multipart field name "proof". Files are stored in private Supabase Storage.
app.post("/api/sessions/:id/payment/proof", proofUpload.single("proof"), async (req, res, next) => {
    const sessionId = String(req.params.id);
    if (!req.file) {
        return res.status(400).json({ error: "Payment proof file is required" });
    }
    let uploadedPath = null;
    try {
        await ensurePaymentBucket();
        const paymentResult = await db_1.pool.query(`SELECT id, status, proof_filename
         FROM payments
         WHERE session_id = $1`, [sessionId]);
        if (!paymentResult.rowCount) {
            return res.status(404).json({
                error: "Payment record not found; create payment first",
            });
        }
        const payment = paymentResult.rows[0];
        if (payment.status === "VERIFIED") {
            return res.status(409).json({ error: "Payment already verified" });
        }
        const ext = req.file.mimetype === "image/png"
            ? "png"
            : req.file.mimetype === "image/webp"
                ? "webp"
                : "jpg";
        const filename = `${payment.id}-${(0, uuid_1.v4)()}.${ext}`;
        uploadedPath = `${payment.id}/${filename}`;
        const { error: uploadError } = await supabase.storage
            .from(paymentProofBucket)
            .upload(uploadedPath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: false,
        });
        if (uploadError) {
            throw new Error(`Payment proof upload failed: ${uploadError.message}`);
        }
        try {
            await db_1.pool.query(`UPDATE payments
           SET proof_filename = $1,
               proof_mime_type = $2,
               proof_size_bytes = $3,
               status = 'PROOF_SUBMITTED',
               rejection_reason = NULL,
               updated_at = NOW()
           WHERE id = $4`, [uploadedPath, req.file.mimetype, req.file.size, payment.id]);
        }
        catch (dbError) {
            await supabase.storage.from(paymentProofBucket).remove([uploadedPath]);
            uploadedPath = null;
            throw dbError;
        }
        // Remove the previous cloud proof after the new proof is safely saved.
        // Legacy Render filenames have no slash and are intentionally ignored.
        if (payment.proof_filename &&
            payment.proof_filename !== uploadedPath &&
            payment.proof_filename.includes("/")) {
            const { error: removeError } = await supabase.storage
                .from(paymentProofBucket)
                .remove([payment.proof_filename]);
            if (removeError) {
                console.warn("Could not remove previous payment proof:", removeError.message);
            }
        }
        // Proof is saved in Storage + DB; notify n8n (failure is logged only).
        await notifyPaymentSync(payment.id, sessionId);
        res.status(201).json({
            submitted: true,
            paymentId: payment.id,
            status: "PROOF_SUBMITTED",
        });
    }
    catch (error) {
        if (uploadedPath) {
            await supabase.storage
                .from(paymentProofBucket)
                .remove([uploadedPath])
                .catch(() => { });
        }
        next(error);
    }
});
// ============================================================
// EMAIL FINAL PHOTO via n8n (no SMTP here: n8n + Resend send the email)
// ============================================================
const emailPhotoUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: Number(process.env.MAX_EMAIL_PHOTO_MB || 10) * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        if (["image/png", "image/jpeg"].includes(file.mimetype))
            cb(null, true);
        else
            cb(new Error("Photo must be PNG or JPEG"));
    },
});
const emailSchema = zod_1.z.object({ email: zod_1.z.string().trim().toLowerCase().email().max(254) });
const emailCooldown = new Map(); // sessionId -> last accepted request (ms)
const EMAIL_COOLDOWN_MS = 30_000;
const maskEmail = (e) => e.replace(/^(.).*(@.*)$/, "$1***$2");
const stripStoragePath = (sessionId) => `${sessionId}/strip.png`;
// multipart fields: "email" (text) + "photo" (final photostrip, PNG/JPEG).
// Flow: payment must be VERIFIED -> store final photo in the existing photo bucket ->
// create signed URL -> POST { email, photoUrl } to N8N_EMAIL_WEBHOOK_URL.
// An email failure never touches the stored photo, payment, or download.
app.post("/api/sessions/:id/photo/email", emailPhotoUpload.single("photo"), async (req, res, next) => {
    const sessionId = String(req.params.id);
    try {
        const parsed = emailSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "Email tidak valid" });
        if (!req.file)
            return res.status(400).json({ error: "File foto wajib dikirim (field \"photo\")" });
        const url = process.env.N8N_EMAIL_WEBHOOK_URL;
        if (!url) {
            console.warn("[PHOTO EMAIL] N8N_EMAIL_WEBHOOK_URL not set");
            return res.status(503).json({ error: "Pengiriman email belum dikonfigurasi" });
        }
        const paymentResult = await db_1.pool.query("SELECT id, status FROM payments WHERE session_id=$1", [sessionId]);
        if (!paymentResult.rowCount)
            return res.status(404).json({ error: "Payment not found" });
        if (paymentResult.rows[0].status !== "VERIFIED") {
            return res.status(403).json({ error: "Pembayaran belum disetujui admin" });
        }
        const last = emailCooldown.get(sessionId) || 0;
        if (Date.now() - last < EMAIL_COOLDOWN_MS) {
            return res.status(429).json({ error: "Tunggu sebentar sebelum mengirim lagi" });
        }
        emailCooldown.set(sessionId, Date.now());
        // 1) Store the final photo (fixed path per session, overwritten on re-send).
        const path = stripStoragePath(sessionId);
        const { error: uploadError } = await supabase.storage
            .from(photoBucket)
            .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: true });
        if (uploadError) {
            emailCooldown.delete(sessionId);
            console.error("[PHOTO EMAIL] Could not store final photo:", uploadError.message);
            return res.status(500).json({ error: "Foto gagal disimpan. Coba lagi nanti." });
        }
        // 2) Signed URL works for public and private buckets; lifetime = photo retention window.
        const expiresIn = Math.max(3600, Math.round(PHOTO_RETENTION_HOURS * 3600));
        const { data: signed, error: signError } = await supabase.storage.from(photoBucket).createSignedUrl(path, expiresIn);
        if (signError || !signed?.signedUrl) {
            emailCooldown.delete(sessionId);
            console.error("[PHOTO EMAIL] Could not create signed URL:", signError?.message);
            return res.status(500).json({ error: "Tautan foto gagal dibuat. Coba lagi nanti." });
        }
        // 3) Tell n8n. Failure is reported separately; the stored photo stays.
        // Header name must match the n8n Header Auth credential "Name" exactly (default x-admin-key).
        // Values are trimmed: a stray space/newline pasted into Render env makes n8n answer 403.
        const url_ = url.trim();
        const secret = (process.env.N8N_EMAIL_WEBHOOK_SECRET || "").trim();
        const authHeader = (process.env.N8N_EMAIL_WEBHOOK_HEADER_NAME || "x-admin-key").trim();
        const headers = { "Content-Type": "application/json" };
        if (secret)
            headers[authHeader] = secret;
        else
            console.warn("[PHOTO EMAIL] N8N_EMAIL_WEBHOOK_SECRET not set - request sent WITHOUT auth header");
        let response;
        try {
            response = await fetch(url_, {
                method: "POST",
                headers,
                body: JSON.stringify({ email: parsed.data.email, photoUrl: signed.signedUrl }),
                signal: AbortSignal.timeout(15_000),
            });
        }
        catch (error) {
            emailCooldown.delete(sessionId);
            const timeout = error instanceof Error && error.name === "TimeoutError";
            console.error(`[PHOTO EMAIL] n8n request failed for ${maskEmail(parsed.data.email)}: ${timeout ? "timeout after 15s" : error instanceof Error ? error.message : String(error)}`);
            return res.status(timeout ? 504 : 502).json({ error: "Layanan email tidak merespons. Coba lagi nanti.", photoStored: true });
        }
        if (!response.ok) {
            emailCooldown.delete(sessionId);
            const detail = (await response.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
            const hint = response.status === 401 || response.status === 403 ? `auth rejected: check n8n Header Auth name equals "${authHeader}" and value equals N8N_EMAIL_WEBHOOK_SECRET (secret ${secret ? "is set" : "NOT set"})`
                : response.status === 404 ? "webhook not found: workflow not Published/Active, or URL is the /webhook-test/ URL, or path mismatch"
                    : response.status >= 500 ? "workflow error: open n8n Executions (likely Edit Fields or Brevo SMTP node)" : "unexpected response";
            console.error(`[PHOTO EMAIL] n8n returned HTTP ${response.status} for ${maskEmail(parsed.data.email)} - ${hint}. n8n said: ${detail}`);
            return res.status(502).json({ error: response.status === 401 || response.status === 403 ? "Layanan email menolak permintaan (konfigurasi autentikasi). Hubungi admin." : "Email gagal dikirim. Coba lagi nanti.", photoStored: true });
        }
        console.log(`[PHOTO EMAIL] Sent via n8n for session ${sessionId} to ${maskEmail(parsed.data.email)} (HTTP ${response.status})`);
        res.json({ sent: true });
    }
    catch (error) {
        next(error);
    }
});
// Public status endpoint; never exposes proof filename/path
app.get("/api/sessions/:id/payment", async (req, res, next) => {
    try {
        const result = await db_1.pool.query(`SELECT id, session_id, amount, currency, status, payer_name, rejection_reason, created_at, updated_at, verified_at
       FROM payments WHERE session_id=$1`, [String(req.params.id)]);
        if (!result.rowCount)
            return res.status(404).json({ error: "Payment not found" });
        res.json({ payment: result.rows[0] });
    }
    catch (error) {
        next(error);
    }
});
// Admin list and manual verification. Proof URLs are short-lived (10 minutes).
app.get("/api/admin/payments", requireAdmin, async (_req, res, next) => {
    try {
        await ensurePaymentBucket();
        const result = await db_1.pool.query(`SELECT p.id,p.session_id,p.amount,p.currency,p.status,p.payer_name,
       p.proof_filename,p.proof_mime_type,p.created_at,p.updated_at,
       s.status AS session_status
       FROM payments p JOIN sessions s ON s.id=p.session_id
       ORDER BY p.created_at DESC LIMIT 200`);
        const payments = await Promise.all(result.rows.map(async (payment) => {
            let proof_url = null;
            if (payment.proof_filename && payment.proof_filename.includes("/")) {
                const { data, error } = await supabase.storage
                    .from(paymentProofBucket)
                    .createSignedUrl(payment.proof_filename, 600);
                if (!error)
                    proof_url = data.signedUrl;
                else
                    console.warn("Could not create payment proof URL:", error.message);
            }
            return { ...payment, proof_url };
        }));
        res.json({ payments });
    }
    catch (error) {
        next(error);
    }
});
app.post("/api/admin/payments/:id/verify", requireAdmin, async (req, res, next) => {
    const actionSchema = zod_1.z.object({ action: zod_1.z.enum(["VERIFY", "REJECT"]), reason: zod_1.z.string().max(500).optional() });
    const parsed = actionSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: "Action must be VERIFY or REJECT" });
    try {
        const status = parsed.data.action === "VERIFY" ? "VERIFIED" : "REJECTED";
        const result = await db_1.pool.query(`UPDATE payments SET status=$1, verified_at=CASE WHEN $1='VERIFIED' THEN NOW() ELSE NULL END,
       verified_by='admin', rejection_reason=$2, updated_at=NOW()
       WHERE id=$3 AND status='PROOF_SUBMITTED'
       RETURNING id,session_id,amount,status,verified_at,rejection_reason`, [status, parsed.data.action === "REJECT" ? (parsed.data.reason || "Proof rejected") : null, String(req.params.id)]);
        if (!result.rowCount)
            return res.status(409).json({ error: "Payment not found or not awaiting verification" });
        res.json({ payment: result.rows[0] });
    }
    catch (error) {
        next(error);
    }
});
// ============================================================
// QC PAYLOAD VALIDATION
// ============================================================
const qcSchema = zod_1.z.object({
    overallStatus: zod_1.z.enum([
        "PASS",
        "RETAKE_REQUIRED",
        "REVIEW",
    ]),
    summary: zod_1.z.string().max(2000).optional(),
    photos: zod_1.z
        .array(zod_1.z.object({
        photoId: zod_1.z.string().uuid(),
        score: zod_1.z.number().int().min(0).max(100),
        status: zod_1.z.enum([
            "PASS",
            "RETAKE",
            "REVIEW",
        ]),
        reason: zod_1.z.string().max(500).nullable().optional(),
    }))
        .length(4),
});
// ============================================================
// RECEIVE QC RESULT FROM N8N
// ============================================================
// NOTE: Endpoint ini masih development.
// Tambahkan autentikasi HMAC/shared secret sebelum production.
app.post("/api/sessions/:id/qc", async (req, res, next) => {
    const sessionId = String(req.params.id);
    const parsed = qcSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: "Invalid QC payload",
            details: parsed.error.flatten(),
        });
    }
    let client;
    try {
        client = await db_1.pool.connect();
        await client.query("BEGIN");
        const session = await client.query("SELECT id FROM sessions WHERE id = $1 FOR UPDATE", [sessionId]);
        if (session.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Session not found",
            });
        }
        const existingPhotos = await client.query("SELECT id FROM photos WHERE session_id = $1", [sessionId]);
        if (existingPhotos.rowCount !== 4) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                error: "Session does not have exactly four photos",
            });
        }
        const existingPhotoIds = new Set(existingPhotos.rows.map((photo) => photo.id));
        for (const photo of parsed.data.photos) {
            if (!existingPhotoIds.has(photo.photoId)) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: "QC photo ID does not belong to this session",
                    photoId: photo.photoId,
                });
            }
            await client.query(`UPDATE photos
         SET qc_score = $1,
             qc_status = $2,
             qc_reason = $3
         WHERE id = $4
           AND session_id = $5`, [
                photo.score,
                photo.status,
                photo.reason || null,
                photo.photoId,
                sessionId,
            ]);
        }
        await client.query(`INSERT INTO qc_runs(
        session_id,
        overall_status,
        summary,
        payload
      )
      VALUES($1,$2,$3,$4)`, [
            sessionId,
            parsed.data.overallStatus,
            parsed.data.summary || null,
            JSON.stringify(parsed.data),
        ]);
        const sessionStatus = parsed.data.overallStatus === "PASS"
            ? "READY"
            : "QC_ACTION_REQUIRED";
        await client.query(`UPDATE sessions
       SET qc_status = $1,
           qc_summary = $2,
           status = $3,
           updated_at = NOW()
       WHERE id = $4`, [
            parsed.data.overallStatus,
            parsed.data.summary || null,
            sessionStatus,
            sessionId,
        ]);
        await client.query("COMMIT");
        res.json({
            saved: true,
            sessionId,
            qcStatus: parsed.data.overallStatus,
        });
    }
    catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => { });
        }
        next(error);
    }
    finally {
        client?.release();
    }
});
// ============================================================
// ERROR HANDLER
// ============================================================
app.use((err, _req, res, _next) => {
    console.error(err);
    if (err instanceof multer_1.default.MulterError) {
        return res.status(400).json({
            error: "Photo upload error",
            detail: err.message,
        });
    }
    if (err.message === "Only JPG, PNG, and WebP images are allowed" || err.message === "Photo must be PNG or JPEG") {
        return res.status(400).json({
            error: err.message,
        });
    }
    res.status(500).json({
        error: "Internal server error",
    });
});
// ============================================================
// START SERVER
// ============================================================
async function startServer() {
    try {
        await ensurePaymentBucket();
    }
    catch (error) {
        // Keep the API available for non-payment routes. Payment upload and admin
        // routes retry bucket initialization and will return an error if it persists.
        console.error(`[PAYMENT STORAGE] Bucket setup failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    app.listen(port, () => {
        console.log(`Seoul Snap API listening on port ${port}`);
    });
}
void startServer();
