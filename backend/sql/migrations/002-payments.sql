-- Seoul Snap Studio payment tables (safe to run repeatedly)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL DEFAULT 15000 CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'IDR',
  payer_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROOF_SUBMITTED','VERIFIED','REJECTED')),
  proof_filename TEXT,
  proof_mime_type TEXT,
  proof_size_bytes BIGINT,
  verified_at TIMESTAMPTZ,
  verified_by TEXT,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS payments_status_idx ON payments(status);
CREATE INDEX IF NOT EXISTS payments_created_at_idx ON payments(created_at);
