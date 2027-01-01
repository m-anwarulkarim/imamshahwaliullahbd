CREATE TABLE IF NOT EXISTS booking_sms_campaign_batches (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  message_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  request_id TEXT,
  created_at INTEGER NOT NULL
);
