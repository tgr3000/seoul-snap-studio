  try {
    const result = await pool.query(
      `SELECT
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
       GROUP BY s.id`,
      [sessionId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: "Session not found",
      });
    }

    res.json({
      session: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================
// UPLOAD PHOTO
// ============================================================


app.post(
  "/api/sessions/:id/photos/:shot",
  upload.single("photo"),
  async (req, res, next) => {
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

      const session = await pool.query(
        "SELECT id FROM sessions WHERE id = $1",
        [sessionId]
      );

      if (session.rowCount === 0) {
        return res.status(404).json({
          error: "Session not found",
        });
      }

      const ext =
        req.file.mimetype === "image/png"
          ? "png"
          : req.file.mimetype === "image/webp"
            ? "webp"
            : "jpg";

      const filename = `shot-${shot}-${uuidv4()}.${ext}`;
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
        const saved = await pool.query(
          `INSERT INTO photos(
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
          RETURNING id, shot_number, filename, qc_status`,
          [
            sessionId,
            shot,
            filename,
            req.file.mimetype,
            req.file.size,
          ]
        );

        console.log("[PHOTO UPLOAD] Metadata saved:", {
          sessionId,
          shot,
          filename,
          photoId: saved.rows[0]?.id,
        });

        res.status(201).json({
          photo: saved.rows[0],
        });
      } catch (dbError) {
        await supabase.storage
          .from(photoBucket)
          .remove([storagePath]);